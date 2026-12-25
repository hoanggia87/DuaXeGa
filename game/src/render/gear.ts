import * as THREE from 'three';
import { BALL, Mesher } from './mesher.ts';
import type { CharId } from '../sim/characters.ts';

/** Các phần cử động được và trang phục của tay đua. Toạ độ theo thân hoặc đầu, gốc xoay đặt đúng khớp */
export type V3 = [number, number, number];
const HP = Math.PI / 2;
export const cone = new THREE.ConeGeometry(1, 1, 14);
/** Màu lông, màu bụng, màu khăn quàng */
export const BODY: Record<CharId, [string, string, string]> = { chuot: ['#a9b4cc', '#f4f6fb', '#ffc83a'], trau: ['#6d7890', '#b4bccb', '#f4f1e8'], ho: ['#ff9d3a', '#fff3e2', '#ffc83a'], meo: ['#b3a99d', '#fff8ee', '#e84a6a'], rong: ['#3fbf92', '#ffeec2', '#e8452f'], ran: ['#8ed14f', '#f7f3c4', '#f07ab0'], ngua: ['#c4733f', '#ffe2c2', '#ffd24a'], de: ['#e6d8c2', '#f0e6d6', '#e8574a'], khi: ['#a9693e', '#ffdcb8', '#f0b429'], ga: ['#e2603a', '#ffd98a', '#ffc83a'], cho: ['#f0b45c', '#fff6e6', '#d8432f'], heo: ['#ffb3c1', '#ffdfe6', '#ffd24a'] };
/** Dáng người: [thân ngang, cao, dày, đầu ngang, cao, dày]. Nhìn bóng đen cũng phân biệt được */
export const BUILD: Record<CharId, [number, number, number, number, number, number]> = { chuot: [0.88, 0.9, 0.9, 1, 1, 1], trau: [1.2, 1.04, 1.16, 1.05, 0.98, 1.03], ho: [1.12, 1.06, 1.08, 1.02, 1, 1.02], meo: [0.9, 1.02, 0.92, 1, 0.96, 0.98], rong: [1, 1.1, 1.02, 1, 1.02, 1.02], ran: [1, 1.06, 1, 1, 0.94, 1.02], ngua: [0.96, 1.18, 0.98, 0.95, 1.05, 1.05], de: [1.12, 1, 1.1, 1, 1, 1], khi: [0.92, 1, 0.94, 1, 0.98, 1], ga: [1.12, 0.98, 1.2, 0.96, 1.02, 0.98], cho: [1, 1, 1, 1, 1, 1], heo: [1.24, 0.96, 1.22, 1.05, 0.98, 1.03] };

