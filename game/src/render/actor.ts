import * as THREE from 'three';
import type { KartView, Mood } from './animals.ts';
import type { Limbs } from './model.ts';
import { REACH, SHOULDER } from './gear.ts';
import { clamp } from '../sim/math.ts';

/** Lò xo: tạo độ trễ và vượt đà nhẹ cho đầu, đuôi, tai, khăn và thân xe */
export class Spring { x = 0; v = 0; k: number; c: number; constructor(k: number, c: number, x = 0) { this.k = k; this.c = c; this.x = x; } to(t: number, dt: number) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }
export const ease = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** Phóng quá rồi về đúng cỡ */
export const back = (u: number) => { const k = clamp(u, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
/** Một cú nhảy trọn vẹn, u từ 0 đến 1: nhún lấy đà, bay lên, tiếp đất lún xuống. Trả về [độ cao 0..1, độ co giãn dọc] */
export const hop = (u: number): [number, number] => u < 0.18 ? [0, 1 - 0.13 * Math.sin((u / 0.18) * Math.PI)] : u < 0.72 ? (() => { const k = (u - 0.18) / 0.54; return [4 * k * (1 - k), 1 + 0.09 * Math.abs(1 - 2 * k)] as [number, number]; })() : [0, 1 - 0.16 * Math.sin(((u - 0.72) / 0.28) * Math.PI) * (1.72 - u)];

// Các kênh của một tư thế: thân, đầu (xoay x y z), hai bàn tay (vị trí), hai chân (góc đá), độ cao
const BX = 0, BY = 1, BZ = 2, HX = 3, HY = 4, HZ = 5, LX = 6, LY = 7, LZ = 8, RX = 9, RY = 10, RZ = 11, GL = 12, GR = 13, UP = 14, N = 15;
type Pose = Float32Array;
/** Một lớp động tác; trọng số trượt từ từ nên lớp này hoà vào lớp kia, không đổi đột ngột */
interface Layer { w: number; to: number; rate: number; f: (o: Pose, T: number) => void }
/** Thứ tự là thứ tự chồng: lớp sau đè lớp trước */
const LAYERS = {
  /** Đứng thở, đổi trọng tâm */
  stand: [6, (o, T) => { const b = Math.sin(T * 2.4), w = Math.sin(T * 0.8); o[BX] = b * 0.015; o[BZ] = w * 0.045; o[BY] = 0; o[HX] = -0.02 - b * 0.02; o[HY] = Math.sin(T * 0.55) * 0.22; o[HZ] = -w * 0.06; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * 0.47 + w * 0.02; o[i + 1] = 0.9 + b * 0.02; o[i + 2] = 0.14 + b * 0.015 * s; } o[GL] = o[GR] = 0; o[UP] = 0; }],
  /** Đi và chạy: chân tay ngược pha, thân chúi, đầu giữ thăng bằng */
  run: [10, (o, T) => { const a = T * 15, c = Math.sin(a); o[BX] = 0.2; o[BY] = c * 0.16; o[BZ] = 0; o[HX] = -0.12; o[HY] = -c * 0.08; o[HZ] = Math.cos(a) * 0.05; o[GL] = c * 0.95; o[GR] = -c * 0.95; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * 0.42; o[i + 1] = 1.02 + Math.abs(c) * 0.08; o[i + 2] = 0.1 - c * s * 0.36; } o[UP] = Math.abs(Math.cos(a)) * 0.1; }],
  /** Ngó nghiêng, vẫy tay chờ xuất phát */
  wait: [4, (o, T) => { o[HY] = Math.sin(T * 0.9) * 0.55; o[HX] = Math.sin(T * 1.7) * 0.06; o[BZ] = Math.sin(T * 0.9) * 0.04; const g = ease(Math.sin(T * 0.62) * 4 - 2.2); o[LX] += (0.92 + Math.sin(T * 11) * 0.12 - o[LX]) * g; o[LY] += (1.66 - o[LY]) * g; o[LZ] += (0.28 - o[LZ]) * g; o[HZ] = g * -0.12; }],
  drift: [9, () => {}],
  boost: [8, (o, T) => { o[BX] = -0.17; o[HX] = -0.12 + Math.sin(T * 30) * 0.015; o[UP] = 0; }],
  air: [9, (o, T) => { o[BX] = -0.12; o[HX] = -0.2; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * (0.94 + Math.sin(T * 14) * 0.05); o[i + 1] = 1.5 + Math.sin(T * 14 + s) * 0.08; o[i + 2] = 0.12; } o[UP] = 0.1; o[GL] = -0.7; o[GR] = -0.5; }],
  look: [9, (o) => { o[HY] = 2.25; o[BY] = 0.75; o[LX] = 0.5; o[LY] = 1.12; o[LZ] = -0.42; }],
  hit: [16, (o, T) => { o[BX] = Math.sin(T * 19) * 0.16; o[BZ] = Math.cos(T * 16) * 0.2; o[HX] = Math.sin(T * 23) * 0.2; o[HZ] = Math.sin(T * 17) * 0.32; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * (0.86 + Math.sin(T * 21 + s) * 0.14); o[i + 1] = 1.35 + Math.cos(T * 21 + s) * 0.36; o[i + 2] = 0.1 + Math.sin(T * 15) * 0.2; } o[GL] = Math.sin(T * 20) * 0.7; o[GR] = -o[GL]; }],
  /** Ăn mừng: hai tay vung cao, thân lắc theo nhịp */
  win: [5, (o, T) => { const a = T * 7.2; o[BZ] = Math.sin(a) * 0.12; o[BX] = -0.1; o[HZ] = Math.sin(a - 0.6) * 0.2; o[HX] = -0.16 + Math.abs(Math.sin(a)) * 0.08; o[HY] = Math.sin(T * 1.3) * 0.35; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * (0.93 + Math.sin(a + s * 0.5) * 0.1); o[i + 1] = 1.72 + Math.sin(a * 2 + s) * 0.14; o[i + 2] = 0.22; } }],
  clap: [6, (o, T) => { const k = 0.5 + 0.5 * Math.sin(T * 13), a = T * 3.2; o[BZ] = Math.sin(a) * 0.07; o[HZ] = Math.sin(a - 0.5) * 0.13; o[HX] = -0.05; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * (0.1 + 0.2 * k); o[i + 1] = 1.22; o[i + 2] = 0.42; } }],
  /** Hụt hẫng: gục đầu, buông tay, lắc đầu chậm */
  lose: [2.6, (o, T) => { const sigh = Math.sin(T * 1.5); o[BX] = 0.2 + sigh * 0.03; o[HX] = 0.36 + sigh * 0.05; o[HY] = Math.sin(T * 2.1) * 0.16 * ease(Math.sin(T * 0.5) * 3); for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * 0.34; o[i + 1] = 0.82; o[i + 2] = 0.24; } }],
} satisfies Record<string, [number, (o: Pose, T: number) => void]>;
export type LayerId = keyof typeof LAYERS;

