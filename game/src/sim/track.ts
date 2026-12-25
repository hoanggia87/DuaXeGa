import { clamp, wrapAngle } from './math.ts';
export type Theme = 'lang' | 'cho' | 'pho' | 'deo';
export interface TrackDef {
  id: string; name: string; desc: string; theme: Theme;
  /** Điểm điều khiển [x, z, cao] */
  pts: [number, number, number][];
  half: number; shoulder: number;
  /** Vị trí theo tỉ lệ vòng đua 0–1 */
  boxes: number[]; pads: [number, number][]; jumps: number[];
}
export interface Sample { x: number; y: number; z: number; tx: number; tz: number; rx: number; rz: number; h: number; curv: number }
export interface Loc { i: number; s: number; d: number }

export class Track {
  def: TrackDef; samples: Sample[] = []; n = 0; len = 0; ds = 1; half: number; limit: number;
  constructor(def: TrackDef) {
    this.def = def; this.half = def.half; this.limit = def.half + def.shoulder;
    const P = def.pts, m = P.length, raw: number[][] = [];
    for (let i = 0; i < m; i++) {
      const [a, b, c, d] = [P[(i + m - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]];
      for (let k = 0; k < 60; k++) {
        const t = k / 60, t2 = t * t, t3 = t2 * t;
        raw.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    const cum = [0];
    for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.len = cum[raw.length]; this.n = Math.round(this.len); this.ds = this.len / this.n;
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const s = i * this.ds;
      while (cum[j + 1] < s) j++;
      const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[(j + 1) % raw.length];
      this.samples.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, tx: 0, tz: 1, rx: -1, rz: 0, h: 0, curv: 0 });
    }
    for (let i = 0; i < this.n; i++) {
      const a = this.at(i - 1), b = this.at(i + 1), c = this.samples[i], l = Math.hypot(b.x - a.x, b.z - a.z);
      c.tx = (b.x - a.x) / l; c.tz = (b.z - a.z) / l; c.rx = -c.tz; c.rz = c.tx; c.h = Math.atan2(c.tx, c.tz);
    }
    // Dương = cua phải
    for (let i = 0; i < this.n; i++) this.samples[i].curv = -wrapAngle(this.at(i + 3).h - this.at(i - 3).h) / (6 * this.ds);
  }
  /** Dời một mốc (tỉ lệ vòng) về chỗ thẳng nhất trong khoảng ±6% */
  straight(f: number) {
    let best = 1e9, bi = 0; const w = Math.round(this.n * 0.06), c = Math.round(f * this.n);
    for (let i = c - w; i <= c + w; i += 2) { let m = 0; for (let k = -6; k < 18; k++) m = Math.max(m, Math.abs(this.at(i + k).curv)); m += Math.abs(i - c) * 1e-5; if (m < best) { best = m; bi = i; } }
    return (((bi % this.n) + this.n) % this.n) * this.ds;
  }
  at(i: number) { return this.samples[((i % this.n) + this.n) % this.n]; }
  atS(s: number) { return this.at(Math.round(s / this.ds)); }
  point(s: number, d: number) { const p = this.atS(s); return { x: p.x + p.rx * d, y: p.y, z: p.z + p.rz * d }; }
  /** Tìm vị trí trên đường, chỉ dò quanh hint nên đường được phép chạy gần nhau. */
  locate(x: number, z: number, hint = -1): Loc {
    let best = 1e9, bi = 0;
    const from = hint < 0 ? 0 : hint - 14, to = hint < 0 ? this.n : hint + 15;
    for (let i = from; i < to; i++) { const p = this.at(i), q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; bi = i; } }
    bi = ((bi % this.n) + this.n) % this.n;
    const p = this.samples[bi], dx = x - p.x, dz = z - p.z;
    return { i: bi, s: bi * this.ds + clamp(dx * p.tx + dz * p.tz, -this.ds, this.ds), d: dx * p.rx + dz * p.rz };
  }
  height(loc: Loc) {
    const f = loc.s / this.ds - loc.i, a = this.samples[loc.i], b = this.at(loc.i + (f >= 0 ? 1 : -1));
    return a.y + (b.y - a.y) * Math.min(1, Math.abs(f));
  }
}
export const TRACKS: TrackDef[] = [
  { id: 'lang', name: 'Làng Quê', desc: 'Ruộng lúa, bờ tre và những đống rơm vàng', theme: 'lang', half: 7.5, shoulder: 4.5,
    pts: [[0, -20, 0], [2, 30, 1], [-10, 75, 3], [-48, 98, 4], [-90, 82, 3], [-96, 40, 1], [-66, 8, 0], [-68, -28, 0], [-104, -52, 1], [-110, -95, 2], [-76, -128, 2], [-26, -118, 1], [0, -74, 0]],
    boxes: [0.14, 0.4, 0.62, 0.86], pads: [[0.08, 0], [0.5, 3], [0.74, -3]], jumps: [0.33] },
  { id: 'cho', name: 'Chợ Nổi', desc: 'Cầu gỗ bắc qua sông, ghe trái cây hai bên', theme: 'cho', half: 7, shoulder: 3,
    pts: [[84, -10, 1], [88, 42, 1], [60, 82, 2], [16, 84, 3], [-12, 54, 2], [-46, 42, 1], [-78, 70, 1], [-116, 56, 2], [-122, 8, 2], [-92, -32, 1], [-44, -28, 1], [-14, -56, 2], [-10, -98, 3], [30, -124, 2], [74, -102, 1], [84, -56, 1]],
    boxes: [0.12, 0.36, 0.6, 0.82], pads: [[0.05, 0], [0.46, 0], [0.68, 2.5]], jumps: [0.54, 0.9] },
  { id: 'pho', name: 'Phố Cổ Đêm Hội', desc: 'Khu phố rằm rực rỡ đèn ông sao', theme: 'pho', half: 6.8, shoulder: 2.4,
    pts: [[0, 0, 0], [50, -2, 0], [98, 4, 0], [120, 36, 1], [98, 68, 2], [58, 74, 2], [38, 102, 2], [50, 138, 1], [28, 170, 0], [-18, 176, 0], [-60, 160, 0], [-72, 122, 1], [-54, 90, 2], [-62, 56, 1], [-80, 24, 0], [-46, -2, 0]],
    boxes: [0.1, 0.34, 0.56, 0.8], pads: [[0.06, 2], [0.44, 0], [0.66, -2]], jumps: [0.6] },
  { id: 'deo', name: 'Đèo Mây', desc: 'Leo đèo giữa ruộng bậc thang và biển mây', theme: 'deo', half: 7, shoulder: 3.2,
    pts: [[0, -108, 0], [52, -104, 1], [96, -78, 4], [88, -36, 7], [46, -14, 9], [50, 24, 12], [96, 46, 15], [100, 92, 18], [58, 118, 20], [12, 98, 21], [-14, 58, 19], [-52, 62, 16], [-88, 98, 14], [-126, 74, 12], [-118, 24, 9], [-72, 0, 7], [-74, -44, 5], [-116, -76, 3], [-94, -120, 1], [-46, -112, 0]],
    boxes: [0.13, 0.36, 0.58, 0.83], pads: [[0.04, 0], [0.27, 0], [0.7, 2]], jumps: [0.5, 0.76] },
];
export const trackById = (id: string) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
