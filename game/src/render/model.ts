import * as THREE from 'three';
import { matte, paint } from './mesher.ts';
import { HIP } from './gear.ts';
import { asset } from '../net.ts';
import { clamp } from '../sim/math.ts';
import type { Driver, Mood } from './animals.ts';

// Nhân vật nặn sẵn: tệp GLB do tools/thiet-ke/xuat.mjs đúc ra, mỗi bộ phận một mesh. Tay và chân có khuỷu, có gối;
// tư thế vẫn do Actor quyết định, ở đây chỉ tính khớp giữa sao cho bàn tay, bàn chân tới đúng chỗ.
type Part = 'than' | 'dau' | 'mao' | 'ham' | 'tich' | 'khan' | 'duoi' | 'bapTay' | 'nam' | 'xoe' | 'dui' | 'cang' | 'ban';
let parts: Record<Part, THREE.BufferGeometry> | null = null;
export const modelReady = () => !!parts;
/** Nạp một lần lúc mở game. Hỏng mạng thì game dùng con gà dựng bằng khối như cũ */
export const loadModels = (url = asset('models/characters/ga.glb')) => fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => { parts = parse(b) as Record<Part, THREE.BufferGeometry>; }).catch((e) => console.warn('Không nạp được mô hình', url, e));

/** Bộ đọc GLB tối giản cho đúng loại tệp mình đúc: một buffer, toạ độ nén 16 bit, mã chất liệu ở kênh alpha của màu */
function parse(b: ArrayBuffer) {
  const d = new DataView(b), n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), bin = 28 + n, out: Record<string, THREE.BufferGeometry> = {};
  if (d.getUint32(0, true) !== 0x46546c67) throw new Error('không phải GLB');
  const at = (i: number) => { const a = j.accessors[i]; return { n: a.count as number, o: bin + j.bufferViews[a.bufferView].byteOffset }; };
  for (const node of j.nodes) {
    const p = j.meshes[node.mesh].primitives[0], P = at(p.attributes.POSITION), N = at(p.attributes.NORMAL), C = at(p.attributes.COLOR_0), I = at(p.indices), pos = new Float32Array(P.n * 3), nor = new Float32Array(P.n * 3), col = new Float32Array(P.n * 3), kd = new Float32Array(P.n);
    const u = new Uint16Array(b, P.o, P.n * 4), v = new Int8Array(b, N.o, P.n * 4), c = new Uint16Array(b, C.o, P.n * 4); for (let i = 0; i < P.n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = u[i * 4 + k] * node.scale[k] + node.translation[k]; nor[i * 3 + k] = v[i * 4 + k] / 127; col[i * 3 + k] = c[i * 4 + k] / 65535; } kd[i] = Math.round(c[i * 4 + 3] / 257); }
    out[node.name] = pack(pos, nor, col, kd, Array.from(new Uint16Array(b, I.o, I.n)));
  }
  return out;
}
function pack(pos: ArrayLike<number>, nor: ArrayLike<number>, col: ArrayLike<number>, kd: ArrayLike<number>, idx: number[]) { const g = new THREE.BufferGeometry(); g.setIndex(idx); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['kd', kd, 1]] as const) g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s)); return g; }

