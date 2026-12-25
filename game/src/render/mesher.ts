import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rim } from './soft.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
type V3 = [number, number, number];
export interface Put { p?: V3; r?: V3; s?: V3 | number }
/** Gom nhiều khối màu vào một geometry duy nhất để mỗi vật chỉ tốn một lần vẽ. */
export class Mesher {
  parts: THREE.BufferGeometry[] = [];
  /** Độ dài lông cho các khối cầu lớn; 0 = da trơn */
  fur = 0;
  add(g: THREE.BufferGeometry, color: string | number, o: Put = {}, top?: string | number) {
    let q: THREE.BufferGeometry = g.index ? g.toNonIndexed() : g.clone();
    for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n);
    const c = new THREE.Color(color), c2 = new THREE.Color(top ?? color), P = q.attributes.position, a = new Float32Array(P.count * 3);
    q.computeBoundingBox(); const { min, max } = q.boundingBox!;
    for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - min.y) / (max.y - min.y || 1); a[i * 3] = c.r + (c2.r - c.r) * t; a[i * 3 + 1] = c.g + (c2.g - c.g) * t; a[i * 3 + 2] = c.b + (c2.b - c.b) * t; }
    q.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const big = this.fur && g === BALL && Array.isArray(o.s) && Math.max(...o.s) >= 0.25 ? this.fur : 0;
    const s = o.s ?? 1, m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    q.applyMatrix4(m);
    // Mặt trước lông ngắn để không che mắt
    const F = new Float32Array(P.count); if (big) for (let i = 0; i < P.count; i++) F[i] = big * (P.getZ(i) > 0.2 ? 0.3 : 1); q.setAttribute('fur', new THREE.BufferAttribute(F, 1)); this.parts.push(q); return this;
  }
  ball(c: string | number, p: V3, s: V3 | number, r?: V3, top?: string) { return this.add(BALL, c, { p, s, r }, top); }
  /** Hai bên trái phải đối xứng */
  pair(c: string | number, p: V3, s: V3 | number, r: V3 = [0, 0, 0], g: THREE.BufferGeometry = BALL) { this.add(g, c, { p, s, r }); return this.add(g, c, { p: [-p[0], p[1], p[2]], s, r: [r[0], -r[1], -r[2]] }); }
  box(c: string | number, p: V3, s: V3, r?: V3, top?: string) { return this.add(BOX, c, { p, s, r }, top); }
  rbox(c: string | number, p: V3, s: V3, rad = 0.12, r?: V3) { return this.add(new RoundedBoxGeometry(s[0], s[1], s[2], 3, rad), c, { p, r }); }
  cyl(c: string | number, p: V3, r1: number, r2: number, h: number, r?: V3, n = 12, top?: string) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), c, { p, r }, top); }
  cone(c: string | number, p: V3, rad: number, h: number, r?: V3, n = 12, top?: string) { return this.add(new THREE.ConeGeometry(rad, h, n), c, { p, r }, top); }
  torus(c: string | number, p: V3, R: number, t: number, r?: V3, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(R, t, 8, 20, arc), c, { p, r }); }
  /** Gờ mái nhà hai dốc: rộng w (x), sâu d (z), cao h */
  gable(c: string, p: V3, w: number, d: number, h: number, top: string) { const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.quadraticCurveTo(-d * 0.18, h * 0.45, 0, h); sh.quadraticCurveTo(d * 0.18, h * 0.45, d / 2, 0); sh.lineTo(d / 2 - 0.1, -0.22); sh.lineTo(-d / 2 + 0.1, -0.22); return this.add(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), c, { p }, top); }
  /** Tàu lá cong rủ, mép xẻ */
  frond(c: string, top: string, p: V3, a: number, L: number, w: number, up: number) {
    const N = 12, P: number[] = [];
    const q = (t: number, side: number, k: number): V3 => [side * w * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * k, up * Math.sin(t * 1.9) * 1.2 - t * t * L * 0.4 - Math.abs(side) * k * w * 0.45, t * L * 0.88];
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const t0 = i / N, t1 = (i + 1) / N, A = q(t0, 0, 0), B = q(t1, 0, 0), C = q(t1, s, 1), D = q(t0, s, i % 2 ? 0.95 : 0.72); for (const v of s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) P.push(...v); for (const v of s > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]) P.push(v[0], v[1] - 0.03, v[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return this.add(g, c, { p, r: [0, a, 0] }, top);
  }
  build() { const g = mergeGeometries(this.parts)!; this.parts = []; g.computeBoundingSphere(); return g; }
}
export const BALL = new THREE.SphereGeometry(1, 22, 16);
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const matte = rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }));
/** Sơn xe bóng, phản chiếu bầu trời */
export const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.75 });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.25, 1.18, 1.08) });
