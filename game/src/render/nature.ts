import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mesher } from './mesher.ts';
import { Leaves, grassGeo } from './soft.ts';
import { Rng } from '../sim/math.ts';
// Cây cỏ, đá, hoa dùng chung cho các vùng. Mỗi hàm trả về một khối duy nhất để rải bằng instancing.
type V3 = [number, number, number];
/** Lá bản rộng cong rủ (chuối, ráy): mép hơi gợn, gân giữa lõm */
function blade(L: number, w: number, up: number, droop: number) {
  const N = 9, P: number[] = [], I: number[] = []; for (let i = 0; i <= N; i++) { const t = i / N, W = w * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) ** 0.7, y = up * Math.sin(t * 1.7) - droop * t * t, z = L * t; for (const s of [-1, -0.5, 0, 0.5, 1]) P.push(s * W, y + Math.abs(s) * W * 0.28 - (Math.abs(s) === 1 ? (i % 2) * 0.05 : 0), z); if (i < N) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } }
  const n = P.length / 3; for (let i = 0; i < n; i++) P.push(P[i * 3], P[i * 3 + 1] - 0.02, P[i * 3 + 2]); const J = I.length; for (let i = 0; i < J; i += 3) I.push(I[i] + n, I[i + 2] + n, I[i + 1] + n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Bụi chuối: thân bẹ, lá non cuộn, buồng chuối */
export function banana(k: number) {
  const m = new Mesher(), q = new Rng(k * 5 + 1); m.kind = 'plain';
  for (let s = 0; s < 3; s++) { const H = [2.6, 1.9, 1.3][s], x = [0, 0.9, -0.7][s], z = [0, 0.35, 0.6][s]; m.cyl('#8f9a4a', [x, H / 2, z], 0.13, 0.22, H, undefined, 9, '#b8c86a'); for (let i = 0; i < 7; i++) { const a = i * 0.9 + s + k, L = q.range(1.9, 2.6) * (H / 2.6 + 0.25); m.add(blade(L, L * 0.21, L * 0.55, L * 0.62), i % 3 ? '#4f9a3a' : '#3f8a38', { p: [x, H - 0.05, z], r: [0, a, 0] }, '#a8d85c'); } m.cone('#b8dc6a', [x, H + 0.45, z], 0.09, 1.1, [0.12, 0, 0.1], 6); if (!s) { m.cyl('#7a8a3a', [0.28, 2.35, 0.25], 0.035, 0.035, 0.8, [0.9, 0, -0.8], 5); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) m.ball('#ffd84a', [0.55 + Math.sin(i * 1.05) * 0.14, 2.05 - r * 0.15, 0.5 + Math.cos(i * 1.05) * 0.14], [0.045, 0.1, 0.045]); m.ball('#8a2f4a', [0.55, 1.38, 0.5], [0.09, 0.16, 0.09]); } }
  return m.build();
}
/** Khóm tre: [thân, lá] */
export function bamboo(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const m = new Mesher(), q = new Rng(8), L = new Leaves(13); m.kind = 'gloss'; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.25 + (i % 3) * 0.28, bx = Math.cos(a) * r, bz = Math.sin(a) * r, H = q.range(5.5, 8.5), out = q.range(0.9, 2.2), at = (u: number): V3 => [bx + Math.cos(a) * out * u * u, H * u, bz + Math.sin(a) * out * u * u]; for (let s = 0; s < 6; s++) { const A = new THREE.Vector3(...at(s / 6)), B = new THREE.Vector3(...at((s + 1) / 6)), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, d.clone().normalize())); m.cyl(s % 2 ? '#8fae4a' : '#a4c05a', [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2], 0.06, 0.075, d.length() * 0.97, [e.x, e.y, e.z], 6); } for (const u of [0.6, 0.82, 1]) { const p = at(u); L.puff(p, [0.9, 0.55, 0.9], 8, 0.62, '#4f8f34', '#c8e070'); } }
  return [m.build(), L.build()];
}
/** Bụi lá tròn, có thể nở hoa */
export function bush(dark: string, light: string, flower?: string, seed = 3) { const L = new Leaves(seed); for (const [x, y, z, s] of [[0, 0.55, 0, 0.85], [0.8, 0.4, 0.2, 0.6], [-0.7, 0.42, -0.15, 0.65], [0.1, 0.38, 0.65, 0.55]]) { L.puff([x, y, z], [s, s * 0.78, s], Math.round(s * 24), 0.42, dark, light); if (flower) L.puff([x, y + 0.06, z], [s * 1.08, s * 0.86, s * 1.08], Math.round(s * 9), 0.2, flower, '#fff4ea'); } return L.build(); }
/** Tảng đá bo tròn phủ rêu ở mặt trên */
export function boulder(seed: number, base = '#8b8f94', moss = '#8fae5a') {
  const m = new Mesher(), q = new Rng(seed), f = [q.range(1.4, 2.4), q.range(1.2, 2.2), q.range(1.5, 2.6)], ph = q.range(0, 6); m.kind = 'stone';
  for (const [x, z, s] of [[0, 0, 1], [1.05, 0.35, 0.5], [-0.75, 0.7, 0.36]]) { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('normal').deleteAttribute('uv')), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * f[0] + ph) * Math.cos(v.z * f[1] + ph) * 0.2 + Math.sin(v.y * f[2] * 1.6 + v.x * 2) * 0.08, a = Math.max(0, Math.abs(v.x * 0.8 + v.y * 0.35) - 0.62) * 0.35; v.multiplyScalar(1 + n - a); P.setXYZ(i, v.x, Math.max(-0.35, v.y * 0.78), v.z); } g.computeVertexNormals(); m.add(g, base, { p: [x, 0.3 * s, z], s: [1.25 * s, s, 1.05 * s], r: [0, seed + x * 3, 0] }, '#c4c6bc'); const L = g.clone(), Q = L.attributes.position, N = L.attributes.normal; /* lớp rêu: chỉ giữ phần ngửa lên trời */ const I = L.index!, keep: number[] = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.every((k) => N.getY(k) > 0.62 + 0.18 * Math.sin(Q.getX(k) * 5))) keep.push(...t); } if (keep.length) { L.setIndex(keep); m.kind = 'plain'; m.add(L, moss, { p: [x, 0.3 * s + 0.02, z], s: [1.262 * s, 1.015 * s, 1.062 * s], r: [0, seed + x * 3, 0] }, '#b8cc74'); m.kind = 'stone'; } }
  return m.build();
}
/** Bụi cỏ điểm hoa dại, dùng chung vật liệu cỏ nên cũng đung đưa theo gió */
export function wildflowers(petal: string, core = '#ffd84a', h = 0.62, green: [string, string] = ['#4f8a34', '#a8d05a'], n = 7) {
  const q = new Rng(petal.length + petal.charCodeAt(2)), P: number[] = [], N: number[] = [], C: number[] = [], a = new THREE.Color(petal), b = a.clone().lerp(new THREE.Color('#ffffff'), 0.4), c = new THREE.Color(core), tri = (v: V3[], k: THREE.Color) => { for (const p of v) { P.push(...p); N.push(0, 1, 0); C.push(k.r, k.g, k.b); } };
  for (let i = 0; i < n; i++) { const t = q.range(0, 6.28), d = q.range(0.05, 0.62), x = Math.cos(t) * d, z = Math.sin(t) * d, y = h * q.range(0.75, 1.25), s = q.range(0.075, 0.12), o = q.range(0, 6); tri([[x - 0.012, 0, z], [x + 0.012, 0, z], [x, y, z]], new THREE.Color(green[0])); for (let k = 0; k < 5; k++) { const e = o + k * 1.2566, f = 0.42; tri([[x, y, z], [x + Math.cos(e - f) * s, y + 0.03, z + Math.sin(e - f) * s], [x + Math.cos(e + f) * s, y + 0.03, z + Math.sin(e + f) * s]], k % 2 ? a : b); } tri([[x - 0.03, y + 0.035, z - 0.02], [x + 0.03, y + 0.035, z - 0.02], [x, y + 0.035, z + 0.035]], c); }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', C]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return mergeGeometries([g, grassGeo(green[0], green[1], h * 0.75, 7, 0.6)])!;
}
/** Dừa nước mọc bờ kênh: tàu lá dựng từ gốc */
export function nipa() { const m = new Mesher(); for (let i = 0; i < 11; i++) m.frond(i % 2 ? '#3a7f3c' : '#2f7340', '#a4cf5c', [Math.cos(i) * 0.2, 0, Math.sin(i) * 0.2], i * 0.571, 3 + (i % 3) * 0.5, 0.34, 2.1 + (i % 2) * 0.7); return m.build(); }
/** Vòm cây xa làm nền: cụm lá lớn, ít mảnh, chỉ để lấp chân trời */
export function grove(k: number, dark: string, light: string) { const L = new Leaves(40 + k), q = new Rng(k * 3 + 1); for (let i = 0; i < 5; i++) { const s = q.range(2.4, 4.2); L.puff([(i - 2) * q.range(2.6, 3.6), s * 0.8 + q.range(0, 1.2), q.range(-1.5, 1.5)], [s * 1.1, s, s], 13, 2.1, dark, light); } return L.build(); }
/** Lá thốt nốt hình quạt, gấp nếp, đầu lá xẻ */
export const fanLeaf = (() => { const P: number[] = [], N = 8, A = 1.95, at = (i: number, r: number, y: number): V3 => { const a = (i / N - 0.5) * 2 * A; return [Math.sin(a) * r, Math.cos(a) * r, y]; }; for (let i = 0; i < N; i++) { const o: V3 = [0, 0, 0], l = at(i, 0.74, -0.05), t = at(i + 0.5, 1, -0.02), r = at(i + 1, 0.74, -0.05), m = at(i + 0.5, 0.72, 0.09); for (const v of [[o, m, l], [o, r, m], [l, m, t], [m, r, t]]) { for (const p of v) P.push(...p); for (const p of [v[0], v[2], v[1]]) P.push(p[0], p[1], p[2] - 0.012); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
