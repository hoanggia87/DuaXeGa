import { Rng } from './sim/math.ts';
import type { Ev, Kart } from './sim/race.ts';
import { banNhac } from './music/kho.ts';
import type { CueType } from './render/feel.ts';
/** Toàn bộ âm thanh và nhạc được tổng hợp tại chỗ, không dùng file thu sẵn. Nhạc từng đường đua nằm ở music/bai.ts; các bài dưới đây dành cho màn chính và để dự phòng. */
export const PENTA = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10];
interface Song { bpm: number; root: number; scale: number[]; seed: number; chords: number[]; lead: OscillatorType }
export const SONGS: Record<string, Song> = {
  menu: { bpm: 104, root: 60, scale: PENTA, seed: 31, chords: [0, -3, 5, 7], lead: 'triangle' }, mientay: { bpm: 138, root: 62, scale: PENTA, seed: 8, chords: [0, 5, -3, 7], lead: 'triangle' },
  benthanh: { bpm: 146, root: 65, scale: PENTA, seed: 19, chords: [0, 7, 5, 0], lead: 'square' }, hoian: { bpm: 132, root: 57, scale: MINOR, seed: 42, chords: [0, 3, -2, 5], lead: 'triangle' },
  saigon: { bpm: 150, root: 62, scale: PENTA, seed: 64, chords: [0, 5, 7, -3], lead: 'square' }, taybac: { bpm: 152, root: 59, scale: MINOR, seed: 77, chords: [0, -4, 3, -2], lead: 'sawtooth' }, arena: { bpm: 160, root: 64, scale: PENTA, seed: 55, chords: [0, 0, 5, 7], lead: 'square' },
};
/** Âm lượng nhạc vùng miền, cho ngang nhạc màn chính */
const MUC = 0.8;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export class Audio {
  c: AudioContext | null = null; out!: GainNode; mus!: GainNode; sfx!: GainNode; noise!: AudioBuffer; song: Song | null = null; want = ''; step = 0; next = 0; mel: (number | null)[] = []; nhanh = 1; dia: { s: AudioBufferSourceNode; g: GainNode } | null = null; luot = 0; muted = false; vMus = 0.7; vSfx = 0.7;
  eng = new Map<number, { o: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode; sg: GainNode; sf: BiquadFilterNode }>(); lastTick = 0;
  unlock() {
    if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.43 * this.vMus; this.sfx = c.createGain(); this.sfx.gain.value = this.vSfx; this.mus.connect(this.out); this.sfx.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(() => this.tick(), 40); if (this.want) void this.play(this.want);
  }
/** Mức 0–1, nghe được ngay cả khi đang chơi */
  levels(music: number, sfx: number, muted: boolean) { this.vMus = music; this.vSfx = sfx; this.muted = muted; if (!this.c) return; const t = this.c.currentTime; this.out.gain.setTargetAtTime(muted ? 0 : 0.8, t, 0.03); this.mus.gain.setTargetAtTime(0.43 * music, t, 0.03); this.sfx.gain.setTargetAtTime(sfx, t, 0.03); }
  tap(v = 0.14) { if (this.c) this.tone(780, this.c.currentTime, 0.05, 'triangle', v, this.sfx); }
  /** Vòng cuối nhạc dồn lên */
  get fast() { return this.nhanh; } set fast(v: number) { this.nhanh = v; if (this.dia && this.c) this.dia.s.playbackRate.setTargetAtTime(v, this.c.currentTime, 0.15); }
  /** Dựng trước nhạc của đường đua trong lúc màn chờ còn hiện */
  prepare(id: string) { if (typeof Worker !== 'undefined') void banNhac(id).catch(() => {}); }
  /** `wait`: giây chờ trước khi vào nhạc, chừa chỗ cho khúc báo thắng thua */
  async play(id: string, wait = 0) {
    this.want = id; if (!this.c) return; const c = this.c, n = ++this.luot; this.song = null; this.nhanh = 1; if (this.dia) { const { s, g } = this.dia; g.gain.setTargetAtTime(0, c.currentTime, 0.12); s.stop(c.currentTime + 0.8); this.dia = null; }
    if (id === 'menu' || typeof Worker === 'undefined') return this.old(id, wait);
    const b = await banNhac(id).catch(() => null); if (n !== this.luot) return; if (!b) return this.old(id, wait);
    const u = c.createBuffer(2, b.L.length, 44100), s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.05 + wait; u.copyToChannel(b.L, 0); u.copyToChannel(b.R, 1); s.buffer = u; s.loop = true; s.playbackRate.value = this.nhanh; g.gain.value = MUC; s.connect(g).connect(this.mus); s.start(t); this.dia = { s, g };
  }
  private old(id: string, wait: number) {
    if (!this.c) return; const s = (this.song = SONGS[id] ?? SONGS.menu), r = new Rng(s.seed); this.step = 0; this.next = this.c.currentTime + 0.1 + wait;
    // Câu nhạc dạng A A' B A, bước đi liền bậc để dễ nghe
    const phrase = () => { let n = r.int(2, 6); return Array.from({ length: 16 }, (_, i) => { if (i % 4 && r.next() < 0.42) return null; n = Math.max(0, Math.min(9, n + r.pick([-2, -1, -1, 1, 1, 2]))); return n; }); };
    const A = phrase(), A2 = [...A.slice(0, 12), ...phrase().slice(12)], B = phrase(); this.mel = [...A, ...A2, ...B, ...A];
  }
  tone(f: number, t: number, d: number, type: OscillatorType, v: number, to: AudioNode, f2 = f) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(to); o.start(t); o.stop(t + d + 0.02); }
  hiss(t: number, d: number, v: number, freq: number, to: AudioNode, type: BiquadFilterType = 'bandpass') { const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.5); s.stop(t + d); }
  tick() {
    const c = this.c!, s = this.song; if (!s || c.state !== 'running') return; const q = 60 / s.bpm / 2 / this.fast; if (this.next < c.currentTime - 0.5) this.next = c.currentTime;
    while (this.next < c.currentTime + 0.16) {
      const i = this.step, t = this.next, bar = Math.floor(i / 8), ch = s.chords[bar % 4], n = this.mel[i % 64], b = i % 8;
      if (n !== null && n !== undefined) { const m = s.root + 12 + s.scale[n % 5] + 12 * Math.floor(n / 5); this.tone(hz(m), t, q * 1.7, s.lead, s.lead === 'triangle' ? 0.42 : 0.13, this.mus); }
      if (b % 2 === 0) this.tone(hz(s.root - 24 + ch + (b === 6 ? 7 : 0)), t, q * 1.4, 'triangle', 0.55, this.mus);
      if (b % 4 === 2) for (const k of s.scale === PENTA ? [0, 4, 7] : [0, 3, 7]) this.tone(hz(s.root + ch + k), t, q * 0.9, 'sine', 0.13, this.mus);
      if (b % 4 === 0) this.tone(130, t, 0.16, 'sine', 0.8, this.mus, 45); if (b % 4 === 2) this.hiss(t, 0.12, 0.3, 1900, this.mus); this.hiss(t, 0.04, b % 2 ? 0.1 : 0.05, 8500, this.mus, 'highpass'); this.step++; this.next += q;
    }
  }
  blip(up: boolean) { if (!this.c) return; const t = this.c.currentTime; this.tone(up ? 660 : 520, t, 0.09, 'triangle', 0.25, this.sfx); this.tone(up ? 990 : 390, t + 0.06, 0.12, 'triangle', 0.25, this.sfx); }
  engines(ks: Kart[]) {
    if (!this.c) return; const c = this.c, seen = new Set<number>(); for (const k of ks) { seen.add(k.id); let e = this.eng.get(k.id); if (!e) { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.sfx); o.start(); o2.start(); /* tiếng lốp rít khi drift */ const s = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain(); s.buffer = this.noise; s.loop = true; sf.type = 'bandpass'; sf.Q.value = 5; sg.gain.value = 0; s.connect(sf).connect(sg).connect(this.sfx); s.start(); e = { o, o2, g, f, s, sg, sf }; this.eng.set(k.id, e); } const u = Math.min(1.4, Math.abs(k.v) / 33), base = 52 + k.id * 3 + u * 95 + (k.boost > 0 ? 30 : 0), t = c.currentTime; e.o.frequency.setTargetAtTime(base, t, 0.05); e.o2.frequency.setTargetAtTime(base / 2, t, 0.05); e.f.frequency.setTargetAtTime(260 + u * 800, t, 0.05); e.g.gain.setTargetAtTime((0.045 + u * 0.03) / Math.sqrt(ks.length), t, 0.08); e.sf.frequency.setTargetAtTime(900 + u * 500 + k.tier * 160, t, 0.06); e.sg.gain.setTargetAtTime(k.drifting && !k.air ? 0.16 / Math.sqrt(ks.length) : 0, t, 0.05); }
    for (const [id, e] of this.eng) if (!seen.has(id)) { e.g.gain.setTargetAtTime(0, c.currentTime, 0.05); e.o.stop(c.currentTime + 0.4); e.o2.stop(c.currentTime + 0.4); e.sg.gain.setTargetAtTime(0, c.currentTime, 0.04); e.s.stop(c.currentTime + 0.4); this.eng.delete(id); }
  }
  /** Khoảnh khắc của chính người chơi: bật nhảy, chạm đất, vượt hạng */
  cue(kind: CueType, v: number) {
    if (!this.c) return; const t = this.c.currentTime, S = this.sfx, j = 0.96 + Math.random() * 0.08, T = (f: number, d: number, k: OscillatorType, g: number, f2?: number, at = 0) => this.tone(f * j, t + at, d, k, g, S, f2 && f2 * j);
    if (kind === 'hop') T(240, 0.11, 'triangle', 0.16, 430); else if (kind === 'jump') { T(260, 0.34, 'triangle', 0.26, 780); this.hiss(t, 0.4, 0.2, 1500, S); }
    else if (kind === 'touch') this.hiss(t, 0.06, 0.2, 260, S, 'lowpass'); else if (kind === 'land') { T(120, 0.2, 'sine', 0.35 + v * 0.35, 46); this.hiss(t, 0.16, 0.3 + v * 0.25, 240, S, 'lowpass'); }
    else if (kind === 'up') { T(740, 0.09, 'triangle', 0.2); T(1110, 0.14, 'triangle', 0.2, 1110, 0.07); } else if (kind === 'down') T(420, 0.16, 'triangle', 0.13, 300);
  }
  /** Tiếng của bảng kết quả */
  sting(kind: 'win' | 'podium' | 'lose' | 'star' | 'record' | 'count', n = 0) {
    if (!this.c) return; const t = this.c.currentTime, S = this.sfx, line = (l: number[], step: number, k: OscillatorType, g: number, d = 0.3) => l.forEach((m, i) => this.tone(hz(m), t + i * step, i === l.length - 1 ? d * 2.4 : d, k, g, S));
    if (kind === 'win') { line([67, 72, 76, 79, 76, 79, 84], 0.13, 'square', 0.13, 0.2); line([60, 64, 67, 72, 67, 72, 76], 0.13, 'triangle', 0.24, 0.2); this.hiss(t + 0.78, 0.9, 0.16, 6500, S, 'highpass'); }
    else if (kind === 'podium') { line([67, 71, 74, 79], 0.14, 'square', 0.11, 0.22); line([59, 62, 67, 71], 0.14, 'triangle', 0.22, 0.22); }
    else if (kind === 'lose') line([67, 64, 62, 60, 64], 0.2, 'triangle', 0.26, 0.26); // xuống rồi ngẩng lên lại: chưa thắng chứ không phải hết
    else if (kind === 'star') { this.tone(hz(76 + n * 4), t, 0.35, 'triangle', 0.32, S); this.tone(hz(88 + n * 4), t + 0.04, 0.4, 'sine', 0.16, S); }
    else if (kind === 'record') [84, 88, 91, 96].forEach((m, i) => this.tone(hz(m), t + i * 0.06, 0.22, 'sine', 0.18, S));
    else if (t - this.lastTick > 0.045) { this.lastTick = t; this.tone(900, t, 0.03, 'triangle', 0.07, S); }
  }
  event(e: Ev, mine: boolean) {
    if (!this.c) return; const t = this.c.currentTime, S = this.sfx, T = (f: number, d: number, k: OscillatorType, v: number, f2?: number, at = 0) => this.tone(f, t + at, d, k, v, S, f2);
    if (e.t === 'count') return T(440, 0.25, 'square', 0.22); if (e.t === 'go') return T(880, 0.6, 'square', 0.25); if (e.t === 'boom') { T(95, 0.7, 'sine', 0.9, 32); return this.hiss(t, 0.3, 0.4, 300, S, 'lowpass'); } if (!mine) return;
    switch (e.t) {
      case 'hit': T(700, 0.5, 'sawtooth', 0.2, 90); this.hiss(t, 0.25, 0.4, 700, S); break; case 'wall': this.hiss(t, 0.14, 0.4 * e.v, 350, S, 'lowpass'); break; case 'bump': { const v = Math.min(1, e.v / 14); T(170, 0.1, 'square', 0.06 + v * 0.1, 80); this.hiss(t, 0.07, 0.25 * v, 500, S, 'lowpass'); break; }
      case 'boost': this.hiss(t, 0.6, 0.35, 1200, S); T(240, 0.45, 'sawtooth', 0.12, 720); break; case 'nitro': this.hiss(t, 1.1, 0.5, 900, S); T(150, 0.9, 'sawtooth', 0.16, 980); T(75, 0.5, 'sine', 0.5, 40); break; case 'full': [784, 1047, 1568].forEach((f, i) => T(f, 0.14, 'triangle', 0.26, f, i * 0.07)); break; case 'mud': T(260, 0.22, 'sine', 0.4, 90); this.hiss(t, 0.18, 0.3, 420, S, 'lowpass'); break; case 'tier': T(500 + e.v * 180, 0.13, 'square', 0.12); break; case 'slot': [660, 880, 1100, 1320].forEach((f, i) => T(f, 0.1, 'triangle', 0.25, f, i * 0.055)); this.hiss(t, 0.12, 0.16, 3200, S); break;
      case 'item': T(1180, 0.2, 'triangle', 0.3); break; case 'use': T(520, 0.18, 'triangle', 0.3, 900); break; case 'block': T(900, 0.3, 'triangle', 0.35, 400); break; case 'draft': T(520, 0.3, 'sine', 0.2, 1040); break;
      case 'rice': { const f = 880 * 2 ** (PENTA[e.v % 5] / 12); T(f, 0.09, 'triangle', 0.3); T(f * 1.5, 0.16, 'triangle', 0.3, f * 1.5, 0.07); break; } case 'lap': [660, 880].forEach((f, i) => T(f, 0.2, 'square', 0.16, f, i * 0.13)); break; case 'finish': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.32, 'square', 0.18, f, i * 0.14)); break;
    }
  }
}