// ---------- Nét mặt ----------
/** Mí trên (0 mở … 1 khép), mí dưới, nghiêng mí (+ là dữ), há mỏ, cỡ con ngươi, hướng nhìn */
const LOOK: Record<Mood, { up: number; low: number; tilt: number; jaw: number; iris?: number; gaze?: [number, number] }> = {
  ok: { up: 0.26, low: 0.12, tilt: 0.12, jaw: 0.22, gaze: [0, 0.02] }, happy: { up: 0.14, low: 0.46, tilt: -0.12, jaw: 0.8, iris: 1.08, gaze: [0, 0.12] }, focus: { up: 0.42, low: 0.2, tilt: 0.36, jaw: 0, iris: 0.92 }, wow: { up: -0.12, low: -0.2, tilt: 0, jaw: 1, iris: 0.62 },
  hurt: { up: 0.5, low: 0.66, tilt: -0.42, jaw: 1.1, iris: 0.7 }, sad: { up: 0.42, low: 0.05, tilt: -0.36, jaw: 0.05, gaze: [0, -0.22] }, blink: { up: 0.64, low: 0.62, tilt: 0.04, jaw: 0.22 },
};
const NECK = 1.6, EYE = [0.168, 2.085 - NECK, 0.185], ER = [0.192, 0.212, 0.185], mix = (a: number, b: number, t: number) => a + (b - a) * t, step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const M4 = THREE.Matrix4, V3 = THREE.Vector3, rot = (x: number, y = 0, z = 0, o: THREE.EulerOrder = 'XYZ') => new M4().makeRotationFromEuler(new THREE.Euler(x, y, z, o));
function face(mood: Mood) {
  const L = LOOK[mood], P: number[] = [], N: number[] = [], C: number[] = [], K: number[] = [], I: number[] = [], p = new V3(), n = new V3(), nm = new THREE.Matrix3(), col = new THREE.Color();
  /** Thêm một khối; `keep` bỏ mặt khuất trong đầu để đỡ tốn */
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4, c: string | ((q: THREE.Vector3) => [number, number, number]) | null, kd = 0, keep = (_: THREE.Vector3) => true) => {
    const A = g.attributes, base = P.length / 3, ok: boolean[] = []; nm.getNormalMatrix(m); if (typeof c === 'string') col.set(c);
    for (let i = 0; i < A.position.count; i++) { p.fromBufferAttribute(A.position, i); ok.push(keep(p)); if (typeof c === 'function') C.push(...c(p)); else if (c) C.push(col.r, col.g, col.b); else C.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i)); K.push(c ? kd : A.kd.getX(i)); p.applyMatrix4(m); P.push(p.x, p.y, p.z); n.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); N.push(n.x, n.y, n.z); }
    const X = g.index!; for (let i = 0; i < X.count; i += 3) { const [a, b, d] = [X.getX(i), X.getX(i + 1), X.getX(i + 2)]; if (ok[a] || ok[b] || ok[d]) I.push(base + a, base + b, base + d); }
  };
  const jaw = new M4().makeTranslation(0, 1.87 - NECK, 0.02).multiply(rot(L.jaw * 0.42)); add(parts!.ham, jaw, null); add(parts!.tich, jaw, null);
  const lid = new THREE.SphereGeometry(1.13, 26, 8, 0, Math.PI * 2, 0, Math.PI / 2), brim = new THREE.TorusGeometry(1.085, 0.085, 7, 32).rotateX(Math.PI / 2);
  for (const s of [1, -1]) {
    const E = new M4().makeTranslation(EYE[0] * s, EYE[1], EYE[2]).scale(new V3(ER[0], ER[1], ER[2])), up = rot(mix(-0.95, 0.95, L.up), 0, s * L.tilt, 'ZYX'), low = rot(mix(1, -0.95, L.low)).multiply(rot(Math.PI)).multiply(new M4().makeScale(0.965, 0.965, 0.965)), nu = new V3(0, 1, 0).applyMatrix4(up);
    // Con ngươi: các vòng quanh hướng nhìn, đổi màu ở mép vòng nên viền sắc nét mà không cần ảnh
    const e = new V3((L.gaze?.[0] ?? 0) - s * 0.16, L.gaze?.[1] ?? 0, 1).normalize(), X = new V3(0, 1, 0).cross(e).normalize(), Y = e.clone().cross(X), k = L.iris ?? 1, Q = new THREE.Matrix4().makeBasis(X, Y, e), at = (r: number, a: number) => { const t = r > 1 ? r : Math.asin(Math.min(1, r * k)); return new V3(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)); };
    const shade = (q: THREE.Vector3) => 0.55 + 0.45 * step(-0.05, 0.32, -q.dot(nu)), band = (rs: number[], c: (x: number, y: number, r: number) => [number, number, number]) => { const S = 26, pos: number[] = [], idx: number[] = [], cs: number[][] = []; rs.forEach((r, i) => { for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2, q = at(r, a).applyMatrix4(Q), d = shade(q); pos.push(q.x, q.y, q.z); cs.push(c(Math.cos(a) * r, Math.sin(a) * r, r).map((v) => v * d)); if (i && j) { const w = S + 1, m = i * w + j; idx.push(m - w - 1, m - 1, m, m - w - 1, m, m - w); } } }); const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); let i = 0; add(g, E, () => cs[i++] as [number, number, number], 10, (q) => q.dot(nu) < 0.12); };
    band([0, 0.28], () => [0.01, 0.006, 0.006]); band([0.28, 0.37, 0.43, 0.475], (_, y, r) => { const t = step(0.2, -0.42, y), d = mix(1, 0.35, step(0.38, 0.47, r)); return [mix(0.2, 0.78, t) * d, mix(0.06, 0.36, t) * d, mix(0.01, 0.04, t) * d]; }); band([0.475, 0.75, 1.05, 1.35, 1.65, 1.95], () => [0.97, 0.96, 0.93]);
    for (const [x, y, r] of [[-0.15, 0.17, 0.115], [0.16, -0.2, 0.055]]) { const g = new THREE.CircleGeometry(r * k, 14), c = new V3(x * k, y * k, 0); c.z = Math.sqrt(1 - c.x * c.x - c.y * c.y) + 0.012; g.applyMatrix4(new M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), c.clone().normalize())).setPosition(c)).applyMatrix4(Q); add(g, E, () => [1.7, 1.7, 1.7], 10, (q) => q.dot(nu) < 0.05); }
    const front = (q: THREE.Vector3) => q.z > -0.75; add(lid, E.clone().multiply(up), '#e2701f', 0, front); add(brim, E.clone().multiply(up), '#e8792a', 0, front); add(lid, E.clone().multiply(low), '#d2601c', 0, () => true); add(brim, E.clone().multiply(low).scale(new V3(1, 0.7, 1)), '#d2601c');
  }
  return pack(P, N, C, K, I);
}
const faces = new Map<Mood, THREE.BufferGeometry>(), look = (m: Mood) => { let g = faces.get(m); if (!g) faces.set(m, (g = face(m))); return g; };