// ---------- Tai ----------
type Put = (c: string, p: V3, s: V3 | number, r?: V3, g?: THREE.BufferGeometry) => void;
/** up = dựng đứng, hang = cụp xuống, side = chĩa ngang, top = một mảnh ở giữa (mào, bông hoa) */
export type EarKind = 'up' | 'hang' | 'side' | 'top';
interface Ear { at: V3; kind: EarKind; make: (b: Put, m: Mesher) => void }
export const EARS: Record<CharId, Ear> = {
  chuot: { at: [0.46, 0.8, -0.08], kind: 'up', make: (b) => { b('#a9b4cc', [0.58, 1.02, -0.08], [0.36, 0.36, 0.1], [0, -0.2, 0]); b('#ffb9c4', [0.585, 1.02, 0], [0.255, 0.255, 0.06], [0, -0.2, 0]); } },
  trau: { at: [0.58, 0.64, -0.05], kind: 'side', make: (b) => { b('#6d7890', [0.76, 0.62, -0.05], [0.24, 0.12, 0.08], [0, 0, -0.35]); b('#f0b3b8', [0.77, 0.61, 0.015], [0.155, 0.065, 0.05], [0, 0, -0.35]); } },
  ho: { at: [0.42, 0.82, -0.05], kind: 'up', make: (b) => { b('#ff9d3a', [0.47, 0.95, -0.05], [0.22, 0.22, 0.11]); b('#fff3e2', [0.47, 0.95, 0.05], [0.125, 0.125, 0.05]); b('#3a2430', [0.47, 0.98, -0.14], [0.14, 0.12, 0.05]); } },
  meo: { at: [0.36, 0.82, -0.04], kind: 'up', make: (b) => { b('#b3a99d', [0.43, 1.0, -0.04], [0.24, 0.46, 0.13], [0, 0, -0.32], cone); b('#ffb3bf', [0.425, 0.96, 0.045], [0.135, 0.29, 0.08], [0, 0, -0.32], cone); b('#8d8073', [0.5, 1.17, -0.045], [0.085, 0.13, 0.055], [0, 0, -0.32], cone); } },
  rong: { at: [0.56, 0.52, -0.1], kind: 'side', make: (b) => { for (const [i, c] of ['#ff6a3d', '#ff8a4a', '#ffb02e'].entries()) b(c, [0.72 + i * 0.015, 0.74 - i * 0.16, -0.1 - i * 0.04], [0.09, 0.27 - i * 0.045, 0.05], [0, 0, -0.75 - i * 0.42]); } },
  ran: { at: [0.4, 0.8, 0.12], kind: 'top', make: (b) => { for (let i = 0; i < 5; i++) b('#ffffff', [0.42 + Math.cos(i * 1.257) * 0.115, 0.94 + Math.sin(i * 1.257) * 0.115, 0.17], [0.085, 0.085, 0.04]); b('#ffc83a', [0.42, 0.94, 0.21], 0.065); b('#4f9a30', [0.34, 0.83, 0.12], [0.1, 0.05, 0.04], [0, 0, 0.6]); } },
  ngua: { at: [0.3, 0.86, -0.05], kind: 'up', make: (b) => { b('#c4733f', [0.35, 1.08, -0.05], [0.125, 0.28, 0.09], [0, 0, -0.18]); b('#ffc9b0', [0.35, 1.07, 0.03], [0.07, 0.18, 0.04], [0, 0, -0.18]); } },
  de: { at: [0.56, 0.58, -0.02], kind: 'side', make: (b) => { b('#dcc8ac', [0.78, 0.5, -0.02], [0.27, 0.13, 0.08], [0, 0, -0.55]); b('#ffb9bd', [0.79, 0.49, 0.05], [0.16, 0.065, 0.04], [0, 0, -0.55]); } },
  khi: { at: [0.54, 0.48, -0.05], kind: 'side', make: (b) => { b('#a9693e', [0.71, 0.48, -0.05], [0.24, 0.25, 0.09]); b('#ffd2a8', [0.71, 0.48, 0.03], [0.155, 0.165, 0.05]); } },
  ga: { at: [0, 0.9, 0], kind: 'top', make: (b) => { for (const [y, z, s] of [[1.04, 0.24, 0.13], [1.16, 0.05, 0.18], [1.1, -0.17, 0.155], [0.97, -0.34, 0.11]]) b('#ee3b35', [0, y, z], [0.085, s, s]); } },
  cho: { at: [0.52, 0.82, 0], kind: 'hang', make: (b) => { b('#c9853a', [0.63, 0.55, 0], [0.13, 0.35, 0.21], [0, 0, 0.24]); b('#a86a2a', [0.67, 0.34, 0], [0.1, 0.13, 0.15], [0, 0, 0.24]); } },
  heo: { at: [0.36, 0.84, 0], kind: 'up', make: (b) => { b('#ffa3b5', [0.42, 0.98, 0.02], [0.21, 0.32, 0.1], [0.55, 0, -0.45], cone); b('#ff8fa6', [0.43, 0.95, 0.09], [0.12, 0.2, 0.06], [0.55, 0, -0.45], cone); } },
};
export function earGeo(id: CharId, side: number, fur: number) {
  const e = EARS[id], m = new Mesher(); m.kind = 'plain'; m.ao = true; m.fur = fur; if (id === 'khi') m.bald = (_x, _y, z) => z > -0.04; e.make((c, p, s, r = [0, 0, 0], g = BALL) => { m.add(g, c, { p: [p[0] * side, p[1], p[2]], s, r: [r[0], r[1] * side, r[2] * side] }); }, m); return m.build().translate(-e.at[0] * side, -e.at[1], -e.at[2]);
}