/** Động tác một lần, k là tiến độ 0..1. Đều có đoạn lấy đà trước khi ra đòn */
const seg = (k: number, a: number, b: number) => ease((k - a) / (b - a));
const ACTS = {
  /** Ném đồ: kéo tay ra sau rồi vung tới */
  throw: [0.52, (o, k) => { const w = seg(k, 0, 0.32), f = seg(k, 0.36, 0.58); o[BY] = -0.4 * w + 0.85 * f; o[BX] = -0.12 * w + 0.32 * f; o[HY] = 0.25 * w - 0.35 * f; o[RX] = -0.45 - 0.5 * w + 0.55 * f; o[RY] = 1.1 + 0.6 * w - 0.35 * f; o[RZ] = -0.42 * w + 1.15 * f; }],
  /** Thả ra sau lưng */
  drop: [0.5, (o, k) => { const w = seg(k, 0, 0.3), f = seg(k, 0.34, 0.6); o[BY] = 0.18 * w - 0.6 * f; o[HY] = 0.1 * w - 1.1 * f; o[RX] = -0.3 - 0.2 * f; o[RY] = 1.5 * w - 0.35 * f + 0.2 * (1 - w); o[RZ] = 0.45 * w - 1.0 * f; }],
  /** Nắm tay đấm lên trời */
  pump: [0.62, (o, k) => { const w = seg(k, 0, 0.26), f = seg(k, 0.28, 0.5); o[BX] = 0.1 * w - 0.22 * f; o[HX] = 0.1 * w - 0.28 * f; o[LX] = 0.5 + 0.38 * f; o[LY] = 0.92 + 0.88 * f + Math.sin(k * 34) * 0.05 * f; o[LZ] = 0.3 - 0.12 * f; }],
  wave: [1.5, (o, k) => { const s = Math.sin(k * 26); o[LX] = 0.94 + s * 0.13; o[LY] = 1.66 - s * 0.05; o[LZ] = 0.3; o[HZ] = -0.14; o[BZ] = -0.06 + s * 0.015; }],
  /** Vươn vai */
  stretch: [1.7, (o, k) => { const u = Math.sin(Math.min(1, k * 1.15) * Math.PI); o[BX] = -0.2 * u; o[HX] = -0.24 * u; for (const [i, s] of [[LX, 1], [RX, -1]]) { o[i] = s * (0.45 + 0.42 * u); o[i + 1] = 0.95 + 0.85 * u; o[i + 2] = 0.12; } o[UP] = 0.06 * u; }],
  /** Ngó hai bên rồi gật */
  peek: [1.8, (o, k) => { o[HY] = Math.sin(k * 6.283) * 0.7; o[BY] = Math.sin(k * 6.283 - 0.5) * 0.22; o[HX] = 0.1 * Math.sin(k * 12.5); }],
} satisfies Record<string, [number, (o: Pose, k: number) => void]>;
export type ActId = keyof typeof ACTS;

