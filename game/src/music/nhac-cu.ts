/** Nhạc cụ Việt Nam tổng hợp bằng toán, không dùng tiếng thu sẵn. Mỗi hàm trả về một mảng mẫu âm thanh. */
export const SR = 44100;
const TAU = Math.PI * 2; let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; }; export const gieo = (n: number) => { seed = n; };
/** Luyến láy: '/' vuốt từ dưới lên, '~' rung, '\\' nhấn xuống rồi về */
export type Lay = '' | '/' | '~' | '\\';
const bend = (l: Lay, t: number, depth = 1) => { const vib = l === '~' ? 0.35 * depth * Math.sin(TAU * 5.6 * t) * Math.min(1, Math.max(0, t - 0.1) * 6) : 0, up = l === '/' ? -2 * depth * Math.exp(-t * 22) : l === '\\' ? 1.4 * depth * Math.exp(-t * 16) : 0; return 2 ** ((vib + up) / 12); };
const buf = (d: number) => new Float32Array(Math.ceil(d * SR)), fade = (o: Float32Array, s = 0.02) => { const n = Math.min(o.length, Math.ceil(s * SR)); for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };
/** Dây gảy Karplus–Strong. sang: độ sáng 0–1, ngan: giây để tiếng tắt, cho: chỗ gảy trên dây */
export function day(f: number, d: number, { sang = 0.6, ngan = 1.4, cho = 0.13, lay = '' as Lay, than = 0 } = {}) {
  const P = SR / f, N = Math.ceil(P * 1.3) + 8, line = new Float32Array(N), o = buf(d + 0.12), S = 0.5 * (1 - sang), fb = 0.001 ** (1 / (f * ngan)), ex = new Float32Array(Math.ceil(P)); let lp = 0, prev = 0;
  for (let i = 0; i < ex.length; i++) { lp += (rnd() - lp) * (0.25 + sang * 0.7); ex[i] = lp; } const c = Math.max(1, Math.round(P * cho)); let e = 0; for (let i = 0; i < ex.length; i++) e += ex[i] / ex.length;
  for (let i = 0, w = 0; i < o.length; i++) {
    const L = P / bend(lay, i / SR) - S, r = i - L, a = Math.floor(r), k = r - a, y = r < 0 ? 0 : line[a % N] * (1 - k) + line[(a + 1) % N] * k, z = y * (1 - S) + prev * S; prev = y;
    const x = (i < ex.length ? ex[i] - e : 0) - (i >= c && i - c < ex.length ? ex[i - c] - e : 0); let v = x * 0.6 + z * fb; if (i / SR > d) v *= 0.996; line[i % N] = v; w += (v - w) * 0.09; o[i] = v + w * than;
  }
  return fade(o);
}
/** Đàn bầu: tiếng bội âm trong, vuốt và rung sâu */
export function bau(f: number, d: number, lay: Lay = '') { const o = buf(d + 0.35); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += (f * bend(lay, t * 0.55, lay === '~' ? 1.5 : 1.6)) / SR; const e = Math.min(1, t / 0.006) * Math.exp(-t * 1.5) * (t > d ? Math.exp(-(t - d) * 12) : 1); o[i] = e * (Math.sin(TAU * p) + 0.42 * Math.exp(-t * 2) * Math.sin(TAU * 2 * p) + 0.3 * Math.exp(-t * 4) * Math.sin(TAU * 3 * p) + 0.12 * Math.exp(-t * 7) * Math.sin(TAU * 5 * p)) * 0.55; } return fade(o); }
/** Sáo trúc */
export function sao(f: number, d: number, lay: Lay = '') { const o = buf(d + 0.08); let p = 0, a = 0, b = 0; const k = Math.min(0.5, (TAU * f * 1.5) / SR); for (let i = 0; i < o.length; i++) { const t = i / SR, vib = 1 + 0.006 * Math.sin(TAU * 5.2 * t) * Math.min(1, Math.max(0, t - 0.15) * 4); p += (f * bend(lay, t, 0.7) * vib) / SR; a += (rnd() - a) * k; b += (a - b) * k * 0.5; const e = Math.min(1, t / 0.035) * (t > d ? Math.max(0, 1 - (t - d) / 0.08) : 1); o[i] = e * (Math.sin(TAU * p) + 0.32 * Math.sin(TAU * 2 * p) + 0.1 * Math.sin(TAU * 3 * p) + (a - b) * (0.28 + 0.9 * Math.exp(-t * 40))) * 0.42; } return o; }
/** Kèn dăm: saranai của người Chăm */
export function ken(f: number, d: number, lay: Lay = '') { const o = buf(d + 0.05), H = Math.min(14, Math.floor(9000 / f)), A = Array.from({ length: H }, (_, i) => { const h = (i + 1) * f; return (0.35 / (i + 1) ** 0.6) * (0.35 + Math.exp(-(((h - 1250) / 520) ** 2)) + 0.6 * Math.exp(-(((h - 2900) / 700) ** 2))); }); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, vib = 1 + 0.009 * Math.sin(TAU * 6 * t) * Math.min(1, Math.max(0, t - 0.08) * 6); p += (f * bend(lay, t, 0.8) * vib) / SR; const e = Math.min(1, t / 0.018) * (t > d ? Math.max(0, 1 - (t - d) / 0.05) : 1); let s = 0; for (let h = 0; h < H; h++) s += A[h] * Math.sin(TAU * (h + 1) * p); o[i] = s * e * 0.8; } return o; }
/** Tổng các tiếng ngân tắt dần, dùng cho tre, chiêng, chuông */
const ngan = (f: number, d: number, P: [number, number, number][], at = 0.001) => { const o = buf(d); for (const [r, a, k] of P) { const w = (TAU * f * r) / SR; if (f * r > 16000) continue; for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += a * Math.sin(w * i) * Math.exp(-t * k) * Math.min(1, t / at); } } return fade(o); };
const go = (o: Float32Array, v: number, k: number, m = 0.6) => { let l = 0; for (let i = 0; i < Math.min(o.length, SR * 0.09); i++) { l += (rnd() - l) * m; o[i] += l * v * Math.exp((-i / SR) * k); } return o; };
/** Đàn t'rưng: ống tre */
export const trung = (f: number) => go(ngan(f, 0.7, [[1, 0.75, 7.5], [2.02, 0.12, 15], [3.93, 0.2, 30], [6.7, 0.07, 55]]), 0.32, 170);
/** Chiêng núm Tây Nguyên: dạo nhịp ngân dài, hơi phách */
export const chieng = (f: number, d = 2) => go(ngan(f, d, [[1, 0.6, 2.1], [1.006, 0.3, 1.8], [2.01, 0.28, 3], [2.74, 0.16, 4], [3.76, 0.1, 5.5], [5.1, 0.06, 8]], 0.006), 0.1, 90, 0.3);
/** Trống: cao, độ ngân, tiếng da */
export function trong(f: number, k = 9, da = 0.35) { const o = buf(Math.min(0.9, 6 / k)); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += (f * (1 + 0.7 * Math.exp(-t * 45))) / SR; o[i] = Math.exp(-t * k) * 0.8 * Math.sin(TAU * p) + 0.25 * Math.exp(-t * k * 2.2) * Math.sin(TAU * 1.59 * p); } return fade(go(o, da, 75, 0.45)); }
/** Phách, sênh, song loan */
export const phach = (f = 1900) => go(ngan(f, 0.12, [[1, 0.5, 55], [1.52, 0.3, 75], [2.7, 0.15, 110]]), 0.3, 260, 0.9);
/** Chùm xóc nhạc của hát then */
export const xoc = () => { const o = ngan(5200, 0.2, [[1, 0.12, 24], [1.23, 0.1, 28], [1.41, 0.1, 30], [1.77, 0.08, 36]]); let q = 0; for (let i = 0; i < o.length; i++) { const x = rnd(), h = x - q; q = x; o[i] += h * 0.13 * Math.exp((-i / SR) * 32); } return fade(o); };
export const tram = (f: number, d: number) => day(f, d, { sang: 0.12, ngan: 1.1, cho: 0.3, than: 1.6 });
/** Đàn nhị: tiếng kéo vĩ, vào chậm, rung sâu */
export function nhi(f: number, d: number, lay: Lay = '') { const o = buf(d + 0.07), H = Math.min(16, Math.floor(8000 / f)), A = Array.from({ length: H }, (_, i) => { const h = (i + 1) * f; return (0.5 / (i + 1)) * (0.4 + 0.9 * Math.exp(-(((h - 900) / 420) ** 2)) + 0.5 * Math.exp(-(((h - 2300) / 600) ** 2))); }); let p = 0, l = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, vib = 1 + 0.008 * Math.sin(TAU * 5.4 * t) * Math.min(1, Math.max(0, t - 0.1) * 5); p += (f * bend(lay || (d > 0.4 ? '/' : ''), t, 0.6) * vib) / SR; l += (rnd() - l) * 0.3; const e = Math.min(1, t / 0.045) * (t > d ? Math.max(0, 1 - (t - d) / 0.07) : 1); let x = 0; for (let h = 0; h < H; h++) x += A[h] * Math.sin(TAU * (h + 1) * p); o[i] = e * (x * 0.85 + l * 0.03); } return o; }
/** Khèn Mông: hai ống kêu cùng lúc, cách quãng năm */
export function khen(f: number, d: number, lay: Lay = '') { const o = buf(d + 0.06); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += (f * bend(lay, t, 0.4)) / SR; const e = Math.min(1, t / 0.025) * (t > d ? Math.max(0, 1 - (t - d) / 0.06) : 1) * (0.88 + 0.12 * Math.sin(TAU * 7 * t)); let x = 0; for (const [r, v] of [[1, 1], [1.498, 0.4]]) for (let h = 1; h < 8 && f * r * h < 7000; h++) x += (v / h ** (h % 2 ? 0.9 : 1.5)) * Math.sin(TAU * p * r * h); o[i] = x * e * 0.3; } return o; }
/** Đàn đá */
export const da = (f: number) => go(ngan(f, 1.3, [[1, 0.6, 3.4], [2.76, 0.3, 7], [5.4, 0.16, 14], [8.9, 0.07, 26]]), 0.16, 300, 0.95);
/** K'lông pút: vỗ tay cho hơi lùa vào ống tre */
export const put = (f: number) => go(ngan(f, 0.6, [[1, 0.8, 7], [3.01, 0.12, 14]], 0.008), 0.35, 45, 0.12);
/** Chập chõa */
export const chap = (k = 6) => { const o = ngan(1, Math.min(1.1, 5 / k), [[3170, 0.09, k], [4230, 0.09, k], [5410, 0.08, k * 1.2], [6890, 0.07, k * 1.4], [8350, 0.06, k * 1.6]]); let q = 0; for (let i = 0; i < o.length; i++) { const x = rnd(); o[i] += (x - q) * 0.17 * Math.exp((-i / SR) * k * 1.3); q = x; } return fade(o); };
/** Tiếng vỗ của nhịp phố */
export const vo = () => { const o = buf(0.22); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; a += (rnd() - a) * 0.42; b += (a - b) * 0.09; o[i] = (a - b) * 1.1 * (Math.exp(-t * 20) + (t < 0.03 ? Math.exp(-(t % 0.011) * 260) : 0)); } return fade(o); };
/** Bass điện tử */
export const bassdien = (f: number, d: number) => { const o = buf(d); let p = 0, l = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p = (p + f / SR) % 1; const k = 0.03 + 0.22 * Math.exp(-t * 14); l += (p * 2 - 1 - l) * k; o[i] = (l * 0.7 + 0.5 * Math.sin(TAU * p)) * Math.min(1, t / 0.004) * Math.exp(-t * 3); } return fade(o, 0.03); };