// ---------- Tay, chân, khăn ----------
export const SHOULDER: V3 = [0.35, 1.17, -0.1], REACH = 0.42, HIP: V3 = [0.2, 0.66, -0.14];
const paw = (id: CharId) => (id === 'ran' ? '#b6e87a' : id === 'ho' || id === 'cho' || id === 'meo' ? '#fff8ee' : id === 'trau' || id === 'ngua' ? '#5a4348' : BODY[id][1]);
/** Màu tay áo, con nào mặc áo cộc hoặc ở trần thì không có */
const SLEEVE: Partial<Record<CharId, [string, string]>> = { trau: ['#8a5a3a', '#6b4228'], ngua: ['#1f9aa8', '#ffffff'], de: ['#4f8fd8', '#f4f6fb'], ho: ['#2f62b8', '#ffc83a'], chuot: ['#9a6638', '#fff3dc'] };
/** Cánh tay duỗi theo +z từ vai, tay nằm ở z = REACH */
export function armGeo(id: CharId, side: number, fur: number) {
  const m = new Mesher(), [b] = BODY[id]; m.kind = 'plain'; m.ao = true; m.fur = fur; const sl = SLEEVE[id]; if (sl) m.bald = (_x, _y, z) => z < 0.32;
  if (id === 'ga') { // Cánh gà: ba lớp lông xoè
    m.ball(b, [0, 0, 0.17], [0.085, 0.19, 0.27], [0.1, 0, 0]); for (const [i, c] of ['#f0862e', '#ffb648', '#ffd98a'].entries()) m.ball(c, [side * 0.03, -0.05 - i * 0.045, 0.3 + i * 0.045], [0.06, 0.09, 0.2 - i * 0.025], [0.3 + i * 0.22, 0, 0]); return m.build();
  }
  const thin = id === 'ran' ? 0.72 : id === 'khi' ? 0.86 : 1; m.ball(b, [0, 0, 0.17], [0.13 * thin, 0.135 * thin, 0.27]);
  if (sl) { m.fur = 0; m.kind = 'cloth'; m.ball(sl[0], [0, 0, 0.1], [0.165, 0.17, id === 'ho' || id === 'chuot' ? 0.17 : 0.24]); const z = id === 'ho' || id === 'chuot' ? 0.2 : 0.29; m.torus(sl[1], [0, 0, z], 0.135, 0.035); m.kind = 'plain'; }
  if (id === 'ho') for (const z of [0.28, 0.34]) m.torus('#3a2430', [0, 0, z], 0.115, 0.02);
  m.fur = 0; const p = paw(id), r = 0.125 * thin; m.ball(p, [0, 0, REACH], [r, r, r]); m.ball(p, [side * -r * 0.62, r * 0.42, REACH + 0.02], [r * 0.42, r * 0.42, r * 0.5]); // ngón cái
  if (id === 'meo' || id === 'cho' || id === 'ho') { m.ball('#ff9fb0', [0, -r * 0.9, REACH + 0.02], [0.055, 0.03, 0.05]); }
  return m.build();
}
/** Chân dài từ hông xuống bàn chân. Rắn chỉ có một khúc cuộn */
export function legGeo(id: CharId, side: number) {
  const m = new Mesher(), [b, c] = BODY[id]; m.kind = 'plain'; m.ao = true;
  if (id === 'ran') { m.torus(b, [0, -0.2, -0.04], 0.4, 0.16, [HP, 0, 0]); m.torus('#5fae35', [0, -0.11, -0.04], 0.4, 0.085, [HP, 0, 0]); return m.build(); }
  if (id === 'ga') { m.cyl('#f59a34', [0, -0.14, 0.02], 0.055, 0.05, 0.26, undefined, 10); m.ball('#ffd98a', [0, 0, 0], [0.15, 0.13, 0.15]); for (const a of [-0.5, 0, 0.5]) m.ball('#f07f1c', [Math.sin(a) * 0.12, -0.3, 0.12 + Math.cos(a) * 0.06], [0.055, 0.05, 0.14], [0, a, 0]); m.ball('#f07f1c', [0, -0.3, -0.06], [0.05, 0.045, 0.08]); return m.build(); }
  const pants = id === 'heo' ? '#7a6fd8' : id === 'trau' ? '#4a3226' : null; if (pants) m.kind = 'cloth'; m.ball(pants ?? b, [0, -0.1, 0.02], [0.17, 0.2, 0.18]); m.kind = 'plain';
  const f = id === 'trau' || id === 'ngua' ? '#5a4348' : c; m.ball(f, [side * 0.02, -0.25, 0.1], [0.165, 0.1, 0.24]); if (id === 'ho' || id === 'meo' || id === 'cho' || id === 'chuot' || id === 'khi') for (const x of [-0.08, 0, 0.08]) m.ball(f, [side * 0.02 + x, -0.24, 0.31], [0.05, 0.055, 0.05]);
  return m.build();
}
export const SOLE = HIP[1] - 0.35;
/** Hai dải khăn bay sau gáy, trải theo -z */
export const KNOT: V3 = [0, 1.33, -0.52];
export function ribbonGeo(id: CharId) {
  const m = new Mesher(), c = BODY[id][2]; m.kind = 'cloth'; m.ball(c, [0, 0, 0.02], [0.09, 0.07, 0.07]);
  for (const s of [-1, 1]) { // Dải vải liền mạch, gợn sóng, rộng dần ra đuôi
    const n = 14, P: number[] = [], I: number[] = [], at = (u: number): V3 => [s * (0.03 + u * 0.13), Math.sin(u * 7 + s) * 0.035 * (0.3 + u), -0.03 - u * 0.66]; for (let i = 0; i <= n; i++) { const u = i / n, [x, y, z] = at(u), w = 0.045 + u * 0.05, cut = i === n ? 0.05 : 0; P.push(x - w, y, z - cut * s, x + w, y + 0.012, z + cut * s); if (i) { const q = i * 2; I.push(q - 2, q, q - 1, q - 1, q, q + 1); } }
    const F = I.length; for (let i = 0; i < F; i += 3) I.push(I[i] + P.length / 3, I[i + 2] + P.length / 3, I[i + 1] + P.length / 3); const L = P.length; for (let i = 0; i < L; i += 3) P.push(P[i], P[i + 1] - 0.022, P[i + 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); m.add(g, c); if (id === 'trau') for (let i = 1; i < 5; i++) { const [x, y, z] = at(i / 4.6); m.box('#3a3a44', [x, y, z], [0.1 + i * 0.022, 0.034, 0.055], [0, s * 0.18, 0]); }
  }
  return m.build();
}

// ---------- Trang phục ----------
const C: V3 = [0, 0.98, -0.2], S: V3 = [0.42, 0.46, 0.37];
/** Miếng áo ôm thân: mở hông theo góc quanh trục đứng (HP là phía trước), từ cổ (0) xuống đáy (PI) */
const shell = (m: Mesher, c: string, up: number, gap: number, t0: number, t1: number) => m.add(new THREE.SphereGeometry(1, 30, 12, HP + gap, Math.PI * 2 - gap * 2, t0, t1 - t0), c, { p: C, s: [S[0] + up, S[1] + up, S[2] + up] });
/** Viền áo chạy quanh thân ở độ cao cho trước */
const hem = (m: Mesher, c: string, t: number, up: number, w = 0.028, z = C[2], sz = S[2]) => m.add(new THREE.TorusGeometry(1, w / 0.4, 6, 32).rotateX(HP), c, { p: [0, C[1] + Math.cos(t) * (S[1] + up), z], s: [Math.sin(t) * (S[0] + up), 0.4, Math.sin(t) * (sz + up)] });
/** Vùng áo che thì không mọc lông, để lông khỏi đâm xuyên áo */
export const COVER: Partial<Record<CharId, (x: number, y: number, z: number) => boolean>> = { chuot: (x, _y, z) => z < 0.02 || Math.abs(x) > 0.24, ho: (x, _y, z) => z < 0.02 || Math.abs(x) > 0.24, khi: (x, _y, z) => z < 0.02 || Math.abs(x) > 0.24, ga: (x, _y, z) => z < 0.02 || Math.abs(x) > 0.24, trau: () => true, ngua: () => true, de: () => true, cho: (_x, y, z) => y > 1.05 && z < 0 };
const vest = (m: Mesher, c: string, trim: string) => { m.kind = 'cloth'; shell(m, c, 0.04, 0.62, 0.45, 2.15); hem(m, trim, 2.15, 0.045); for (const s of [-1, 1]) m.add(new THREE.TorusGeometry(1, 0.06, 6, 20, 1.75), trim, { p: C, r: [0, -HP + s * 0.6, 0], s: [S[2] + 0.055, S[1] + 0.045, 0.42] }); };
const SZ = -0.155, SD = 0.415;
const shirt = (m: Mesher, c: string, trim: string) => { m.kind = 'cloth'; m.add(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0.3, 2), c, { p: [0, C[1], SZ], s: [S[0] + 0.035, S[1] + 0.035, SD + 0.035] }); hem(m, trim, 2.3, 0.04, 0.028, SZ, SD); };
export function outfit(m: Mesher, id: CharId) {
  const back = (c: string, y: number, s: V3, x = 0) => m.ball(c, [x, y, C[2] - (S[2] + 0.05) * Math.sqrt(Math.max(0.05, 1 - ((y - C[1]) / S[1]) ** 2 - (x / S[0]) ** 2))], s);
  if (id === 'chuot') { vest(m, '#9a6638', '#fff3dc'); m.fur = 0; m.kind = 'cloth'; m.torus('#fff3dc', [0, 1.3, -0.17], 0.33, 0.085, [HP, 0, 0]); back('#ffc83a', 1.0, [0.13, 0.13, 0.03]); back('#e8452f', 1.0, [0.07, 0.07, 0.05]); }
  if (id === 'ho') { vest(m, '#2f62b8', '#ffc83a'); m.kind = 'gloss'; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; back('#ffc83a', 1.0 + Math.cos(a) * 0.09, [0.05, 0.05, 0.03], Math.sin(a) * 0.09); } back('#ffc83a', 1.0, [0.08, 0.08, 0.04]); }
  if (id === 'khi') { vest(m, '#d8382c', '#ffcf4a'); m.kind = 'cloth'; hem(m, '#ffcf4a', 1.75, 0.075, 0.05); }
  if (id === 'ga') { vest(m, '#2f8f5a', '#ffd24a'); m.kind = 'gloss'; m.ball('#ffd24a', [0, 1.06, 0.235], [0.1, 0.1, 0.03]); m.ball('#e8452f', [0, 1.06, 0.26], [0.05, 0.05, 0.02]); }
  if (id === 'trau') { shirt(m, '#8a5a3a', '#6b4228'); m.kind = 'plain'; for (const y of [0.82, 0.96, 1.1]) m.ball('#f3e2ae', [0, y, 0.297 - Math.abs(y - 0.98) * 0.14], 0.032); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; m.ball('#3a3a44', [Math.sin(a) * 0.35, 1.37, -0.14 + Math.cos(a) * 0.35], [0.06, 0.05, 0.06]); } }
  if (id === 'ngua') { shirt(m, '#1f9aa8', '#ffffff'); m.kind = 'cloth'; back('#ffffff', 1.0, [0.19, 0.19, 0.03]); m.ball('#ffffff', [0, 0.98, 0.29], [0.14, 0.14, 0.03]); for (const [x, y, w, h] of [[0, 1.07, 0.07, 0.022], [0.035, 1.0, 0.02, 0.085]]) { m.box('#e8452f', [-x, y, -0.635], [w * 2, h * 2, 0.02], [0, 0, x ? 0.22 : 0]); m.box('#e8452f', [x * 0.7, y - 0.015, 0.322], [w * 1.4, h * 1.4, 0.02], [0, 0, x ? -0.22 : 0]); } }
  if (id === 'de') { shirt(m, '#4f8fd8', '#f4f6fb'); m.kind = 'cloth'; hem(m, '#f4f6fb', 1.45, 0.03, 0.045, SZ, SD); hem(m, '#e8574a', 1.72, 0.03, 0.045, SZ, SD); }
  if (id === 'rong') { m.kind = 'cloth'; shell(m, '#e8452f', 0.06, 0.5, 0.35, 1.45); hem(m, '#ffcf4a', 1.45, 0.065); m.kind = 'metal'; m.ball('#ffcf4a', [0, 1.24, 0.17], [0.09, 0.09, 0.04]); for (let i = 0; i < 3; i++) m.kind = 'plain', m.box('#f2cf86', [0, 0.74 + i * 0.12, 0.2], [0.34, 0.02, 0.04]); for (let i = 0; i < 4; i++) m.cone('#ffb02e', [0, 1.25 - i * 0.18, -0.57 - i * 0.03], 0.1, 0.22, [-1.4, 0, 0]); }
  if (id === 'meo') { m.kind = 'metal'; m.ball('#ffcf4a', [0, 1.24, 0.23], 0.085); m.ball('#5a3a1a', [0, 1.2, 0.3], [0.025, 0.035, 0.02]); m.kind = 'plain'; for (const y of [0.88, 1.02, 1.16]) back('#8d8073', y, [0.16, 0.035, 0.05]); }
  if (id === 'cho') { m.kind = 'cloth'; shell(m, '#d8432f', 0.055, 1.9, 0.3, 1.35); for (const [x, y] of [[0, 1.1], [0.16, 1.18], [-0.16, 1.18], [0, 1.24]]) back('#ffffff', y, [0.03, 0.03, 0.035], x); }
  if (id === 'heo') { m.kind = 'cloth'; shell(m, '#7a6fd8', 0.03, 0, 1.55, Math.PI); m.ball('#7a6fd8', [0, 0.84, 0.0], [0.3, 0.27, 0.245]); hem(m, '#5f54bc', 1.55, 0.035); for (const s of [-1, 1]) { m.add(new THREE.TorusGeometry(1, 0.075, 6, 24, 3.3), '#7a6fd8', { p: [s * 0.19, C[1], C[2] + 0.02], r: [0, -HP, 0], s: [S[2] + 0.02, S[1] - 0.03, 0.55] }); m.kind = 'gloss'; m.ball('#ffd24a', [s * 0.19, 1.04, 0.19], 0.045); m.kind = 'cloth'; } }
  if (id === 'ran') { m.kind = 'plain'; for (const [y, z] of [[1.3, -0.35], [1.1, -0.41]]) m.ball('#5fae35', [0, y, z], [0.1, 0.07, 0.04]); }
}
