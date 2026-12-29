import * as K from './nhac-cu.ts';
/** Nốt: bậc 1–5 trong thang âm, ' lên quãng tám, , xuống quãng tám, rồi / ~ \ là luyến láy, :n là số ô nhịp. "-" là nghỉ. "|" chỉ để dễ đọc. */
export type Not = { at: number; n: number; m: number; lay: K.Lay };
export interface Bai { id: string; ten: string; bpm: number; o: number; goc: number; thang: number[]; ve(b: Ban): void }
export class Ban {
  /** Giai điệu và nền (trống, bass) để riêng, lúc xuất mới cân với nhau */ tieng: Float32Array[][]; nen = 0; lech = 0; q: number; N: number; kho = new Map<string, Float32Array>(); s: Bai; oNhip: number;
  constructor(s: Bai, bars: number, perBeat: number) { this.s = s; this.q = 60 / s.bpm / perBeat; this.oNhip = s.o; this.N = Math.round(bars * s.o * this.q * K.SR); this.tieng = [0, 1].map(() => [0, 1, 2].map(() => new Float32Array(this.N))); }
  hz(m: number) { return 440 * 2 ** ((m - 69) / 12); }
  /** Đặt tiếng vào bài; đuôi tràn cuối bài thì vòng về đầu nên lặp không hở */
  dat(x: Float32Array, step: number, v: number, pan = 0, vang = 0.2) { const a = Math.round(step * this.q * K.SR), l = v * Math.cos((pan + 1) * Math.PI / 4), r = v * Math.sin((pan + 1) * Math.PI / 4), [L, R, S] = this.tieng[this.nen]; for (let i = 0; i < x.length; i++) { const j = (a + i) % this.N; L[j] += x[i] * l; R[j] += x[i] * r; S[j] += x[i] * v * vang; } }
  lay(k: string, f: () => Float32Array) { let x = this.kho.get(k); if (!x) { K.gieo([...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7)); this.kho.set(k, (x = f())); } return x; }
  cau(txt: string, bar: number): Not[] { let at = bar * this.oNhip, n = 1; const out: Not[] = []; for (const w of txt.split(/[\s|]+/).filter(Boolean)) { const m = /^([1-5]|-)([',]*)([/~\\]?)(?::(\d+))?$/.exec(w); if (!m) throw new Error('nốt lạ ' + w); if (m[4]) n = +m[4]; if (m[1] !== '-') out.push({ at, n, m: this.s.goc + this.s.thang[+m[1] - 1] + 12 * [...m[2]].reduce((a, c) => a + (c === "'" ? 1 : -1), 0), lay: m[3] as K.Lay }); at += n; } if (at % this.oNhip) throw new Error(`${this.s.id}: câu lẻ nhịp ${at % this.oNhip} «${txt}»`); return out; }
  choi(k: string, f: (hz: number, d: number, l: K.Lay) => Float32Array, notes: Not[], v: number, pan = 0, vang = 0.2, up = 0) { this.nen = k === 'b' ? 1 : 0; for (const x of notes) { const d = x.n * this.q, m = x.m + up; this.dat(this.lay(`${k}${m}${x.lay}${x.n}`, () => f(this.hz(m), d, x.lay)), x.at, v * (x.at % (this.oNhip / 2) === 0 ? 1.12 : 0.94), pan, vang); } this.nen = 0; }
  /** Bộ gõ: mỗi ký tự một ô, X mạnh, x vừa, . nhẹ, - nghỉ */
  go(k: string, f: () => Float32Array, mau: string, from: number, to: number, v: number, pan = 0, vang = 0.12) { this.nen = 1; const p = mau.replace(/\s/g, ''); for (let s = from * this.oNhip, i = 0; s < to * this.oNhip; s++, i++) { const c = p[i % p.length], g = c === 'X' ? 1 : c === 'x' ? 0.68 : c === '.' ? 0.36 : 0; if (g) this.dat(this.lay(k, f), s, v * g, pan, vang); } this.nen = 0; }
  xuat() { // vang kiểu Schroeder, chạy hai lượt để đuôi vang nối vòng
    const luc = (b: Float32Array[]) => { let e = 1e-9; for (const c of b.slice(0, 2)) for (const x of c) e += x * x; return 10 * Math.log10(e); }, [T, D] = this.tieng, lech = luc(T) - luc(D), can = 10 ** ((lech - Math.min(4, Math.max(0, lech))) / 20); this.lech = lech;
    const [o0, o1, send] = [0, 1, 2].map((c) => T[c].map((x, i) => x + D[c][i] * can)), o = [o0, o1]; for (const ch of [0, 1]) { const C = [1557, 1617, 1491, 1422].map((n) => ({ b: new Float32Array(n + ch * 23), i: 0, l: 0 })), A = [225, 556].map((n) => ({ b: new Float32Array(n + ch * 23), i: 0 })); for (let p = 0; p < 2; p++) for (let i = 0; i < this.N; i++) { let s = 0; for (const c of C) { const y = c.b[c.i]; c.l += (y - c.l) * 0.6; c.b[c.i] = send[i] + c.l * 0.8; c.i = (c.i + 1) % c.b.length; s += y; } s *= 0.3; for (const a of A) { const y = a.b[a.i], z = s + y * 0.5; a.b[a.i] = z; s = y - z * 0.5; a.i = (a.i + 1) % a.b.length; } if (p) o[ch][i] += s; } }
    let e = 0; for (const c of o) for (const x of c) e += x * x; const g = 0.17 / Math.sqrt(e / (2 * this.N)); let pk = 0; for (const c of o) for (let i = 0; i < c.length; i++) { const x = c[i] * g, a = Math.abs(x); c[i] = a < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); pk = Math.max(pk, Math.abs(c[i])); } return { L: o[0], R: o[1], dinh: pk };
  }
}
const tranh = (f: number, d: number, l: K.Lay) => K.day(f, Math.max(d, 0.5), { sang: 0.86, ngan: 1.7, cho: 0.09, lay: l }), kim = (f: number, d: number, l: K.Lay) => K.day(f, d, { sang: 0.5, ngan: 0.8, cho: 0.2, lay: l, than: 0.8 }), tinh = (f: number, d: number, l: K.Lay) => K.day(f, d, { sang: 0.3, ngan: 0.95, cho: 0.24, lay: l, than: 1.3 });
const TRONG = () => K.trong(72, 8, 0.25), NHO = () => K.trong(190, 14, 0.5);
/** Câu dài đúng 4 ô nhịp */
const bon = (b: Ban, bar: number, ...C: string[]) => C.flatMap((c, i) => { const n = b.cau(c, bar + i * 4), w = c.split(/[\s|]+/).filter(Boolean); let k = 1, s = 0; for (const x of w) { k = +(x.split(':')[1] ?? k); s += k; } if (s !== b.oNhip * 4) throw new Error(`${b.s.id}: câu ${i} dài ${s / b.oNhip} ô`); return n; });
/** Bass: R là nốt gốc từng ô nhịp, mẫu là [ô, dài, cộng] */
const bass = (b: Ban, goc: number, R: number[], mau: number[][], from = 0, v = 0.52, f?: (h: number, d: number) => Float32Array) => { for (let i = from; i < 32; i++) b.choi('b', f ?? K.tram, mau.map(([at, n, u = 0]) => ({ at: i * b.oNhip + at, n, m: goc + R[i % R.length] + u, lay: '' as K.Lay })), v, 0, 0.03); };
/** Hợp âm rải: mỗi ô nhịp một hợp âm, thứ tự ngón lặp lại */
const rai = (b: Ban, k: string, f: (h: number, d: number, l: K.Lay) => Float32Array, H: number[][], ngon: string, from: number, to: number, v: number, pan: number, n = 3) => { for (let i = from; i < to; i++) { const h = H[i % H.length]; [...ngon.replace(/\s/g, '')].forEach((c, s) => { if (c !== '-') b.choi(k, f, [{ at: i * b.oNhip + s, n, m: h[+c % h.length] + 12 * Math.floor(+c / h.length), lay: '' }], v, pan, 0.2); }); } };
const ghita = (f: number, d: number, l: K.Lay) => K.day(f, Math.max(d, 0.45), { sang: 0.62, ngan: 1.5, cho: 0.18, lay: l, than: 1 }), phim = (f: number, d: number, l: K.Lay) => K.day(f, Math.max(d, 0.35), { sang: 0.7, ngan: 1.9, cho: 0.14, lay: l, than: 0.7 }), mai = (f: number, d: number, l: K.Lay) => K.day(f, d, { sang: 0.95, ngan: 1.2, cho: 0.07, lay: l });
/** Hai lượt A A' B A', trả về nốt của lượt đầu và lượt sau */
const hai = (b: Ban, A: string, A2: string, B: string) => [bon(b, 0, A, A2, B, A2), bon(b, 16, A, A2, B, A2)] as const;
const DEU = [[0, 6], [8, 4, 7], [12, 4]], CHAY = [[0, 3], [4, 2], [6, 2, 12], [8, 3], [12, 2, 7], [14, 2]], BA = [[0, 5], [5, 1], [6, 3, 7], [9, 3]];
const LON = () => K.trong(62, 6, 0.2), DE = () => K.trong(120, 11, 0.4);
export const BAI: (Bai & { bars: number; per: number })[] = [
  { id: 'mientay', ten: 'Miền Tây', bpm: 132, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 2, 5, 7, 9], ve(b) {
    const A = "5:2 4 5 1':2 5:4 4:4 | 3:2 4 5 4 3:4 2~:4 | 1:2 2 3 4 3:2 2 1 2 | 4:6 3:2 4/:8", A2 = "5:2 4 5 1':2 2':4 1':4 | 5:2 4 3 4 5:4 4~:4 | 3:2 4 3 2 1:2 2 3 2 | 1:6 5,:2 1:8", B = "1'/:6 2':2 1' 5 4:4 | 5:2 1' 5 4 3:4 4~:4 | 2:2 3 4 5 4:2 3 2 3 | 4:4 2 3/:8";
    [0, 16].forEach((o) => { const L = b.cau(A, o).concat(b.cau(A2, o + 4), b.cau(B, o + 8), b.cau(A2, o + 12)); if (o) { b.choi('s', K.sao, L, 0.5, 0.15, 0.4, 12); b.choi('t', tranh, L, 0.34, -0.3, 0.3); } else { b.choi('t', tranh, L, 1.0, -0.15, 0.3); b.choi('k', kim, L, 0.44, 0.35, 0.15, -12); } });
    // đàn tranh vuốt cuối câu
    for (const x of [7, 15, 23, 31]) for (let i = 0; i < 8; i++) b.dat(b.lay('g' + i, () => tranh(b.hz(86 - [0, 3, 5, 7, 10, 12, 15, 17][i]), 0.5, '')), x * 16 + 8 + i, 0.2 + i * 0.01, 0.5 - i * 0.1, 0.4);
    const R = [0, 5, 7, 0, 0, 5, 7, 0, 5, 0, 7, 5, 0, 5, 7, 0]; for (let i = 0; i < 32; i++) { const r = 38 + R[i % 16]; b.choi('b', K.tram, [{ at: i * 16, n: 6, m: r, lay: '' }, { at: i * 16 + 6, n: 2, m: r + 12, lay: '' }, { at: i * 16 + 8, n: 4, m: r + (i % 2 ? 0 : 7) - (R[i % 16] > 4 && !(i % 2) ? 12 : 0), lay: '' }, { at: i * 16 + 12, n: 4, m: r, lay: '' }], 0.55, 0, 0.03); }
    b.go('T', TRONG, 'X-----x-X---x---', 0, 32, 0.6); b.go('n', NHO, '----x--.----x-.x', 4, 32, 0.34, 0.25); b.go('sl', () => K.phach(1450), '----X-------X---', 0, 32, 0.5, -0.35, 0.25); b.go('ph', () => K.phach(2600), 'x-.-x-.-x-.-x-..', 8, 32, 0.16, 0.45); } },
  { id: 'gialai', ten: 'Gia Lai', bpm: 126, o: 16, per: 4, bars: 32, goc: 60, thang: [0, 4, 5, 7, 11], ve(b) {
    const A = "1':2 5 4 5 1' 4 3 4 | 5:2 4 3 4 2:4 1 | 4:1 4 3:2 2 3 4 5 1':4 | 5:2 4 3 2 3:4 4", B = "1':1 1' 1' 1' 5:2 4 1':1 1' 1' 1' 5:2 4 | 3:2 4 5 4 3 2 1:4 | 2:2 3 4 2 3 4 5 1' | 2':2 1' 5 4 1':8", C = "1:2 3 4 3 5 4 3 2 | 1:2 3 4 5 4:4 3 | 1':2 5 4 5 4 3 2 3 | 1:4 4 1:8";
    const t = (f: number) => K.trung(f); [0, 16].forEach((o) => { const L = b.cau(A, o).concat(b.cau(C, o + 4), b.cau(B, o + 8), b.cau(C, o + 12)); b.choi('t', t, L, 0.95, -0.2, 0.25, 12); if (o) b.choi('s', K.sao, L.filter((x) => x.n > 1), 0.26, 0.3, 0.45, 12); });
    // tre đệm đan nhau
    const D = [1, 4, 3, 4, 5, 4, 3, 2]; for (let i = 0; i < 32 * 8; i++) if (i >= 32) b.dat(b.lay('d' + D[i % 8], () => K.trung(b.hz(60 + b.s.thang[D[i % 8] - 1]))), i * 2 + 1, 0.24, 0.5, 0.2);
    // dàn chiêng: mỗi người giữ một chiếc, một cao độ
    const G: [number, string, number][] = [[36, 'X-------x-------', 0], [43, '------x-----x---', -0.5], [48, '--x-------x-----', 0.45], [52, '----x---------x-', -0.3], [55, '-------------x--', 0.6]]; for (const [m, p, pan] of G) b.go('c' + m, () => K.chieng(b.hz(m), m < 40 ? 2.6 : 1.6), p, 0, 32, m < 40 ? 0.62 : 0.36, pan, 0.3);
    b.go('T', () => K.trong(64, 6, 0.2), 'X--x--x-X--x----', 0, 32, 0.66); b.go('n', () => K.trong(130, 11, 0.4), '--x--x----x--xx-', 8, 32, 0.4, 0.25); b.go('x', K.xoc, '--x---x---x---x-', 16, 32, 0.2, -0.4); } },
  { id: 'ninhthuan', ten: 'Ninh Thuận', bpm: 118, o: 12, per: 3, bars: 40, goc: 64, thang: [0, 3.25, 5, 7, 10.2], ve(b) {
    const A = "1:3 2/:2 3:1 4:4 3:1 2 | 3~:6 2:2 1:1 5,:3 | 1:2 2:1 3:2 2:1 1:3 5,:3 | 1~:9 -:3", A2 = "4:3 5/:2 4:1 3:4 4:1 5 | 4~:6 3:2 2:1 3:3 | 4:2 3:1 2:2 1:1 5,:3 2:3 | 1~:9 -:3", B = "1'\\:5 5:1 4:3 5 | 4:2 5:1 4:2 3:1 4~:6 | 3:2 4:1 3:2 2:1 1:2 2:1 3:3 | 2~:6 5,:3 1";
    [4, 22].forEach((o) => { const L = b.cau(A, o).concat(b.cau(A2, o + 4), b.cau(B, o + 8), b.cau(A2, o + 12)); b.choi('k', K.ken, L, 0.64, 0, 0.3, 0); if (o > 9) b.choi('s', K.sao, L, 0.2, 0.35, 0.4, 12); else b.choi('d', (f, d, l) => K.day(f, d, { sang: 0.45, ngan: 0.7, lay: l, than: 1 }), L, 0.34, -0.4, 0.2, -12); });
    // hai trống ginang đối đáp, paranưng giữ mạch
    b.go('g1', () => K.trong(98, 9, 0.35), 'X--x--X-x---', 0, 40, 0.72, -0.4); b.go('g2', () => K.trong(147, 12, 0.5), '--x-X---xX-x', 0, 40, 0.5, 0.4); b.go('p', () => K.trong(74, 6, 0.2), 'X-----X-----', 0, 40, 0.66); b.go('v', () => K.phach(1050), '--.x-.--.x-x', 2, 40, 0.34, 0.5); b.go('v2', () => K.phach(1500), 'X--X--X--X-X', 20, 40, 0.16, -0.5); b.go('x', K.xoc, 'x-.x-.x-.x-.', 12, 40, 0.18, 0.3);
    const R = [0, 0, 5, 0]; for (let i = 0; i < 40; i++) { const r = 40 + R[i % 4]; b.choi('b', K.tram, [{ at: i * 12, n: 5, m: r, lay: '' }, { at: i * 12 + 5, n: 1, m: r, lay: '' }, { at: i * 12 + 6, n: 3, m: r + 7, lay: '' }, { at: i * 12 + 9, n: 3, m: r, lay: '' }], 0.5, 0, 0.03); } } },
  { id: 'caobang', ten: 'Cao Bằng', bpm: 124, o: 16, per: 4, bars: 32, goc: 57, thang: [0, 2, 4, 7, 9], ve(b) {
    const A = "4:2 5 4 3 4:4 1':2 5 | 4:2 3 2 3 1:4 -:4 | 2:2 3 4 3 2:2 1 5, 1 | 2:6 3:2 2:8", A2 = "4:2 5 1' 5 4:4 3:2 4 | 5:2 4 3 2 3:4 -:4 | 2:2 3 2 1 5,:2 4, 5, 1 | 1:6 5,:2 1:8", B = "1':4 5:2 1' 2':4 1' | 5:2 4 5 1' 4:8 | 3:2 4 5 4 3 2 1 2 | 3:4 2 4:8";
    [0, 16].forEach((o) => { const L = b.cau(A, o).concat(b.cau(A2, o + 4), b.cau(B, o + 8), b.cau(A2, o + 12)); b.choi('t', tinh, L, o ? 0.5 : 0.8, -0.1, 0.2); if (o) b.choi('s', K.sao, L, 0.46, 0.2, 0.45, 12); });
    // dây buông đệm gốc và quãng năm như tay gảy đàn tính
    for (let i = 0; i < 32; i++) for (const [s, m] of [[0, 45], [3, 52], [4, 57], [6, 52], [8, 45], [11, 52], [12, 57], [14, 52]] as const) b.dat(b.lay('r' + m, () => tinh(b.hz(m), 0.32, '')), i * 16 + s, m === 45 ? 0.5 : 0.32, 0.3, 0.12);
    b.go('x', K.xoc, 'X-.-X-.xX-.-X-xx', 0, 32, 0.42, 0.35, 0.2); b.go('T', TRONG, 'X-------X--x----', 4, 32, 0.6); b.go('n', NHO, '----x-------x-.-', 8, 32, 0.3, -0.3); b.go('c', () => K.chieng(b.hz(69), 1.2), 'X' + '-'.repeat(63), 0, 32, 0.22, -0.5, 0.4);
    const R = [0, 0, 7, 0, 0, 5, 7, 0]; for (let i = 8; i < 32; i++) b.choi('b', K.tram, [{ at: i * 16, n: 6, m: 33 + R[i % 8], lay: '' }, { at: i * 16 + 8, n: 6, m: 33 + R[i % 8], lay: '' }], 0.5, 0, 0.03); } },
  { id: 'hanoi', ten: 'Hà Nội', bpm: 120, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 2, 5, 7, 10], ve(b) {
    const A = "4/:4 5:2 4 3:2 4 2:4 | 3~:8 -:2 2 3 4 | 5:4 4:2 3 2:2 3 1:4 | 2~:12 -:4", A2 = "4/:4 5:2 1' 5:2 4 3:4 | 4~:8 -:2 3 4 5 | 4:4 3:2 2 1:2 2 5,:4 | 1~:12 -:4", B = "1'/:6 2':2 1':2 5 4:4 | 5\\:4 4:2 3 4~:8 | 2:2 3 4 5 4:4 3:2 2 | 3/:8 2:4 5,";
    [0, 16].forEach((o) => { const L = b.cau(A, o).concat(b.cau(A2, o + 4), b.cau(B, o + 8), b.cau(A2, o + 12)); b.choi('u', K.bau, L, 0.62, 0, 0.35); if (o) b.choi('s', K.sao, L, 0.22, 0.35, 0.4, 12); });
    // nguyệt đệm chạy nốt
    const D = ["1:2 3 4 3 5 4 3 4", "2:2 4 5 4 1' 5 4 3"]; for (let i = 4; i < 32; i++) b.choi('n', kim, b.cau(D[i % 4 === 3 ? 1 : 0], i), 0.27, -0.45, 0.15);
    // phách xẩm và trống chèo
    b.go('p1', () => K.phach(1750), 'X--xX-x-X--xX-xx', 0, 32, 0.32, 0.4, 0.2); b.go('p2', () => K.phach(2350), '--x---x---x---x-', 8, 32, 0.22, -0.4, 0.2); b.go('T', TRONG, 'X-----X---x-----', 2, 32, 0.6); b.go('tc', () => K.trong(240, 13, 0.45), '----X--x--x-X-x-', 4, 32, 0.32, 0.2);
    const R = [0, 5, 5, 7, 0, 7, 5, 0]; for (let i = 0; i < 32; i++) { const r = 38 + R[i % 8]; b.choi('b', K.tram, [{ at: i * 16, n: 6, m: r, lay: '' }, { at: i * 16 + 6, n: 4, m: r, lay: '' }, { at: i * 16 + 10, n: 6, m: r + (r > 43 ? -5 : 7), lay: '' }], 0.52, 0, 0.03); } } },
  { id: 'halong', ten: 'Hạ Long', bpm: 112, o: 12, per: 3, bars: 32, goc: 62, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "3:3 4:2 5:1 4:3 3 | 2:3 3:2 2:1 1:6 | 1:3 2:2 3:1 4:3 3 | 2:12", "3:3 4:2 5:1 1':3 5 | 4:3 5:2 4:1 3:6 | 2:3 3:2 2:1 1:3 5, | 1:12", "1':3 2':2 1':1 5:3 4 | 5:3 1':2 5:1 4:6 | 3:3 4:2 3:1 2:3 3 | 2~:9 5,:3");
    b.choi('s', K.sao, X, 0.62, 0.1, 0.45, 12); b.choi('u', K.bau, Y, 0.62, 0, 0.35); b.choi('s', K.sao, Y, 0.24, 0.35, 0.45, 12);
    rai(b, 'n', kim, [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], '012321012321', 0, 32, 0.24, -0.4); bass(b, 38, [0, 9, 5, 7, 0, 9, 7, 0], BA.map(([a, n]) => [a, n]));
    b.go('ch', () => K.put(90), 'X-----x-----', 0, 32, 0.5, -0.2, 0.3); b.go('T', TRONG, 'X--------x--', 4, 32, 0.5); b.go('ph', () => K.phach(1700), '---x-----x-.', 0, 32, 0.24, 0.4); b.go('x', K.chap.bind(null, 9), '--.--.--.--x', 16, 32, 0.12, 0.3, 0.3); } },
  { id: 'langson', ten: 'Lạng Sơn', bpm: 120, o: 16, per: 4, bars: 32, goc: 59, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "5:4 1':2 5 4:4 3 | 4:2 5 4 3 4~:8 | 5:4 1':2 5 4:4 2 | 3:2 4 3 2 1~:8", "3:4 4:2 3 2:4 1 | 2:2 3 4 5 4~:8 | 3:4 2:2 3 2:4 5, | 1~:12 -:4", "1':2 1' 2' 1' 5:4 4 | 5:2 4 5 1' 5~:8 | 4:2 4 5 4 3:4 2 | 3:2 2 1 2 3~:8");
    // hai người hát đối: sáo bên trái hỏi, sáo bên phải đáp
    for (const x of [...X, ...Y]) { const dap = Math.floor(x.at / 32) % 2; b.choi(dap ? 's2' : 's', K.sao, [x], 0.56, dap ? 0.6 : -0.6, 0.45, 12); } b.choi('t', tinh, Y, 0.5, 0, 0.2);
    rai(b, 'r', tinh, [[47, 54, 59], [47, 54, 59], [52, 56, 59], [54, 58, 61]], '0--12-1-0--12-1-', 0, 32, 0.34, 0.2, 2); bass(b, 35, [0, 0, 5, 7, 0, 5, 7, 0], [[0, 6], [8, 6]], 4);
    b.go('x', K.xoc, 'X--xX--xX--xX-xx', 0, 32, 0.36, -0.3, 0.2); b.go('T', TRONG, 'X---------x-x---', 4, 32, 0.55); b.go('n', NHO, '------x-------x-', 8, 32, 0.3, 0.3); } },
  { id: 'yenbai', ten: 'Yên Bái', bpm: 116, o: 16, per: 4, bars: 32, goc: 57, thang: [0, 3, 5, 7, 10], ve(b) {
    const [X, Y] = hai(b, "1:3 3:1 4:2 3 4:4 5 | 4:3 5:1 4:2 3 1:8 | 3:3 4:1 5:2 4 3 4 3 1 | 1:4 5,:4 1:8", "1':3 5:1 4:2 5 1':4 5 | 4:3 5:1 4:2 3 4:8 | 3:3 4:1 3:2 1 3 1 5, 1 | 1:12 -:4", "5/:4 1':4 5:2 4 3 4 | 5~:12 -:4 | 4/:4 5:4 4:2 3 1 3 | 1~:12 -:4");
    b.choi('k', K.khen, X, 0.6, 0, 0.3); b.choi('k', K.khen, Y, 0.34, -0.3, 0.3); b.choi('s', K.sao, Y, 0.6, 0.25, 0.5, 12);
    // ống khèn trầm giữ hơi, nhún theo bước nhảy
    b.choi('kt', K.khen, Array.from({ length: 64 }, (_, i) => ({ at: i * 8, n: i % 2 ? 6 : 7, m: 45, lay: '' as K.Lay })), 0.26, 0.3, 0.2);
    bass(b, 33, [0, 0, 3, 0, 0, 5, 3, 0], DEU, 4); b.go('T', LON, 'X--x----X--x--x-', 0, 32, 0.66); b.go('n', DE, '----x--x----x---', 8, 32, 0.42, 0.3); b.go('x', K.xoc, '--x---x---x---x-', 4, 32, 0.24, -0.4); } },
  { id: 'taybac', ten: 'Đèo Tây Bắc', bpm: 126, o: 16, per: 4, bars: 32, goc: 60, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "1:2 1 3 4 5:4 4 | 5:2 4 3 2 3:8 | 3:2 3 4 5 4:4 3 | 2:2 3 2 1 2:8", "1:2 1 3 4 5:4 1' | 5:2 4 3 4 5:8 | 4:2 4 3 2 3:4 2 | 1:2 2 5, 5, 1:8", "1':4 5:2 4 5:4 3 | 4:4 3:2 2 3:8 | 1':4 5:2 4 3:4 2 | 3:2 2 1 5, 1:8");
    b.choi('t', tinh, X, 0.7, -0.1, 0.2); b.choi('k', K.khen, X, 0.2, 0.35, 0.3); b.choi('k', K.khen, Y, 0.42, 0.15, 0.3); b.choi('t', tinh, Y, 0.4, -0.35, 0.2); b.choi('s', K.sao, Y.filter((x) => x.at >= 24 * 16), 0.34, 0.4, 0.4, 12);
    // tùng tùng cheng của vòng xòe
    b.go('T', LON, 'X---X---x-x-X---', 0, 32, 0.72); b.go('c', () => K.chieng(b.hz(60), 1.4), '--X---X-------X-', 0, 32, 0.36, 0.4, 0.3); b.go('c2', () => K.chieng(b.hz(67), 1.1), '----------------------------X---', 0, 32, 0.32, -0.4, 0.3); b.go('ch', K.chap.bind(null, 10), '--x---x---x---x-', 8, 32, 0.16, -0.3); bass(b, 36, [0, 0, 5, 7, 0, 0, 7, 0], DEU, 4); } },
  { id: 'thanhhoa', ten: 'Thanh Hóa', bpm: 114, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 2, 5, 7, 9], ve(b) {
    const [X, Y] = hai(b, "1':4 5:2 1' 2':4 1' | 5:4 4:2 5 1':8 | 5:4 4:2 3 4:4 5 | 4~:12 -:4", "1':4 5:2 1' 5:4 4 | 5:4 4:2 3 4:8 | 3:4 2:2 3 4:4 2 | 1~:12 -:4", "5:4 5:2 5 1':4 5 | 4:4 5 4:8 | 3:4 3:2 3 5:4 4 | 2:4 3 2:8");
    b.choi('h', K.nhi, X, 0.56, 0, 0.35); b.choi('h', K.nhi, Y, 0.5, -0.15, 0.35); b.choi('s', K.sao, Y, 0.34, 0.35, 0.4, 12); rai(b, 'n', kim, [[50, 55, 62], [50, 55, 62], [50, 57, 62], [50, 55, 62]], '0-1-2-1-0-1-2-12', 4, 32, 0.24, 0.45, 2);
    // cả thuyền đáp "dô khoan" ở cuối câu
    for (let i = 1; i < 32; i += 2) b.choi('dô', K.khen, [{ at: i * 16 + 10, n: 2, m: 50, lay: '/' }, { at: i * 16 + 12, n: 4, m: 55, lay: '' }], 0.36, 0.2, 0.4);
    b.go('T', LON, 'X-------X-----x-', 0, 32, 0.8); b.go('n', DE, '----X-x-----X-x-', 2, 32, 0.46, 0.2); b.go('ph', () => K.phach(1200), '----X-------X---', 0, 32, 0.4, -0.4, 0.3); bass(b, 38, [0, 5, 7, 0, 0, 5, 7, 0], DEU); } },
  { id: 'hoian', ten: 'Phố Cổ Hội An', bpm: 118, o: 16, per: 4, bars: 32, goc: 57, thang: [0, 3, 5, 7, 10], ve(b) {
    const [X, Y] = hai(b, "5,:4 1:2 3 4:4 3 | 4:2 5 4 3 1~:8 | 3:4 4:2 5 4:4 3 | 1:2 3 1 5, 5,:8", "5,:4 1:2 3 4:4 5 | 1':2 5 4 5 4~:8 | 3:4 4:2 3 1:4 5, | 1~:12 -:4", "1'/:6 5:2 4 5 1':4 | 5:4 4:2 3 4~:8 | 5:6 4:2 3 4 3:4 | 1:4 3 1:8");
    b.choi('h', K.nhi, X, 0.56, -0.1, 0.35, 12); b.choi('t', tranh, X, 0.28, 0.4, 0.3, 12); b.choi('t', tranh, Y, 0.8, 0.2, 0.3, 12); b.choi('h', K.nhi, Y, 0.3, -0.3, 0.35);
    // cặp sanh gõ rộn, trống chầu điểm câu
    b.go('s1', () => K.phach(2100), 'X-xxX-x-X-xxX-xx', 0, 32, 0.28, 0.4, 0.2); b.go('s2', () => K.phach(1500), '----X-------X---', 0, 32, 0.36, -0.4, 0.2); b.go('T', TRONG, 'X--x--X---x-----', 0, 32, 0.62); b.go('n', NHO, '-------x----x-xx', 8, 32, 0.32, 0.2); bass(b, 33, [0, 5, 3, 7, 0, 5, 7, 0], DEU); } },
  { id: 'phuyen', ten: 'Phú Yên', bpm: 128, o: 16, per: 4, bars: 32, goc: 59, thang: [0, 2, 5, 7, 9], ve(b) {
    const [X, Y] = hai(b, "4:2 5 4 2 4:4 5 | 1':2 5 4 5 4:8 | 2:2 4 5 4 2:4 1 | 2:2 1 5, 1 2:8", "4:2 5 4 2 4:4 5 | 1':2 2' 1' 5 1':8 | 5:2 4 2 4 2:4 5, | 1:4 2 1:8", "1':1 1' 5:2 1' 2' 1':4 5 | 4:1 4 2:2 4 5 4:8 | 5:1 5 4:2 5 4 2:4 1 | 2:2 4 2 1 5,:8");
    b.choi('d', (f) => K.da(f), X, 0.8, 0, 0.35, 12); b.choi('h', K.nhi, Y, 0.46, -0.2, 0.3, 12); b.choi('d', (f) => K.da(f), Y, 0.44, 0.35, 0.35, 12); rai(b, 'n', kim, [[47, 54, 59], [52, 59, 64], [49, 54, 61], [47, 54, 59]], '0-12-1-20-12-1-2', 4, 32, 0.24, -0.4, 2);
    b.go('s1', () => K.phach(1900), 'x-xXx-xXx-xXx-X-', 0, 32, 0.26, 0.45, 0.2); b.go('T', TRONG, 'X-----X-X---x---', 0, 32, 0.62); b.go('n', NHO, '---x-------x--x-', 4, 32, 0.34, -0.2); bass(b, 35, [0, 5, 2, 0, 0, 5, 7, 0], CHAY); } },
  { id: 'binhthuan', ten: 'Bình Thuận', bpm: 124, o: 12, per: 3, bars: 32, goc: 62, thang: [0, 3, 5, 7, 9.8], ve(b) {
    const [X, Y] = hai(b, "5:3 4:2 5:1 1':6 | 5:3 4:2 3:1 4:6 | 3:3 4:2 5:1 4:3 3 | 1:12", "5:3 4:2 5:1 1':3 2' | 1':3 5:2 4:1 5:6 | 4:3 3:2 1:1 3:3 5, | 1:12", "1':2 1':1 1':2 5:1 4:3 5 | 4:2 4:1 4:2 3:1 1:6 | 3:2 3:1 4:2 5:1 4:3 3 | 4:12");
    b.choi('s', K.sao, X, 0.6, 0.1, 0.45, 12); b.choi('g', ghita, X, 0.3, -0.35, 0.2); b.choi('k', K.ken, Y, 0.42, 0, 0.3); b.choi('s', K.sao, Y.filter((x) => x.n >= 3), 0.26, 0.4, 0.45, 12);
    rai(b, 'r', ghita, [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [50, 57, 62, 65]], '0-12-10-12-3', 0, 32, 0.24, 0.4); b.go('p', () => K.trong(84, 7, 0.25), 'X--X--x-xX--', 0, 32, 0.7); b.go('g1', () => K.trong(150, 13, 0.5), '--x-x---x-xx', 4, 32, 0.4, 0.4); b.go('v', () => K.phach(1250), '---X-----X--', 0, 32, 0.32, -0.4); bass(b, 38, [0, -4, 5, 0, 0, -4, 7, 0], BA.map(([a, n]) => [a, n])); } },
  { id: 'kontum', ten: 'Kon Tum', bpm: 116, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 4, 5, 7, 11], ve(b) {
    const [X, Y] = hai(b, "1:4 3:2 4 5:4 4 | 3:2 4 3 2 1:8 | 1:4 3:2 4 1':4 5 | 4:2 3 4 5 4:8", "1':4 5:2 4 3:4 4 | 5:2 4 3 2 3:8 | 2:4 3:2 4 3:4 2 | 1:12 -:4", "1':2 5 1' 5 4:4 3 | 4:2 5 4 5 1':8 | 5:2 4 5 4 3:4 2 | 3:2 4 3 2 1:8");
    b.choi('c', (f) => K.chieng(f, 1.3), X, 0.62, 0, 0.35); b.choi('p', (f) => K.put(f), X, 0.4, 0.3, 0.3); b.choi('t', (f) => K.trung(f), Y, 0.9, -0.15, 0.25, 12); b.choi('c', (f) => K.chieng(f, 1.3), Y.filter((x) => x.n >= 4), 0.34, 0.3, 0.35);
    rai(b, 'pd', (f) => K.put(f), [[50, 57, 62], [50, 55, 62]], '0--1--2-0--1-2--', 0, 32, 0.44, -0.4); b.go('cc', () => K.chieng(b.hz(38), 2.4), 'X-------', 0, 32, 0.5, 0, 0.3); b.go('T', LON, 'X--x--X---x-x---', 2, 32, 0.66); b.go('x', K.xoc, 'x---x---x---x-x-', 8, 32, 0.24, 0.4); } },
  { id: 'daknong', ten: 'Đắk Nông', bpm: 122, o: 16, per: 4, bars: 32, goc: 64, thang: [0, 2, 5, 7, 10], ve(b) {
    const [X, Y] = hai(b, "1:2 4 3 4 5 4 3 4 | 2:2 4 3 4 2:8 | 1:2 3 2 3 4 3 2 3 | 1:4 5, 1:8", "5:2 4 5 1' 5 4 3 4 | 3:2 4 5 4 3:8 | 2:2 3 4 3 2 1 2 3 | 1:4 2 1:8", "1':4 5:2 4 1':4 5 | 4:2 4 3 4 5:8 | 4:4 3:2 2 4:4 3 | 2:2 2 1 2 3:8");
    b.choi('d', (f) => K.da(f), [...X, ...Y], 0.8, -0.1, 0.4); b.choi('s', K.sao, Y, 0.4, 0.3, 0.45); rai(b, 'd2', (f) => K.da(f), [[52, 59, 64], [50, 57, 62], [57, 62, 64], [52, 59, 64]], '--1---2---1---2-', 8, 32, 0.24, 0.5);
    for (const [m, p, a] of [[40, 'X-------x-----x-', 0], [47, '----x-----x-----', -0.5], [52, '------x-----x---', 0.5]] as const) b.go('c' + m, () => K.chieng(b.hz(m), m < 45 ? 2.2 : 1.4), p, 0, 32, 0.42, a, 0.3); b.go('T', LON, 'X-x---X-X-x---x-', 0, 32, 0.66); b.go('n', DE, '---x--x----x-x--', 8, 32, 0.4, -0.3); } },
  { id: 'dalat', ten: 'Đà Lạt', bpm: 108, o: 16, per: 4, bars: 32, goc: 60, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "3:6 4:2 5:4 4 | 3:4 2:2 1 2:8 | 1:6 2:2 3:4 5 | 4~:16", "3:6 4:2 5:4 1' | 5:4 4:2 3 4:8 | 5:4 4:2 3 2:4 3 | 1~:16", "1':6 5:2 1':4 2' | 1':4 5:2 4 5:8 | 4:6 3:2 4:4 5 | 2~:16");
    const C = [48, 55, 60, 64], A = [45, 52, 57, 60], F = [41, 48, 53, 57], G = [43, 50, 55, 59], H = [C, A, F, G, C, A, F, C, F, C, A, G, C, A, F, C];
    b.choi('s', K.sao, X, 0.62, 0, 0.55, 12); b.choi('g', ghita, Y, 0.62, 0.15, 0.35, 12); b.choi('s', K.sao, Y, 0.34, -0.3, 0.55, 12); rai(b, 'r', ghita, H, '0-1-2-3-2-1-2-1-', 0, 32, 0.4, -0.35, 4); rai(b, 'r', ghita, H, '--3---3---3---3-', 16, 32, 0.2, 0.45, 2);
    bass(b, 36, [0, -3, 5, 7, 0, -3, 5, 0, 5, 0, -3, 7, 0, -3, 5, 0], [[0, 7], [8, 4], [12, 4]], 0, 0.44); b.go('T', TRONG, 'X-------x-x-----', 4, 32, 0.46); b.go('v', () => K.phach(1600), '----x-------x---', 4, 32, 0.26, 0.3, 0.3); b.go('x', K.xoc, 'x-.-x-.-x-.-x-.-', 8, 32, 0.18, -0.3); b.go('c', () => K.chieng(b.hz(60), 2), 'X' + '-'.repeat(127), 0, 32, 0.22, 0.4, 0.5); } },
  { id: 'cantho', ten: 'Cần Thơ', bpm: 112, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 3.8, 5, 7, 9], ve(b) {
    const [X, Y] = hai(b, "1:4 3/ 4:2 3 1:4 | 5,:2 1 3 1 3~:8 | 4:4 5/:2 4 3:4 1 | 5,/:12 -:4", "1:4 3/ 4:2 5 1':4 | 5:2 4 5 4 3~:8 | 4:4 3:2 1 5,:4 4, | 1~:12 -:4", "1'\\:6 5:2 4 5 1':4 | 5\\:4 4:2 3 4~:8 | 3:2 4 5 4 3:4 1 | 3\\:8 1:4 5,");
    b.choi('g', phim, [...X, ...Y], 0.85, 0, 0.3); b.choi('h', K.nhi, Y, 0.28, 0.35, 0.35); b.choi('u', K.bau, X.filter((x) => x.n >= 6), 0.3, -0.35, 0.4, 12); rai(b, 'k', kim, [[50, 57, 62], [55, 59, 62], [55, 62, 67], [50, 57, 62]], '0---1-2---1-2-1-', 4, 32, 0.22, 0.45, 2);
    b.go('sl', () => K.phach(1350), '------------X---', 0, 32, 0.6, -0.3, 0.3); b.go('T', TRONG, 'X-------x--x----', 0, 32, 0.52); b.go('n', NHO, '----x-.-----x-.x', 4, 32, 0.28, 0.25); bass(b, 38, [0, 5, 5, 0, 0, 5, 7, 0], DEU); } },
  { id: 'tayninh', ten: 'Tây Ninh', bpm: 130, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "5:2 5 4 5 1':4 5 | 4:2 3 4 5 4:8 | 3:2 3 4 3 2:4 1 | 2:2 3 2 1 2:8", "5:2 5 4 5 1':4 2' | 1':2 5 4 5 1':8 | 5:2 4 3 4 3:4 2 | 1:2 2 1 5, 1:8", "3:4 4:2 5 4:4 3 | 2:2 3 2 1 5,:8 | 1:4 2:2 3 2:4 3 | 4:2 5 4 3 4:8");
    b.choi('k', K.ken, X, 0.4, 0, 0.3); b.choi('t', tranh, X, 0.34, 0.4, 0.3); b.choi('h', K.nhi, Y, 0.46, -0.15, 0.3, 12); b.choi('t', tranh, Y, 0.5, 0.35, 0.3);
    // trống Chhay-dăm: tay vỗ đổi mặt liên tục
    b.go('cd', () => K.trong(112, 9, 0.45), 'X--x-xX-x-X-xx-x', 0, 32, 0.62, -0.3); b.go('cd2', () => K.trong(168, 13, 0.6), '-xx-x--x-x-x--x-', 2, 32, 0.4, 0.35); b.go('ch', K.chap.bind(null, 9), '----x-------x---', 0, 32, 0.24, 0.2, 0.25); b.go('T', LON, 'X-------X-------', 0, 32, 0.6); bass(b, 38, [0, 7, 0, 7, 0, 7, 7, 0], DEU, 4); } },
  { id: 'dongnai', ten: 'Đồng Nai', bpm: 120, o: 16, per: 4, bars: 32, goc: 55, thang: [0, 3, 5, 7, 10], ve(b) {
    const [X, Y] = hai(b, "1:6 3:2 4:4 3 | 4:2 5 4 3 4:8 | 5:6 4:2 3:4 1 | 3:2 1 5, 1 1:8", "1:6 3:2 4:4 5 | 1':2 5 4 5 1':8 | 5:4 4:2 3 4:4 3 | 1:12 -:4", "1':2 5 4 5 1':4 3' | 1':2 5 4 3 4:8 | 3:2 4 5 4 3:4 1 | 5,:2 1 3 1 3:8");
    b.choi('s', K.sao, X, 0.56, 0.1, 0.5, 12); b.choi('d', (f) => K.da(f), Y, 0.8, 0, 0.4, 12); b.choi('s', K.sao, Y.filter((x) => x.n >= 4), 0.3, 0.35, 0.5, 12); rai(b, 'd2', (f) => K.da(f), [[55, 62, 67], [53, 60, 65], [58, 62, 67], [55, 62, 67]], '0--1--2-1--2--1-', 0, 32, 0.34, -0.4);
    b.go('T', LON, 'X-----x-X--x----', 0, 32, 0.7); b.go('n', DE, '--x-x-----x-x-xx', 4, 32, 0.42, 0.3); b.go('p', () => K.put(110), '----X-------X---', 8, 32, 0.4, -0.3, 0.3); b.go('c', () => K.chieng(b.hz(43), 2.2), 'X---------------', 0, 32, 0.4, 0.2, 0.3); bass(b, 31, [0, -2, 3, 0, 0, -2, 7, 0], DEU, 8, 0.4); } },
  { id: 'vungtau', ten: 'Vũng Tàu', bpm: 134, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "1:2 1 3 1 4:4 4 | 5:2 4 3 4 5:8 | 1':2 1' 5 4 5:4 4 | 3:2 4 3 2 3:8", "1:2 1 3 1 4:4 4 | 5:2 1' 5 4 5:8 | 4:2 4 3 2 3:4 2 | 1:4 1 1:8", "5:4 5 1' 5 | 4:2 5 4 3 4:8 | 3:4 3 5 4 | 2:2 3 2 1 2:8");
    b.choi('g', ghita, X, 0.8, 0, 0.25, 12); b.choi('h', K.nhi, Y, 0.44, -0.2, 0.3, 12); b.choi('g', ghita, Y, 0.44, 0.3, 0.25, 12); rai(b, 'r', ghita, [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], '--1--2--3--2-1--', 0, 32, 0.32, -0.4, 2);
    // "hò dô ta" kéo lưới
    for (let i = 3; i < 32; i += 4) b.choi('dô', K.khen, [{ at: i * 16 + 8, n: 2, m: 57, lay: '' }, { at: i * 16 + 12, n: 3, m: 62, lay: '' }], 0.34, 0.2, 0.4);
    b.go('T', LON, 'X---X-x-X---X---', 0, 32, 0.74); b.go('n', DE, '--x---xx--x---x-', 0, 32, 0.46, 0.25); b.go('ch', K.chap.bind(null, 7), '----x-------x---', 8, 32, 0.22, -0.3, 0.25); bass(b, 38, [0, -3, 5, 7, 0, -3, 7, 0], CHAY); } },
  { id: 'phuquoc', ten: 'Phú Quốc', bpm: 110, o: 16, per: 4, bars: 32, goc: 60, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "3:3 4 5:2 4:4 3 | 2:3 3 2:2 1:8 | 1:3 2 3:2 5:4 4 | 4~:12 -:4", "3:3 4 5:2 1':4 5 | 4:3 5 4:2 3:8 | 2:3 3 2:2 1:4 2 | 1~:12 -:4", "1':3 2' 1':2 5:4 4 | 5:3 1' 5:2 4:8 | 3:3 4 5:2 4:4 3 | 2~:12 -:4");
    const C = [48, 55, 60, 64], A = [45, 52, 57, 60], F = [41, 48, 53, 57], G = [43, 50, 55, 59], H = [C, A, F, G, C, C, G, C, F, C, A, G, C, C, G, C];
    b.choi('t', (f) => K.trung(f), X, 0.85, 0.1, 0.35, 12); b.choi('s', K.sao, Y, 0.56, 0, 0.45, 12); b.choi('t', (f) => K.trung(f), Y, 0.3, 0.4, 0.3, 12); for (const c of ['--1--1----1--1--', '--2--2----2--2--', '--3--3----3--3--']) rai(b, 'r', ghita, H, c, 0, 32, 0.24, -0.35, 2);
    bass(b, 36, [0, -3, 5, 7, 0, 0, 7, 0, 5, 0, -3, 7, 0, 0, 7, 0], [[0, 3], [6, 2], [8, 3], [12, 2, 7], [14, 2]]); b.go('T', TRONG, 'X-----x-X-------', 0, 32, 0.56); b.go('n', NHO, '----x--x----x-x-', 4, 32, 0.32, 0.3); b.go('x', K.xoc, 'x.x.x.x.x.x.x.xx', 0, 32, 0.2, -0.4); b.go('v', () => K.phach(2000), 'X--x--x---x-x---', 8, 32, 0.22, 0.45, 0.2); } },
  { id: 'saigon', ten: 'Sài Gòn', bpm: 138, o: 16, per: 4, bars: 32, goc: 62, thang: [0, 3, 5, 7, 10], ve(b) {
    const [X, Y] = hai(b, "1:2 1 3 4 - 5 4:4 | 5:2 4 3 4 - 3 1:4 | 1:2 1 3 4 - 5 1':4 | 5:2 4 5 4 3:4 4", "1:2 1 3 4 - 5 4:4 | 5:2 4 3 4 - 5 1':4 | 5:2 5 4 3 - 4 3:4 | 1:6 5,:2 1:8", "1':3 1' 5:2 1':4 3' | 1':3 5 4:2 5:8 | 4:3 4 3:2 4:4 5 | 4:3 3 1:2 3:8");
    b.choi('m', mai, X, 0.9, 0, 0.3, 12); b.choi('m', mai, Y, 0.7, 0.15, 0.3, 12); b.choi('s', K.sao, Y, 0.36, -0.3, 0.4, 12); const D = [50, 57, 62, 65], Bb = [46, 53, 58, 62], C = [48, 55, 60, 64]; rai(b, 'r', kim, [D, Bb, C, D], '0-2-3-2-1-2-3-21', 8, 32, 0.24, -0.45, 2);
    bass(b, 38, [0, -4, -2, 0], [[0, 2], [2, 1], [3, 2, 12], [6, 2], [8, 2], [10, 1], [11, 2, 12], [14, 2, 7]], 0, 0.42, K.bassdien); b.go('T', () => K.trong(52, 9, 0.35), 'X---X---X---X-.-', 0, 32, 0.8); b.go('vo', K.vo, '----X-------X---', 4, 32, 0.4, 0, 0.25); b.go('h', K.chap.bind(null, 34), 'x-X-x-X-x-X-x-Xx', 2, 32, 0.24, 0.3); b.go('n', () => K.trong(240, 15, 0.5), '---x--x----x--x-', 16, 32, 0.24, -0.3); } },
  { id: 'benthanh', ten: 'Chợ Bến Thành', bpm: 140, o: 16, per: 4, bars: 32, goc: 65, thang: [0, 2, 4, 7, 9], ve(b) {
    const [X, Y] = hai(b, "5:2 1' 5 4 5:4 3 | 4:2 5 4 3 4:8 | 5:2 1' 2' 1' 5:4 4 | 3:2 4 3 2 3:8", "5:2 1' 5 4 5:4 3 | 4:2 3 2 3 4:8 | 3:2 4 3 2 1:4 5, | 1:4 2 1:8", "1':1 1' 1':2 5 1' 2':4 1' | 5:1 5 5:2 4 5 1':8 | 4:1 4 4:2 3 4 5:4 4 | 3:2 2 1 2 3:8");
    b.choi('t', tranh, X, 0.9, -0.1, 0.25); b.choi('k', K.ken, Y, 0.34, 0.1, 0.3); b.choi('t', tranh, Y, 0.56, -0.35, 0.25); rai(b, 'n', kim, [[53, 60, 65], [53, 60, 65], [58, 62, 65], [55, 60, 64]], '0-1-2-1-0-1-2-1-', 4, 32, 0.22, 0.4, 2);
    // trống lân, chập chõa, mõ
    b.go('T', () => K.trong(82, 7, 0.4), 'X--xX-X-x-xxX-x-', 0, 32, 0.78); b.go('v', () => K.phach(900), '--x--x-x--x--x-x', 2, 32, 0.3, 0.45); b.go('ch', K.chap.bind(null, 8), 'x---x-x-----x-x-', 0, 32, 0.24, -0.3, 0.2); b.go('mo', () => K.phach(1150), 'X---X---X---X-X-', 8, 32, 0.3, 0.3, 0.15); bass(b, 41, [0, 0, 5, 7, 0, 0, 7, 0], CHAY, 2, 0.44); } },
  { id: 'arena', ten: 'Giành Lúa', bpm: 144, o: 16, per: 4, bars: 32, goc: 64, thang: [0, 2, 5, 7, 9], ve(b) {
    const [X, Y] = hai(b, "1:2 3 1 3 4:4 3 | 4:2 5 4 3 4:8 | 5:2 4 5 1' 5:4 4 | 3:2 4 3 2 3:8", "1:2 3 1 3 4:4 5 | 1':2 5 4 5 1':8 | 5:2 4 3 4 3:4 2 | 1:4 2 1:8", "1':2 1' 5 1' 2':4 1' | 5:2 4 5 1' 5:8 | 4:2 4 3 4 5:4 4 | 3:2 2 3 4 3:8");
    b.choi('t', (f) => K.trung(f), X, 0.9, -0.1, 0.25, 12); b.choi('s', K.sao, Y, 0.5, 0.15, 0.35, 12); b.choi('t', (f) => K.trung(f), Y, 0.6, -0.3, 0.25, 12); rai(b, 'n', tranh, [[52, 59, 64], [57, 61, 64], [57, 64, 69], [52, 59, 64]], '0-2-1-2-0-2-1-2-', 4, 32, 0.22, 0.4, 2);
    b.go('T', LON, 'X--xX---X--xX-x-', 0, 32, 0.74); b.go('n', DE, '--x---x---x-x-xx', 0, 32, 0.44, 0.3); b.go('ch', K.chap.bind(null, 10), '----x-------x---', 4, 32, 0.22, -0.3); b.go('ph', () => K.phach(1800), 'x-xxx-xxx-xxx-xx', 8, 32, 0.18, 0.45); bass(b, 40, [0, 5, 5, 0, 0, 5, 7, 0], CHAY); } },
];
