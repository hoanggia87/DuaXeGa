import { hoai, type Track, type Theme } from '../sim/track.ts';
import { clamp } from '../sim/math.ts';

/** Sông Sài Gòn chảy dọc trục z giữa hai mốc x này */
export const RIVER = [69, 133] as const;
export const CANAL = -8; // kênh ở miền Tây, chạy dọc trục z
/** Thửa ruộng miền Tây: 0 lúa chín, 1 lúa non, 2 ruộng ngập nước */
export const FW = 54, FD = 46;
export function field(x: number, z: number) { if (Math.abs(x - CANAL) < 30) return 0; const a = Math.floor((x + 13) / FW), b = Math.floor((z + 7) / FD), h = Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1; return h < 0.44 ? 0 : h < 0.74 ? 1 : 2; }
export const stream = (z: number) => 10 * Math.sin(z / 24) + 5 * Math.sin(z / 11);
/** [khoảng cách tới tim đường, độ cao đường, chỉ số, lệch có dấu (dương = bên phải)] */
export function nearest(t: Track, x: number, z: number): [number, number, number, number] {
  let b = 1e9, k = 0; for (let i = 0; i < t.n; i += 3) { const p = t.samples[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < b) { b = q; k = i; } }
  const p = t.samples[k]; return [Math.sqrt(b), p.y, k, (x - p.x) * p.rx + (z - p.z) * p.rz];
}
/** Địa hình các bản đồ tỉnh thành, world.ts nạp vào lúc khởi động */
export const HEIGHT: Partial<Record<Theme, (t: Track, x: number, z: number) => number>> = {};
export const smooth = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** Bậc thang: mặt bậc phẳng, vách dốc */
const terrace = (h: number, s = 2.6) => { const q = h / s, f = Math.floor(q); return (f + (q - f) ** 6) * s; };
/** Độ cao mặt đất ngoài đường đua */
export function hAt(t: Track, th: Theme, x: number, z: number): number {
  const own = HEIGHT[th]; if (own) return own(t, x, z);
  if (th === 'saigon') return x > RIVER[0] && x < RIVER[1] ? -6 : -0.3;
  if (th === 'benthanh') return -0.3;
  if (th === 'hoian') return Math.abs(z - hoai(x)) < 22 ? -5 : 0.25;
  const [d, y] = nearest(t, x, z);
  if (th === 'mientay') return Math.abs(x - CANAL) < 8 ? -3.2 : field(x, z) === 2 && d > t.limit + 5 ? -0.6 : -0.35 + smooth(40, 120, d) * Math.max(0, Math.sin(x * 0.03) * Math.cos(z * 0.026)) * 1.2;
  // Tây Bắc: trộn độ cao theo khoảng cách để sườn núi liền mạch, trong vòng là thung lũng, ngoài vòng là vách núi
  let w = 0, s = 0, side = 0; for (let i = 0; i < t.n; i += 4) { const p = t.samples[i], dx = x - p.x, dz = z - p.z, k = 1 / ((dx * dx + dz * dz) ** 2 + 1); w += k; s += p.y * k; side += (dx * p.rx + dz * p.rz > 0 ? 1 : -1) * k; }
  const yb = d < t.limit + 5 ? y : s / w, inside = side > 0, e = d - t.limit - 1.5; let h = yb - 0.4; if (e <= 0) return y - 0.4;
  const n = Math.sin(x * 0.045) * Math.cos(z * 0.038);
  if (inside) { { const u = clamp((e - 1) / 58, 0, 1); h += (-14 + n * 3 - h) * (1 - (1 - u) ** 2.2); } h = Math.min(y - 0.4, Math.max(-13.4, terrace(h))); const c = Math.abs(x - stream(z)); if (Math.abs(z) < 120 && h < -6) h = Math.min(h, -19 + smooth(5, 13, c) * 30); }
  else { h += smooth(0, 90, e) * (34 + n * 16) + smooth(0, 10, e) * 2.5; h = terrace(h, 3.2); if (e < 4) h = Math.min(h, y + e * 1.2); }
  return h;
}
