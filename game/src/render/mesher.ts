import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kindId, kindOf, rich, type Kind } from './materials.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
type V3 = [number, number, number];
export interface Put { p?: V3; r?: V3; s?: V3 | number; half?: V3 }
/** Gom nhiều khối màu vào một geometry duy nhất để mỗi vật chỉ tốn một lần vẽ. */
/** Sao vàng năm cánh của Quốc kỳ, bán kính 1, một đỉnh chỉ thẳng lên; dày xuyên qua lá cờ nên hai mặt đều thấy */
const SAO = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.382 : 1; if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, 1); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })();
export class Mesher {
  parts: THREE.BufferGeometry[] = [];
  /** Chất liệu cho các khối thêm sau đó; null = đoán theo màu */
  kind: Kind | null = null;
  /** Bật tính bóng tiếp xúc giữa các khối (cho nhân vật và xe), lưu các khối che khuất */
  ao = false; occ: { i: number; inv: THREE.Matrix4; h: V3 | null }[] = [];
  /** Độ dài lông cho các khối cầu lớn; 0 = da trơn */
  fur = 0;
  /** Vùng bị quần áo che, không mọc lông */
  bald?: (x: number, y: number, z: number) => boolean;
  add(g: THREE.BufferGeometry, color: string | number, o: Put = {}, top?: string | number) {
    const src = g, S = typeof o.s === 'number' ? o.s : o.s ? Math.max(...o.s) : 1; if (g === BALL) { if (this.ao || this.fur || this.kind === 'gloss') { if (S < 0.12) g = S < 0.05 ? BALL_S : BALL_M; } else if (S < 0.6) g = S < 0.05 ? BALL_T : S < 0.16 ? BALL_S : BALL_M; } // chấm nhỏ và đồ ngoài cảnh không cần nhiều mặt
    const q = g.clone(); if (!q.index) q.setIndex(Array.from({ length: q.attributes.position.count }, (_, i) => i));
    for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n);
    const c = new THREE.Color(color), c2 = new THREE.Color(top ?? color), P = q.attributes.position, a = new Float32Array(P.count * 3);
    q.computeBoundingBox(); const { min, max } = q.boundingBox!;
    for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - min.y) / (max.y - min.y || 1); a[i * 3] = c.r + (c2.r - c.r) * t; a[i * 3 + 1] = c.g + (c2.g - c.g) * t; a[i * 3 + 2] = c.b + (c2.b - c.b) * t; }
    q.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const big = this.fur && src === BALL && Array.isArray(o.s) && Math.max(...o.s) >= 0.25 ? this.fur : 0;
    const s = o.s ?? 1, m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    q.applyMatrix4(m);
    // Mặt trước lông ngắn để không che mắt
    const F = new Float32Array(P.count); if (big) for (let i = 0; i < P.count; i++) F[i] = this.bald?.(P.getX(i), P.getY(i), P.getZ(i)) ? 0 : big * (P.getZ(i) > 0.2 ? 0.3 : 1); q.setAttribute('fur', new THREE.BufferAttribute(F, 1));
    q.setAttribute('kd', new THREE.BufferAttribute(new Float32Array(P.count).fill(kindId(this.kind ?? kindOf(color))), 1));
    if (this.ao && S >= 0.08 && (src === BALL || o.half)) { const h = o.half ?? null; if (!h || Math.min(...h) > 0.05) this.occ.push({ i: this.parts.length, inv: m.clone().invert(), h }); } this.parts.push(q); return this;
  }
  ball(c: string | number, p: V3, s: V3 | number, r?: V3, top?: string) { return this.add(BALL, c, { p, s, r }, top); }
  /** Đèn lồng lụa Hội An: múi lụa căng quanh nan tre, sáng nhất ở bụng đèn, nắp gỗ và tua rua. Dành cho vật liệu tự sáng */
  silk(c: string, p: V3, s: number) {
    this.add(SILK, c, { p, s: [s, s * 1.08, s] }); const g = this.parts[this.parts.length - 1], C = g.attributes.color, k = new THREE.Color(), hot = new THREE.Color('#ffe9a6');
    for (let i = 0; i < C.count; i++) { const y = SILK.attributes.position.getY(i), rib = Math.floor(i / 2) % 2, core = Math.max(0, 1 - Math.abs(y) * 1.15) ** 1.4; k.fromBufferAttribute(C, i).lerp(hot, core * (rib ? 0.5 : 0.24)).multiplyScalar(rib ? 0.66 : 0.4); C.setXYZ(i, k.r, k.g, k.b); }
    this.add(CAP, '#3a1c12', { p: [p[0], p[1] + s * 1.04, p[2]], s: [s * 0.42, s * 0.16, s * 0.42] }); this.add(CAP, '#3a1c12', { p: [p[0], p[1] - s * 1.04, p[2]], s: [s * 0.42, s * 0.14, s * 0.42] }); return this.add(CAP, '#b8321c', { p: [p[0], p[1] - s * 1.5, p[2]], s: [s * 0.1, s * 0.8, s * 0.1] });
  }
  /** Hai bên trái phải đối xứng */
  pair(c: string | number, p: V3, s: V3 | number, r: V3 = [0, 0, 0], g: THREE.BufferGeometry = BALL) { this.add(g, c, { p, s, r }); return this.add(g, c, { p: [-p[0], p[1], p[2]], s, r: [r[0], -r[1], -r[2]] }); }
  box(c: string | number, p: V3, s: V3, r?: V3, top?: string) { return this.add(Math.min(...s) >= 0.45 && Math.max(...s) < 60 ? bevel(s) : BOX, c, { p, s, r }, top); }
  rbox(c: string | number, p: V3, s: V3, rad = 0.12, r?: V3) { return this.add(new RoundedBoxGeometry(s[0], s[1], s[2], rad < 0.045 ? 1 : rad < 0.1 || !this.ao ? 2 : 3, rad), c, { p, r, half: [s[0] / 2, s[1] / 2, s[2] / 2] }); }
  /** Quốc kỳ Việt Nam đúng tỉ lệ: cao bằng 2/3 dài, sao vàng ở chính giữa, bán kính 1/5 chiều dài. `p` là tâm cờ, `W` chiều dài, `ry` góc quay quanh trục đứng */
  co(p: V3, W: number, ry = 0) { this.add(BOX, '#da251d', { p, s: [W, W * 2 / 3, 0.05], r: [0, ry, 0] }); return this.add(SAO, '#ffee00', { p, s: [W / 5, W / 5, 0.1], r: [0, ry, 0] }); }
  cyl(c: string | number, p: V3, r1: number, r2: number, h: number, r?: V3, n = 12, top?: string) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), c, { p, r }, top); }
  cone(c: string | number, p: V3, rad: number, h: number, r?: V3, n = 12, top?: string) { return this.add(new THREE.ConeGeometry(rad, h, n), c, { p, r }, top); }
  torus(c: string | number, p: V3, R: number, t: number, r?: V3, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(R, t, this.ao || R > 1 ? 8 : t < 0.03 ? 4 : 6, this.ao || R > 1 ? 20 : 13, arc), c, { p, r }); }
  /** Gờ mái nhà hai dốc: rộng w (x), sâu d (z), cao h */
  gable(c: string, p: V3, w: number, d: number, h: number, top: string) { const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.quadraticCurveTo(-d * 0.18, h * 0.45, 0, h); sh.quadraticCurveTo(d * 0.18, h * 0.45, d / 2, 0); sh.lineTo(d / 2 - 0.1, -0.22); sh.lineTo(-d / 2 + 0.1, -0.22); const was = this.kind; this.kind ??= kindOf(c) === 'straw' ? 'straw' : 'tile'; this.add(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), c, { p }, top); this.kind = was; return this; }
  /** Tàu lá cong rủ, mép xẻ */
  frond(c: string, top: string, p: V3, a: number, L: number, w: number, up: number) {
    const N = 12, P: number[] = [];
    const q = (t: number, side: number, k: number): V3 => [side * w * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * k, up * Math.sin(t * 1.9) * 1.2 - t * t * L * 0.4 - Math.abs(side) * k * w * 0.45, t * L * 0.88];
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const t0 = i / N, t1 = (i + 1) / N, A = q(t0, 0, 0), B = q(t1, 0, 0), C = q(t1, s, 1), D = q(t0, s, i % 2 ? 0.95 : 0.72); for (const v of s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) P.push(...v); for (const v of s > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]) P.push(v[0], v[1] - 0.03, v[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return this.add(g, c, { p, r: [0, a, 0] }, top);
  }
  /** Chỗ hai khối áp sát nhau thì tối và ấm lại, như đồ chơi thật */
  private shade() {
    const q = new THREE.Vector3(), n = new THREE.Vector3(); this.parts.forEach((g, i) => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; for (let v = 0; v < P.count; v++) { let k = 0; n.fromBufferAttribute(N, v).normalize(); for (const d of [0.07, 0.18]) for (const o of this.occ) { if (o.i === i) continue; q.fromBufferAttribute(P, v).addScaledVector(n, d).applyMatrix4(o.inv); const r = o.h ? Math.max(Math.abs(q.x) / o.h[0], Math.abs(q.y) / o.h[1], Math.abs(q.z) / o.h[2]) : q.length(); if (r < 1) { k += (1 - r) * 1.6 + 0.12; if (k > 1) break; } } k = Math.min(1, k) * 0.5; if (k > 0) C.setXYZ(v, C.getX(v) * (1 - k * 0.85), C.getY(v) * (1 - k), C.getZ(v) * (1 - k * 0.95)); } });
  }
  build() { if (this.ao) this.shade(); const g = mergeGeometries(this.parts)!; this.parts = []; this.occ = []; g.computeBoundingSphere(); return g; }
}
export const BALL = new THREE.SphereGeometry(1, 22, 16);
const BALL_M = new THREE.SphereGeometry(1, 12, 9), BALL_S = new THREE.SphereGeometry(1, 8, 6), BALL_T = new THREE.SphereGeometry(1, 6, 4);
/** 10 múi, mỗi múi hai hàng đỉnh riêng nên màu đổi gọn ở nan tre */
const SILK = (() => { const P: number[] = [], I: number[] = [], R = [0.36, 0.78, 1, 0.78, 0.36], Y = [1, 0.62, 0, -0.62, -1], N = 10; for (let r = 0; r < 5; r++) for (let k = 0; k < N; k++) for (const e of [0, 0.5, 0.5, 1]) { const a = ((k + e) / N) * 6.28319, q = R[r] * (e === 0.5 ? 1.06 : 0.95); P.push(Math.cos(a) * q, Y[r], Math.sin(a) * q); } for (let r = 0; r < 4; r++) for (let k = 0; k < N; k++) for (const h of [0, 2]) { const a = (r * N + k) * 4 + h, b = a + N * 4; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; })();
const CAP = new THREE.CylinderGeometry(1, 1, 1, 7);
export const LANTERNS = ['#ff3a22', '#ff9a1c', '#ff5a1e', '#ffc21f', '#f0337a', '#ff3a22', '#2fc48a', '#ffa51f', '#3f8dff', '#ff6a1c'];
export const BOX = new THREE.BoxGeometry(1, 1, 1);
/** Khối hộp vát cạnh, vẫn 24 đỉnh như hộp thường. Pháp tuyến lấy theo mặt lớn nên cạnh bắt sáng mềm. Trả về khối đơn vị, lượng vát đã trừ hao tỉ lệ */
const BEVEL = (() => {
  const P: number[] = [], N: number[] = [], id = new Map<string, number>(); for (let a = 0; a < 3; a++) for (const s of [1, -1]) for (const u of [1, -1]) for (const v of [1, -1]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = n[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; id.set(`${a}|${c}`, P.length / 3); P.push(...c); N.push(...n); }
  const I: number[] = [], tri = (a: number, b: number, c: number) => { const q = (i: number) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).addScaledVector(new THREE.Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]), 0.3), A = q(a), f = q(b).sub(A).cross(q(c).sub(A)); if (f.dot(A) + f.dot(q(b)) + f.dot(q(c)) < 0) I.push(a, c, b); else I.push(a, b, c); }, at = (a: number, c: number[]) => id.get(`${a}|${c}`)!, S = [1, -1];
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3, mk = (x: number, y: number, z: number) => { const c = [0, 0, 0]; c[a] = x; c[b] = y; c[d] = z; return c; }; for (const s of S) { tri(at(a, mk(s, 1, 1)), at(a, mk(s, 1, -1)), at(a, mk(s, -1, -1))); tri(at(a, mk(s, 1, 1)), at(a, mk(s, -1, -1)), at(a, mk(s, -1, 1))); for (const u of S) { const p = mk(s, u, 1), q = mk(s, u, -1); tri(at(a, p), at(b, p), at(a, q)); tri(at(b, p), at(b, q), at(a, q)); } } }
  for (const x of S) for (const y of S) for (const z of S) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z])); return { P, N, I };
})();
function bevel(s: V3) { const c = Math.min(0.14, Math.min(...s) * 0.1), P = BEVEL.P.map((v, i) => v * (BEVEL.N[i] ? 0.5 : 0.5 - c / s[i % 3])), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(BEVEL.N, 3)); g.setIndex(BEVEL.I); return g; }
export const matte = rich(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }));
/** Sơn xe bóng, phản chiếu bầu trời */
export const paint = rich(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 0.9 }), { rim: 0.25, car: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.48, 1.3) });