// ---------- Khớp tay chân ----------
/** Cỡ và chỗ đặt trong xe, phải khớp với tools/thiet-ke/xuat.mjs */
const K = 0.86, Y0 = 0.07, Z0 = -0.32, ARM = [0.33 * K, 0.52 * K], LEG = 0.3 * K, SH = [0.24 * K, 1.33 * K + Y0, Z0], HP = [0.19 * K, 0.66 * K + Y0, -0.02 * K + Z0];
/** Bước xuống xe thì nâng cả người cho đế chân chạm đúng mặt đất chung của mọi con thú */
const RISE = HIP[1] - 0.35 - Y0, FWD = new V3(0, 0, 1);
/** Những gì khớp cần biết từ Actor */
export interface Limbs { /** hai bàn tay trong hệ thân */ hand: THREE.Vector3[]; /** 1 = đang nắm tay lái */ grip: number[]; /** xoè bàn tay */ open: boolean[]; standing: boolean; kick: [number, number]; up: number; wild: number; T: number }
const a = new V3(), b = new V3(), d = new V3(), u = new V3(), j = new V3(), pole = new V3(), x = new V3(), y = new V3(), z = new V3(), foot = new V3(), base = new THREE.Matrix4();
/** Khớp giữa khi biết hai đầu a, b; khuỷu hoặc gối chĩa về phía `pole` */
function joint(l1: number, l2: number) { d.copy(b).sub(a); const L = Math.min(d.length(), (l1 + l2) * 0.9995); u.copy(d).normalize(); const t = (l1 * l1 - l2 * l2 + L * L) / (2 * L); pole.addScaledVector(u, -pole.dot(u)).normalize(); return j.copy(a).addScaledVector(u, t).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - t * t))); }
const bone = (o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, len: number) => { o.position.copy(from); d.copy(to).sub(from); o.scale.z = d.length() / len; o.quaternion.setFromUnitVectors(FWD, d.normalize()); };
/** Xoay o: trục z theo `z`, trục y gần `y` nhất */
const aim = (o: THREE.Object3D) => { x.copy(y).cross(z).normalize(); y.copy(z).cross(x); o.quaternion.setFromRotationMatrix(base.makeBasis(x, y, z)); };