export interface Drive { steer: number; drift: number; air: boolean; boost: boolean; stun: boolean; pace: number; acc: number; wait: boolean; look: boolean; win: boolean; lose: boolean }
const PIV = 0.55, Z = new THREE.Vector3(0, 0, 1), NECK = 0.85, eu = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), A = new THREE.Vector3(), H = new THREE.Vector3();
/** Diễn viên: nhận tình huống, trộn các lớp động tác rồi đặt vào khớp của mô hình */
export class Actor {
  v: KartView; seed: number; T: number; cur: Pose = new Float32Array(N); tmp: Pose = new Float32Array(N); L = {} as Record<LayerId, Layer>; one: { f: (o: Pose, k: number) => void; t: number; D: number } | null = null; s: Spring[]; ears: Spring; splay: Spring; rib: Spring; sway: Spring; tail: Spring; want: Mood = 'ok'; lid = 0; nextBlink: number; twitch = 0; twitchAt: number; standing = false; pace = 0; steer = 0; wag = 0.14; wagV = 3;
  constructor(v: KartView, seed = 0) {
    this.v = v; this.seed = seed; this.T = seed * 1.7; for (const k in LAYERS) { const [rate, f] = LAYERS[k as LayerId]; this.L[k as LayerId] = { w: 0, to: 0, rate, f }; }
    this.s = [[170, 17], [150, 18], [150, 16], [130, 13], [140, 17], [120, 13]].map(([k, c]) => new Spring(k, c)); this.ears = new Spring(150, 9); this.splay = new Spring(130, 9); this.rib = new Spring(60, 7, -1.2); this.sway = new Spring(55, 5); this.tail = new Spring(70, 5); this.L.drift.f = (o) => { const k = this.skid; o[BZ] = k * 0.2 - this.steer * 0.05; o[HZ] = -k * 0.24; o[HY] = -this.steer * 0.3 - k * 0.32; o[BX] = 0.1; o[HX] = 0.05; }; this.nextBlink = 1 + (seed * 1.37) % 2.4; this.twitchAt = 2 + (seed * 2.1) % 4; this.solve(0);
  }
  set(k: LayerId, on: boolean | number) { this.L[k].to = +on; }
  /** Vào thẳng tư thế, bỏ qua đoạn chuyển */
  snap() { for (const k in this.L) { const l = this.L[k as LayerId]; l.w = l.to; } this.blend(0); this.s.forEach((s, i) => { s.x = this.cur[i]; s.v = 0; }); this.solve(0); }
  act(k: ActId) { const [D, f] = ACTS[k]; this.one = { f, t: 0, D }; }
  face(m: Mood) { this.want = m; }
  drive(dt: number, d: Drive) {
    this.pace = d.pace; this.steer = d.steer; this.set('wait', d.wait); this.set('drift', d.drift ? 1 : 0); this.set('boost', d.boost && !d.air); this.set('air', d.air); this.set('look', d.look); this.set('hit', d.stun); this.set('win', d.win && !d.stun); this.set('lose', d.lose);
    if (d.drift) this.skid = d.drift;
    this.face(d.stun ? 'hurt' : d.win ? 'happy' : d.lose ? 'sad' : d.air ? 'wow' : d.boost ? 'happy' : d.drift ? 'focus' : this.one && this.one.f === ACTS.pump[1] ? 'happy' : 'ok'); this.wag = d.win || d.boost ? 0.55 : 0.14; this.wagV = d.win || d.boost ? 17 : 3.1; this.acc = d.acc; this.step(dt);
  }
  acc = 0; /** Chỗ hai tay nắm tay lái lúc này */ hold = new Float32Array(6); m: Limbs = { hand: [new THREE.Vector3(), new THREE.Vector3()], grip: [0, 0], open: [false, false], standing: false, kick: [0, 0], up: 0, wild: 0, T: 0 }; /** Chiều đang trượt, giữ lại để lúc nhả drift người ngả về dần */ skid = 1;
  /** Tư thế gốc khi ngồi lái: hai tay nắm vô lăng hoặc ghi đông */
  private seat(o: Pose) {
    const s = this.steer, v = this.v, T = this.T; o.fill(0); o[BX] = this.pace * 0.05 - this.acc * 0.0045; o[BZ] = -s * 0.1; o[HX] = -this.acc * 0.0085 + Math.sin(T * 7) * 0.012 * this.pace; o[HY] = -s * 0.36; o[HZ] = -s * 0.2 + Math.sin(T * 6.3) * 0.02;
    if (v.bike) { const a = -s * 0.22, c = Math.cos(a), n = Math.sin(a); for (const [i, k] of [[LX, 1], [RX, -1]]) { o[i] = k * 0.4 * c; o[i + 1] = 1.17; o[i + 2] = 0.38 - k * 0.4 * n; } o[BX] += 0.13; o[HX] -= 0.08; o[GL] = o[GR] = -0.62; }
    else { const a = s * 0.85; for (const [i, k] of [[LX, 1], [RX, -1]]) { const y = k * 0.235 * Math.sin(a); o[i] = k * 0.235 * Math.cos(a); o[i + 1] = 1.07 + y * 0.825; o[i + 2] = 0.37 - y * 0.565; } }
  }
  private blend(dt: number) {
    const o = this.cur, t = this.tmp, T = this.T; if (this.standing) o.fill(0); else this.seat(o); for (let i = 0; i < 6; i++) this.hold[i] = o[LX + i];
    for (const k in this.L) { const l = this.L[k as LayerId]; l.w = l.to > l.w ? Math.min(l.to, l.w + dt * l.rate) : Math.max(l.to, l.w - dt * l.rate); if (l.w <= 0) continue; t.set(o); l.f(t, T); const w = ease(l.w); for (let i = 0; i < N; i++) o[i] += (t[i] - o[i]) * w; }
    const a = this.one; if (a) { a.t += dt; if (a.t >= a.D) this.one = null; else { t.set(o); a.f(t, a.t / a.D); const w = Math.min(ease(a.t / 0.09), ease((a.D - a.t) / 0.2)); for (let i = 0; i < N; i++) o[i] += (t[i] - o[i]) * w; } }
  }
  /** Mô hình có khuỷu, có gối: chỉ đưa điểm đến, khớp giữa tự gập */
  private limbs(v: KartView, up: number) {
    const m = this.m, p = this.cur, f = this.one?.f; for (let i = 0; i < 2; i++) { const j = LX + i * 3, h = i * 3; m.hand[i].set(p[j], p[j + 1] + up, p[j + 2]).sub(v.body.position).applyQuaternion(qi); m.grip[i] = this.standing ? 0 : 1 - clamp(Math.hypot(p[j] - this.hold[h], p[j + 1] - this.hold[h + 1], p[j + 2] - this.hold[h + 2]) * 5, 0, 1); m.kick[i] = p[GL + i]; }
    const flail = f === ACTS.stretch[1] || this.L.air.w + this.L.hit.w + this.L.clap.w > 0.5; m.open[0] = flail || f === ACTS.wave[1] || this.L.wait.w > 0.5; m.open[1] = flail; m.standing = this.standing; m.up = up; m.wild = this.L.hit.w + this.L.air.w * 0.5; m.T = this.T; v.limbs!(m);
  }
  step(dt: number) { this.T += dt; this.blend(dt); this.solve(dt); }
  private solve(dt: number) {
    const v = this.v, p = this.cur, T = this.T, b = v.build, S = this.s, up = v.lift + p[UP]; for (let i = 0; i < 6; i++) S[i].to(p[i], dt);
    // Thân xoay quanh hông, đầu gắn vào cổ nên đi theo thân
    q.setFromEuler(eu.set(S[BX].x, S[BY].x, S[BZ].x)); v.body.quaternion.copy(q); A.set(0, PIV * b[1], -0.2 * b[2]).applyQuaternion(q); v.body.position.set(-A.x, PIV + up - A.y, -0.2 - A.z);
    A.set(0, v.neck?.[0] ?? NECK * b[1], v.neck?.[1] ?? 0.08).applyQuaternion(q); v.head.position.set(A.x, PIV + up + A.y, -0.2 + A.z); v.head.rotation.set(S[HX].x + S[BX].x * 0.4, S[HY].x + S[BY].x * 0.5, S[HZ].x + S[BZ].x * 0.45, 'YXZ');
    // Tay: xoay và co giãn cánh tay sao cho bàn tay chạm đúng điểm cần nắm
    qi.copy(q).invert(); if (v.limbs) this.limbs(v, up); else { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, j = LX + i * 3, a = v.arms[i]; H.set(p[j], p[j + 1] + up, p[j + 2]).sub(v.body.position).applyQuaternion(qi); H.set(H.x / b[0] - SHOULDER[0] * s, H.y / b[1] - SHOULDER[1], H.z / b[2] - SHOULDER[2]); const l = H.length() || 1; a.quaternion.setFromUnitVectors(Z, H.divideScalar(l)); a.scale.z = clamp(l / REACH, 0.72, 2); }
    v.legs.forEach((l, i) => { const s = i ? -1 : 1; l.rotation.set(v.legs.length > 1 ? p[GL + i] : 0, 0, v.bike && !this.standing ? s * 0.62 : 0); l.position.y = 0.66 + (this.standing ? p[UP] : 0); }); } v.rim.rotation.z = this.steer * 0.85;
    // Nét phụ: tai, khăn, đuôi trễ hơn thân một nhịp
    if (this.twitchAt < T) { this.twitch = 0.3; this.twitchAt = T + 2.4 + ((T * 7.3) % 3.4); } this.twitch = Math.max(0, this.twitch - dt); const air = this.L.air.w, hit = this.L.hit.w, flap = this.ears.to(this.pace * 0.34 + this.L.boost.w * 0.34 + S[BX].v * 0.05 + S[HX].v * 0.035 - air * 0.25 + this.L.lose.w * 0.5 + hit * Math.sin(T * 26) * 0.4, dt), open = this.splay.to(air * 0.75 + this.L.run.w * 0.2 + S[HZ].v * 0.02 + this.pace * 0.1, dt);
    v.ears.forEach((e, i) => { const s = i ? -1 : 1, tw = i === (Math.floor(T) & 1) ? Math.sin((this.twitch / 0.3) * Math.PI * 3) * 0.22 * (this.twitch > 0 ? 1 : 0) : 0, side = S[HZ].x * 0.25; if (v.ear === 'up') e.rotation.set(-flap - tw * 0.6, 0, -s * open * 0.35 - side + tw * s); else if (v.ear === 'hang') e.rotation.set(flap * 0.9, 0, s * Math.max(0, open + flap * 0.25) * 1.15 - side); else if (v.ear === 'side') e.rotation.set(0, s * flap * 0.9, s * open * 0.7 - s * this.L.lose.w * 0.4 + tw * s); else e.rotation.set(-flap * 0.6, 0, -side * 2 - S[HZ].v * 0.03); });
    const gust = clamp(this.pace + this.L.boost.w * 0.35 + this.L.run.w * 0.55 + air * 0.3, 0, 1.3); v.ribbon.rotation.x = this.rib.to((v.bike || this.standing ? -1.15 + gust * 1.05 : 0.02 + gust * 0.12) + Math.sin(T * (5 + gust * 13)) * (0.05 + gust * 0.1), dt); v.ribbon.rotation.y = this.sway.to(this.steer * 0.7 - S[BY].x + Math.sin(T * (3 + gust * 9)) * (0.06 + gust * 0.14), dt); v.ribbon.scale.z = 0.85 + Math.min(1, gust) * 0.3;
    if (v.tail) { v.tail.rotation.y = this.tail.to(this.steer * 0.75 + Math.sin(T * this.wagV + this.seed) * this.wag, dt); v.tail.rotation.x = this.pace * 0.16 + S[HX].x * 0.4 - this.L.lose.w * 0.4; }
    // Đổi nét mặt đi qua một cái chớp mắt; bị trúng đòn thì đổi ngay
    this.lid -= dt; if (this.want !== v.mood && v.mood !== 'blink') { if (this.want === 'hurt' || dt === 0) v.face(this.want); else { v.face('blink'); this.lid = 0.06; } } else if (v.mood === 'blink' && this.lid <= 0) v.face(this.want); else if (v.mood === 'ok' && T > this.nextBlink) { v.face('blink'); this.lid = 0.11; this.nextBlink = T + (((T * 13.7) % 1) < 0.2 ? 0.28 : 1.8 + ((T * 5.1) % 2.6)); }
  }
}
