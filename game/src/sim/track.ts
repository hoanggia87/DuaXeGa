import { clamp, wrapAngle } from './math.ts';
import { MORE, SCENIC, type MapId } from './tracks/index.ts';
export type Theme = 'saigon' | 'benthanh' | 'hoian' | 'mientay' | 'taybac' | MapId;
export interface TrackDef {
  id: string; name: string; desc: string; theme: Theme;
  /** Điểm điều khiển [x, z, cao] */
  pts: [number, number, number][];
  half: number; shoulder: number;
  /** Vị trí theo tỉ lệ vòng đua 0–1 */
  boxes: number[]; pads: [number, number][]; jumps: number[];
  /** Các đoạn sương mù dày */
  fog?: [number, number][];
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
/** Tim sông Hoài uốn nhẹ; đường chạy dọc hai bờ */
export const hoai = (x: number) => 12 * Math.sin(x / 42);
const bank = (xs: number[], o: number): [number, number, number][] => xs.map((x) => [x, hoai(x) + o, 0.6]);
export const TRACKS: TrackDef[] = [
  // Nguyễn Huệ → bến Bạch Đằng → cầu Ba Son → Thủ Thiêm → hầm chui dưới sông → cầu vượt → về Nguyễn Huệ
  { id: 'saigon', name: 'Sài Gòn', desc: 'Phố đi bộ Nguyễn Huệ, cầu Ba Son, hầm Thủ Thiêm và metro chạy trên đầu', theme: 'saigon', half: 8, shoulder: 2.4,
    pts: [[-30, 0, 0], [2, 0, 0], [28, 5, 0], [45, 26, 0.6], [49, 54, 2.4], [54, 82, 5.5], [74, 104, 9], [102, 110, 11], [130, 104, 9.5], [152, 84, 6], [162, 52, 2], [164, 16, 0], [162, -22, 0], [157, -54, -2.6], [139, -80, -7.4], [108, -92, -11.5], [76, -92, -11.5], [44, -88, -7.2], [14, -88, -2], [-18, -92, 0], [-52, -94, 0.6], [-86, -84, 3.4], [-108, -56, 5], [-104, -24, 2.6], [-76, -3, 0.2]],
    boxes: [0.09, 0.3, 0.46, 0.66, 0.86], pads: [[0.05, 0], [0.24, 0], [0.42, 2.5], [0.62, -2]], jumps: [0.36] },
  { id: 'benthanh', name: 'Chợ Bến Thành', desc: 'Lạng lách giữa sạp đồ khô, quần áo, hàng ăn trong lòng chợ', theme: 'benthanh', half: 6.8, shoulder: 1.6,
    pts: [[84, -121, 0], [54, -123, 0], [24, -112, 0], [4, -84, 0], [0, -52, 0], [-17, -26, 0], [-50, -19, 0], [-82, -8, 0], [-91, 20, 0], [-72, 46, 0], [-38, 49, 0], [-5, 45, 0], [24, 33, 0], [41, 5, 0], [60, -23, 0], [91, -31, 0], [124, -24, 0], [150, -40, 0], [157, -72, 0], [142, -104, 0], [114, -118, 0]],
    boxes: [0.16, 0.36, 0.56, 0.8], pads: [[0.05, 0], [0.28, 0], [0.5, 2], [0.78, 0]], jumps: [0.92] },
  { id: 'hoian', name: 'Phố Cổ Hội An', desc: 'Một bên sông Hoài, một bên nhà cổ, đèn lồng giăng kín lối', theme: 'hoian', half: 6.6, shoulder: 2,
    pts: [...bank([-16, 16, 48, 80, 112], 34), [140, 23, 1.8], [152, -1, 3.2], [140, -27, 1.8], ...bank([112, 80, 48, 16, -16, -48, -80, -112], -34), [-140, -25, 1.8], [-152, 0, 3.2], [-140, 25, 1.8], ...bank([-112, -80, -48], 34)],
    boxes: [0.12, 0.34, 0.6, 0.84], pads: [[0.06, 2], [0.42, 0], [0.68, -2]], jumps: [0.55] },
  { id: 'mientay', name: 'Miền Tây', desc: 'Đồng lúa chín vàng ươm, hàng thốt nốt và những con kênh', theme: 'mientay', half: 7.5, shoulder: 4,
    pts: [[104, -26, 0], [106, 8, 0], [94, 46, 0], [62, 72, 0.4], [24, 70, 1], [-8, 62, 2.6], [-40, 72, 0.8], [-76, 92, 0], [-114, 80, 0], [-126, 42, 0], [-102, 12, 0], [-66, 2, 0], [-52, -26, 0], [-74, -56, 0], [-110, -78, 0], [-106, -116, 0], [-68, -130, 0.2], [-34, -118, 1], [-8, -106, 2.6], [20, -104, 0.8], [52, -110, 0], [84, -96, 0], [101, -62, 0]],
    boxes: [0.12, 0.34, 0.58, 0.82], pads: [[0.05, 0], [0.4, 3], [0.7, -3], [0.9, 0]], jumps: [0.24, 0.72] },
  { id: 'taybac', name: 'Đèo Tây Bắc', desc: 'Dốc cao trên biển mây, ruộng bậc thang, có đoạn sương mù mịt', theme: 'taybac', half: 7.2, shoulder: 2.8,
    pts: [[0, -130, 0], [45, -126, 1], [88, -108, 5], [116, -76, 11], [112, -40, 17], [128, -4, 23], [122, 36, 29], [92, 64, 34], [82, 98, 38], [48, 122, 41], [8, 112, 42], [-28, 126, 40], [-64, 114, 35], [-84, 80, 29], [-114, 58, 23], [-126, 20, 17], [-104, -14, 12], [-112, -52, 7], [-92, -92, 3], [-46, -122, 0.4]],
    boxes: [0.12, 0.33, 0.56, 0.8], pads: [[0.05, 0], [0.22, 0], [0.38, 2], [0.72, -2]], jumps: [0.88], fog: [[0.27, 0.4], [0.64, 0.75]] },
  ...MORE, ...SCENIC,
];
/** Ba giải đấu, mỗi giải là một chuỗi chặng */
export type CupId = 'vung' | 'tinh' | 'canh';
export const CUPS: { id: CupId; name: string; note: string; tracks: TrackDef[] }[] = [
  { id: 'vung', name: 'Năm Vùng', note: 'Đua lần lượt 5 vùng miền, cộng điểm.', tracks: TRACKS.slice(0, 5) },
  { id: 'tinh', name: 'Tỉnh Thành', note: 'Tám chặng từ Đà Lạt ra Hà Nội, cộng điểm.', tracks: MORE },
  { id: 'canh', name: 'Cảnh Đẹp', note: 'Mười chặng từ Cao Bằng vào Đồng Nai, cộng điểm.', tracks: SCENIC },
];
export const cupById = (id: string) => CUPS.find((c) => c.id === id) ?? CUPS[0];
export const trackById = (id: string) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
