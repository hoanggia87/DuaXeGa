import { Rng } from './sim/math.ts';
import type { Ev, Kart } from './sim/race.ts';
/** Toàn bộ âm thanh và nhạc được tổng hợp tại chỗ, không dùng file thu sẵn. */
const PENTA = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10];
interface Song { bpm: number; root: number; scale: number[]; seed: number; chords: number[]; lead: OscillatorType }
const SONGS: Record<string, Song> = {
  menu: { bpm: 104, root: 60, scale: PENTA, seed: 31, chords: [0, -3, 5, 7], lead: 'triangle' }, mientay: { bpm: 138, root: 62, scale: PENTA, seed: 8, chords: [0, 5, -3, 7], lead: 'triangle' },
  benthanh: { bpm: 146, root: 65, scale: PENTA, seed: 19, chords: [0, 7, 5, 0], lead: 'square' }, hoian: { bpm: 132, root: 57, scale: MINOR, seed: 42, chords: [0, 3, -2, 5], lead: 'triangle' },
  saigon: { bpm: 150, root: 62, scale: PENTA, seed: 64, chords: [0, 5, 7, -3], lead: 'square' }, taybac: { bpm: 152, root: 59, scale: MINOR, seed: 77, chords: [0, -4, 3, -2], lead: 'sawtooth' }, arena: { bpm: 160, root: 64, scale: PENTA, seed: 55, chords: [0, 0, 5, 7], lead: 'square' },
};
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export class Audio {
  c: AudioContext | null = null; out!: GainNode; mus!: GainNode; sfx!: GainNode; noise!: AudioBuffer; song: Song | null = null; want = ''; step = 0; next = 0; mel: (number | null)[] = []; fast = 1; muted = false; vMus = 0.7; vSfx = 0.7;
  eng = new Map<number, { o: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode }>();
  unlock() {
    if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.43 * this.vMus; this.sfx = c.createGain(); this.sfx.gain.value = this.vSfx; this.mus.connect(this.out); this.sfx.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(() => this.tick(), 40); if (this.want) this.play(this.want);
  }
/** Mức 0–1, nghe được ngay cả khi đang chơi */
  levels(music: number, sfx: number, muted: boolean) { this.vMus = music; this.vSfx = sfx; this.muted = muted; if (!this.c) return; const t = this.c.currentTime; this.out.gain.setTargetAtTime(muted ? 0 : 0.8, t, 0.03); this.mus.gain.setTargetAtTime(0.43 * music, t, 0.03); this.sfx.gain.setTargetAtTime(sfx, t, 0.03); }
  tap() { if (this.c) this.tone(780, this.c.currentTime, 0.05, 'triangle', 0.14, this.sfx); }
  play(id: string) {
    this.want = id; if (!this.c) return; const s = (this.song = SONGS[id] ?? SONGS.menu), r = new Rng(s.seed); this.step = 0; this.fast = 1; this.next = this.c.currentTime + 0.1;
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
    if (!this.c) return; const c = this.c, seen = new Set<number>(); for (const k of ks) { seen.add(k.id); let e = this.eng.get(k.id); if (!e) { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.sfx); o.start(); o2.start(); e = { o, o2, g, f }; this.eng.set(k.id, e); } const u = Math.min(1.4, Math.abs(k.v) / 33), base = 52 + k.id * 3 + u * 95 + (k.boost > 0 ? 30 : 0), t = c.currentTime; e.o.frequency.setTargetAtTime(base, t, 0.05); e.o2.frequency.setTargetAtTime(base / 2, t, 0.05); e.f.frequency.setTargetAtTime(260 + u * 800, t, 0.05); e.g.gain.setTargetAtTime((0.045 + u * 0.03) / Math.sqrt(ks.length), t, 0.08); }
    for (const [id, e] of this.eng) if (!seen.has(id)) { e.g.gain.setTargetAtTime(0, c.currentTime, 0.05); e.o.stop(c.currentTime + 0.4); e.o2.stop(c.currentTime + 0.4); this.eng.delete(id); }
  }
  event(e: Ev, mine: boolean) {
    if (!this.c) return; const t = this.c.currentTime, S = this.sfx, T = (f: number, d: number, k: OscillatorType, v: number, f2?: number, at = 0) => this.tone(f, t + at, d, k, v, S, f2);
    if (e.t === 'count') return T(440, 0.25, 'square', 0.22); if (e.t === 'go') return T(880, 0.6, 'square', 0.25); if (e.t === 'boom') { T(95, 0.7, 'sine', 0.9, 32); return this.hiss(t, 0.3, 0.4, 300, S, 'lowpass'); } if (!mine) return;
    switch (e.t) {
      case 'hit': T(700, 0.5, 'sawtooth', 0.2, 90); this.hiss(t, 0.25, 0.4, 700, S); break; case 'wall': this.hiss(t, 0.14, 0.4 * e.v, 350, S, 'lowpass'); break; case 'bump': T(170, 0.1, 'square', 0.13, 80); break;
      case 'boost': this.hiss(t, 0.6, 0.35, 1200, S); T(240, 0.45, 'sawtooth', 0.12, 720); break; case 'tier': T(500 + e.v * 180, 0.13, 'square', 0.12); break; case 'slot': [660, 880, 1100].forEach((f, i) => T(f, 0.1, 'triangle', 0.25, f, i * 0.07)); break;
      case 'item': T(1180, 0.2, 'triangle', 0.3); break; case 'use': T(520, 0.18, 'triangle', 0.3, 900); break; case 'block': T(900, 0.3, 'triangle', 0.35, 400); break; case 'land': this.hiss(t, 0.12, 0.3, 200, S, 'lowpass'); break;
      case 'rice': T(990, 0.09, 'triangle', 0.3); T(1320, 0.15, 'triangle', 0.3, 1320, 0.08); break; case 'lap': [660, 880].forEach((f, i) => T(f, 0.2, 'square', 0.16, f, i * 0.13)); break; case 'finish': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.32, 'square', 0.18, f, i * 0.14)); break;
    }
  }
}