/** Thay phần con thú trong xe bằng mô hình nặn sẵn */
export function dress(tilt: THREE.Group, bike: boolean): Driver {
  const G = parts!, mesh = (g: THREE.BufferGeometry, shiny = false) => new THREE.Mesh(g, shiny ? paint : matte);
  const body = mesh(G.than), head = mesh(G.dau), eyes = mesh(look('ok'), true), comb = mesh(G.mao), ribbon = mesh(G.khan), tail = mesh(G.duoi); eyes.userData.noCast = true; head.scale.setScalar(1.2 * K); comb.position.set(0, 2.3 - NECK, 0); head.add(eyes, comb); ribbon.position.set(-0.13 * K, 1.5 * K + Y0, -0.23 * K + Z0); ribbon.rotation.order = 'YXZ'; tail.position.set(0, 1.04 * K + Y0, -0.42 * K + Z0); body.add(ribbon, tail);
  const arms = [1, -1].map((s) => { const g = new THREE.Group(), up = mesh(G.bapTay), fore = mesh(G.nam); fore.scale.x = -s; g.add(up, fore); body.add(g); return g; }) as unknown as [THREE.Object3D, THREE.Object3D], legs = [1, -1].map((s) => { const g = new THREE.Group(), f = mesh(G.ban); f.scale.x = s; g.add(mesh(G.dui), mesh(G.cang), f); tilt.add(g); return g; });
  tilt.add(body, head); for (const o of [body, head, ...legs]) o.traverse((q) => { q.receiveShadow = true; });
  const limbs = (m: Limbs) => {
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, g = m.grip[i], [up, fore] = arms[i].children as THREE.Mesh[], full = ARM[0] + ARM[1]; a.set(SH[0] * s, SH[1], SH[2]); b.copy(m.hand[i]);
      // Với không tới thì vươn tay thêm chút xíu; đang nắm tay lái thì phải tới bằng được
      const L = d.copy(b).sub(a).length(), k = clamp(L / (full * 0.985), 1, g > 0.5 ? 1.5 : 1.08); if (L > full * k) b.copy(a).addScaledVector(d, (full * k * 0.999) / L);
      pole.set(s * (0.8 + g * 0.3), -0.55, -0.6 + g * 0.35); joint(ARM[0] * k, ARM[1] * k); bone(up, a, j, ARM[0]);
      z.copy(b).sub(j).normalize(); y.set(s, 0.3, -1.5 * Math.max(0, z.y)).normalize(); if (g > 0) { if (bike) u.set(0, 1, -0.2); else u.set(b.x, b.y - 1.05, b.z - 0.37).normalize(); y.lerp(u, g); } aim(fore); fore.position.copy(j); fore.scale.z = k; fore.geometry = m.open[i] && g < 0.5 ? G.xoe : G.nam;
      // Chân: đứng thì bước, ngồi mô tô thì gác lên thanh để chân, ngồi ô tô thì gác hai bên vô lăng
      const [thigh, shin, sole] = legs[i].children, e = m.kick[i]; a.set(HP[0] * s, HP[1] + m.up, HP[2]);
      if (m.standing) { foot.set(0.036 * s, -0.447, 0.034); const bend = 1 - 0.2 * clamp(Math.abs(e), 0, 1), c = Math.cos(e), n = Math.sin(e); b.set(foot.x, (foot.y * c - foot.z * n) * bend, (foot.y * n + foot.z * c) * bend).add(a); pole.set(s * 0.15, 0.2, 1); z.set(s * 0.32, -Math.sin(e * 0.8), Math.cos(e * 0.8)); y.set(0, Math.cos(e * 0.8), Math.sin(e * 0.8)); }
      else if (bike) { const w = (e + 0.62) * 0.3; b.set(0.37 * s, 0.46 + m.up + Math.abs(w), 0.16 - w); pole.set(s * 0.8, 0.5, 1); z.set(s * 0.3, -0.12, 1); y.set(0, 1, 0.12); }
      else { b.set(0.53 * s, 0.7 + m.up + m.wild * Math.sin(m.T * 22 + s) * 0.1, 0.05 + m.wild * 0.05); pole.set(s * 0.6, 1, 0); z.set(s * 0.35, 1, 0.12); y.set(s * 0.1, 0.1, -1); }
      joint(LEG, LEG); bone(thigh, a, j, LEG); bone(shin, j, b, LEG); z.normalize(); aim(sole); sole.position.copy(b);
    }
  };
  return { body, head, eyes, arms, legs, ears: [comb], ear: 'top', tail, ribbon, build: [1, 1, 1, 1, 1, 1], neck: [NECK * K + Y0 - 0.55, Z0 + 0.2], rise: RISE, limbs, face(k) { eyes.geometry = look(k); } };
}
