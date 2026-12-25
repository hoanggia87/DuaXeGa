import * as THREE from 'three';
import { Mesher, matte, paint } from './mesher.ts';
import { furry, furMat } from './soft.ts';
import { charById, type CharId } from '../sim/characters.ts';

// Mọi con thú nhìn về +z. Đầu tách riêng để lắc lư khi lái.
const FUR: Record<CharId, number> = { ga: 0.075, trau: 0.05, raica: 0.075, tete: 0, vooc: 0.12, saola: 0.065, coc: 0, meo: 0.1 };
/** Mắt dựng quanh y = 0 để chớp được bằng cách ép dẹt */
const eyeOf = new WeakMap<Mesher, { g: Mesher; y: number }>();
function eyes(M: Mesher, x: number, y: number, z: number, s = 0.13, iris = '#2a1a12') {
  s *= 1.16; z += 0.02; const m = new Mesher(); eyeOf.set(M, { g: m, y }); y = 0;
  m.pair('#ffffff', [x, y, z], [s, s * 1.2, s * 0.6]); m.pair(iris, [x * 0.96, y, z + s * 0.42], [s * 0.62, s * 0.82, s * 0.35]); m.pair('#ffffff', [x * 0.86, y + s * 0.4, z + s * 0.72], s * 0.2);
}
const cone = new THREE.ConeGeometry(1, 1, 12);
const HEAD: Record<CharId, (m: Mesher) => void> = {
  ga: (m) => {
    m.ball('#c4502a', [0, 0.45, 0], [0.5, 0.56, 0.5], undefined, '#e58a3c');
    m.pair('#e33a2c', [0.3, 0.36, 0.3], [0.17, 0.22, 0.14]);
    for (const [y, z, s] of [[0.98, 0.26, 0.13], [1.08, 0.06, 0.17], [1.02, -0.16, 0.15]]) m.ball('#e02a22', [0, y, z], [0.09, s, s]);
    m.cone('#f3b13a', [0, 0.42, 0.62], 0.15, 0.36, [Math.PI / 2, 0, 0]); m.ball('#d92c22', [0, 0.2, 0.52], [0.09, 0.17, 0.08]);
    eyes(m, 0.23, 0.56, 0.4); m.torus('#f5f1e6', [0, 0.02, 0], 0.36, 0.1, [Math.PI / 2, 0, 0]); m.torus('#2b2b33', [0, 0.05, 0.02], 0.37, 0.05, [Math.PI / 2, 0, 0]);
  },
  trau: (m) => {
    m.ball('#5a6270', [0, 0.45, 0], [0.56, 0.54, 0.52]); m.ball('#8d93a1', [0, 0.27, 0.42], [0.38, 0.27, 0.27]); m.pair('#3a3f4a', [0.13, 0.31, 0.67], [0.06, 0.05, 0.04]);
    for (const s of [1, -1]) { m.torus('#e8dcc0', [s * 0.62, 0.86, 0], 0.32, 0.1, [0, 0, s > 0 ? -1.3 : 2.4], 2.1); m.ball('#5a6270', [s * 0.66, 0.48, -0.02], [0.24, 0.12, 0.09], [0, 0, s * -0.35]); }
    eyes(m, 0.25, 0.57, 0.42); m.cone('#ecd9a0', [0, 1.1, -0.04], 0.62, 0.4, [-0.12, 0, 0], 20, '#c79f55');
  },
  raica: (m) => {
    m.ball('#7a4f33', [0, 0.45, 0], [0.54, 0.5, 0.5]); m.ball('#ead2ae', [0, 0.3, 0.28], [0.38, 0.27, 0.3]); m.ball('#2c1c16', [0, 0.42, 0.57], [0.12, 0.08, 0.07]);
    m.pair('#6a422a', [0.46, 0.78, -0.05], 0.13); eyes(m, 0.23, 0.55, 0.4); m.torus('#ffd166', [0, 0.84, 0.12], 0.44, 0.05, [1.25, 0, 0]); m.pair('#54c6e8', [0.18, 0.9, 0.42], [0.17, 0.13, 0.09], [-0.5, 0.2, 0]);
  },
  tete: (m) => {
    m.ball('#d9a878', [0, 0.42, 0.06], [0.42, 0.42, 0.46]); m.cone('#d9a878', [0, 0.32, 0.58], 0.24, 0.55, [Math.PI / 2, 0, 0]); m.ball('#3a261a', [0, 0.32, 0.85], 0.07);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - r; i++) { const a = (i / (6 - r || 1) - 0.5) * 2.3; m.add(cone, r % 2 ? '#a8642c' : '#8a4d20', { p: [Math.sin(a) * (0.44 - r * 0.02), 0.62 + r * 0.11, 0.2 - r * 0.18 + Math.cos(a) * 0.08], s: [0.13, 0.3, 0.06], r: [-1.15, 0, -a * 0.6] }); }
    m.ball('#96561f', [0, 0.6, -0.12], [0.45, 0.38, 0.42]); eyes(m, 0.25, 0.48, 0.38, 0.12);
  },
  vooc: (m) => {
    m.ball('#ece7e0', [0, 0.42, 0.02], [0.6, 0.5, 0.44]); m.ball('#4b4a55', [0, 0.62, -0.06], [0.5, 0.42, 0.44]); m.ball('#f0a860', [0, 0.45, 0.3], [0.36, 0.36, 0.22]);
    m.ball('#ffdcae', [0, 0.27, 0.46], [0.2, 0.13, 0.11]); m.ball('#2a2430', [0, 0.36, 0.55], [0.06, 0.04, 0.03]); m.ball('#a53a2c', [0, 0.82, 0.24], [0.3, 0.09, 0.14]); eyes(m, 0.16, 0.52, 0.45, 0.12);
  },
  saola: (m) => {
    m.ball('#7d4a2e', [0, 0.46, 0], [0.45, 0.52, 0.46]); m.ball('#6a3c25', [0, 0.26, 0.4], [0.24, 0.22, 0.3]); m.pair('#ffffff', [0.24, 0.72, 0.36], [0.12, 0.04, 0.05], [0, 0, 0.3]); m.pair('#ffffff', [0.24, 0.24, 0.36], [0.08, 0.1, 0.06]);
    m.ball('#1f1512', [0, 0.32, 0.67], [0.1, 0.07, 0.06]); for (const s of [1, -1]) { m.cone('#2c211c', [s * 0.17, 1.3, -0.24], 0.07, 1.05, [-0.4, 0, s * -0.1]); m.ball('#7d4a2e', [s * 0.5, 0.66, -0.05], [0.2, 0.1, 0.07], [0, 0, s * 0.4]); }
    eyes(m, 0.25, 0.52, 0.34); m.torus('#e8eef7', [0, 0, 0], 0.36, 0.13, [Math.PI / 2, 0, 0]); m.torus('#e2574c', [0, 0.08, 0], 0.35, 0.07, [Math.PI / 2, 0, 0]);
  },
  coc: (m) => {
    m.ball('#a5683f', [0, 0.36, 0], [0.62, 0.42, 0.52]); m.ball('#f0dcb0', [0, 0.2, 0.14], [0.52, 0.26, 0.42]); m.box('#5b3020', [0, 0.26, 0.545], [0.56, 0.03, 0.05]);
    m.pair('#a5683f', [0.32, 0.74, 0.12], 0.22); eyes(m, 0.32, 0.77, 0.26, 0.16, '#3b2a08'); for (const [x, y, z] of [[0.45, 0.55, -0.1], [-0.4, 0.6, -0.15], [0.1, 0.76, -0.12], [-0.14, 0.74, 0]]) m.ball('#84492a', [x, y, z], 0.07);
    m.cone('#f2c230', [0, 0.82, -0.3], 0.42, 0.5, [-0.7, 0, 0]);
  },
  meo: (m) => {
    m.ball('#9c9184', [0, 0.45, 0], [0.55, 0.49, 0.48]); m.pair('#9c9184', [0.34, 0.9, -0.02], [0.18, 0.36, 0.1], [0, 0, -0.3], cone); m.pair('#f0aeb4', [0.34, 0.87, 0.04], [0.1, 0.22, 0.07], [0, 0, -0.3], cone);
    for (const x of [-0.16, 0, 0.16]) m.box('#5d5348', [x, 0.86 - Math.abs(x) * 0.4, 0.2], [0.05, 0.08, 0.3], [0.7, 0, 0]);
    m.pair('#fbf3e4', [0.12, 0.28, 0.4], [0.17, 0.13, 0.13]); m.ball('#e8808e', [0, 0.37, 0.52], [0.06, 0.045, 0.04]); eyes(m, 0.23, 0.52, 0.38, 0.14, '#3f7a3a');
    for (const s of [1, -1]) for (const y of [0.3, 0.24]) m.box('#ffffff', [s * 0.44, y, 0.42], [0.36, 0.014, 0.014], [0, s * 0.35, s * (y - 0.27) * 4]);
  },
};
const BODY: Record<CharId, [string, string]> = { ga: ['#b5472a', '#f2d8a8'], trau: ['#5a6270', '#8d93a1'], raica: ['#7a4f33', '#ead2ae'], tete: ['#96561f', '#d9a878'], vooc: ['#8f3428', '#d8d2cb'], saola: ['#7d4a2e', '#8f5a3c'], coc: ['#e8b72c', '#f6d264'], meo: ['#9c9184', '#fbf3e4'] };
function kartGeo(id: CharId) {
  const m = new Mesher(), c = charById(id), A = c.color, B = c.accent, K = '#2b2d35';
  m.rbox(A, [0, 0.42, 0.1], [1.35, 0.42, 2.5], 0.18); m.rbox(B, [0, 0.5, 1.35], [1.15, 0.24, 0.5], 0.11); m.rbox(K, [0, 0.26, 0], [1.6, 0.16, 2.3], 0.07);
  m.pair(A, [0.78, 0.42, 0.05], [0.2, 0.2, 0.75]); m.rbox(K, [0, 0.8, -0.62], [0.95, 0.85, 0.2], 0.1, [-0.15, 0, 0]);
  m.cyl(K, [0, 0.9, 0.52], 0.04, 0.04, 0.5, [-0.9, 0, 0]); m.torus('#17181d', [0, 1.05, 0.36], 0.23, 0.05, [-0.6, 0, 0]);
  m.pair('#fff3b0', [0.4, 0.56, 1.56], [0.13, 0.13, 0.08]); m.pair('#c9ced6', [0.36, 0.56, -1.36], [0.13, 0.34, 0.13], [Math.PI / 2, 0, 0], new THREE.CylinderGeometry(1, 0.8, 1.4, 10)); m.pair('#e33b3b', [0.55, 0.5, -1.16], [0.1, 0.08, 0.05]);
  // Mỗi xe một chi tiết riêng
  if (id === 'ga') { for (const [x, h, col] of [[0, 1, '#1f6b54'], [0.24, 0.8, '#d8432b'], [-0.24, 0.8, '#2f8f6e']] as const) m.ball(col, [x, 1.05 + h * 0.25, -1.25], [0.11, h * 0.62, 0.22], [-0.7, 0, -x]); }
  if (id === 'trau') { m.pair('#e9d8a6', [0.6, 0.62, 1.55], [0.09, 0.09, 0.4], [0.5, 0.4, 0]); m.rbox('#c79f55', [0, 0.85, -1.0], [1.0, 0.45, 0.45], 0.15); }
  if (id === 'raica') { m.rbox('#ffd166', [0, 0.72, -1.25], [1.5, 0.08, 0.5], 0.04); m.pair('#ffd166', [0.68, 0.86, -1.25], [0.05, 0.22, 0.24]); }
  if (id === 'tete') for (let i = 0; i < 4; i++) m.pair('#7a451c', [0.72, 0.64, 0.75 - i * 0.48], [0.2, 0.09, 0.3], [0.25, 0, -0.5]);
  if (id === 'vooc') m.torus('#8a5a2b', [0, 0.95, -1.1], 0.36, 0.06, [0, 0, 0], Math.PI);
  if (id === 'saola') { m.cone('#e8eef7', [0, 0.52, 1.75], 0.3, 0.7, [Math.PI / 2, 0, 0]); m.pair('#e8eef7', [0.5, 0.85, -1.2], [0.05, 0.36, 0.3], [-0.4, 0, 0]); }
  if (id === 'coc') { m.pair('#4e8f4a', [0.62, 0.66, 1.05], [0.26, 0.1, 0.36]); m.ball('#4e8f4a', [0, 0.76, 1.1], [0.45, 0.13, 0.4]); }
  if (id === 'meo') { m.pair('#fff1d6', [0.36, 0.74, 1.45], [0.13, 0.22, 0.09], [0, 0, 0], cone); m.ball('#fff1d6', [0, 0.72, 0.95], [0.5, 0.07, 0.5]); }
  return m.build();
}
function bodyGeo(id: CharId) {
  const m = new Mesher(), [b, belly] = BODY[id]; m.fur = FUR[id];
  m.ball(b, [0, 1.02, -0.2], [0.42, 0.5, 0.38]); m.ball(belly, [0, 0.98, 0.02], [0.3, 0.4, 0.22]);
  m.pair(b, [0.42, 1.1, 0.08], [0.13, 0.14, 0.36], [0.25, -0.45, 0]); m.pair(id === 'vooc' ? '#f4efe8' : belly, [0.24, 1.08, 0.36], 0.12);
  // Gà Đông Tảo: đôi chân to đặc trưng
  if (id === 'ga') { m.pair('#d8502e', [0.32, 0.78, 0.4], [0.19, 0.17, 0.34]); m.pair('#c43f22', [0.34, 0.86, 0.68], [0.23, 0.15, 0.17]); }
  if (id === 'meo') m.torus('#9c9184', [0.35, 1.2, -0.75], 0.3, 0.08, [0, 1.2, 0.4], 3.6);
  if (id === 'raica') m.cone('#6a422a', [0.1, 1.0, -0.98], 0.18, 0.8, [-1.1, 0, 0]);
  if (id === 'vooc') m.torus('#f4efe8', [0, 1.35, -0.85], 0.38, 0.06, [0, 1.57, 0], 3.4);
  if (id === 'tete') { m.ball('#8a4d20', [0, 1.1, -0.34], [0.48, 0.55, 0.36]); m.cone('#96561f', [0, 0.95, -1.0], 0.3, 0.9, [-1.5, 0, 0]); }
  return m.build();
}
const wheel = (() => { const m = new Mesher(); m.cyl('#23242b', [0, 0, 0], 0.4, 0.4, 0.38, [0, 0, Math.PI / 2], 18); m.cyl('#f2f2ee', [0, 0, 0], 0.21, 0.21, 0.4, [0, 0, Math.PI / 2], 10); for (let i = 0; i < 4; i++) m.box('#8b8f9a', [0, Math.cos(i * 1.571) * 0.12, Math.sin(i * 1.571) * 0.12], [0.42, 0.07, 0.07]); return m.build(); })();
const hatGeo = (() => { const m = new Mesher(); m.cone('#f3e2ae', [0, 0, 0], 2.1, 1.3, undefined, 28, '#d9b566'); m.torus('#c9a052', [0, -0.62, 0], 2.05, 0.05, [Math.PI / 2, 0, 0]); return m.build(); })();
const eyeY = new Map<string, number>();
const cache = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
export interface KartView { eyes: THREE.Mesh; root: THREE.Group; tilt: THREE.Group; head: THREE.Mesh; body: THREE.Mesh; wheels: THREE.Mesh[]; hat: THREE.Mesh; shadow: THREE.Mesh }
const shadowTex = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.6, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function makeKart(id: CharId): KartView {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  tilt.add(new THREE.Mesh(geo('k' + id, () => kartGeo(id)), paint));
  const body = new THREE.Mesh(geo('b' + id, () => bodyGeo(id)), matte), head = new THREE.Mesh(geo('h' + id, () => { const m = new Mesher(); m.fur = FUR[id]; HEAD[id](m); const e = eyeOf.get(m)!; eyeY.set(id, e.y); cache.set('e' + id, e.g.build()); return m.build(); }), matte), eyes = new THREE.Mesh(cache.get('e' + id)!, paint);
  eyes.position.y = eyeY.get(id)!; head.add(eyes); if (FUR[id]) { head.add(new THREE.Mesh(geo('fh' + id, () => furry(head.geometry)), furMat)); body.add(new THREE.Mesh(geo('fb' + id, () => furry(body.geometry)), furMat)); }
  head.position.set(0, 1.4, -0.12); head.scale.setScalar(1.12); tilt.add(body, head);
  const wheels = [[0.86, 0.86], [-0.86, 0.86], [0.86, -0.82], [-0.86, -0.82]].map(([x, z]) => { const w = new THREE.Mesh(wheel, matte); w.position.set(x, 0.4, z); w.rotation.order = 'YXZ'; tilt.add(w); return w; });
  const hat = new THREE.Mesh(hatGeo, matte); hat.position.y = 3.1; hat.visible = false; root.add(hat);
  const shadow = new THREE.Mesh(plane, shadowMat); shadow.scale.set(2.9, 1, 4); shadow.renderOrder = 1;
  return { eyes, root, tilt, head, body, wheels, hat, shadow };
}
