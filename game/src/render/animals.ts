import * as THREE from 'three';
import { BALL, Mesher, matte, paint } from './mesher.ts';
import { furry, furMat } from './soft.ts';
import { leafHat } from './items.ts';
import { BODY, BUILD, COVER, EARS, HIP, KNOT, SHOULDER, armGeo, cone, earGeo, legGeo, outfit, ribbonGeo, type EarKind } from './gear.ts';
import { dress, modelReady, type Limbs } from './model.ts';
import type { CharId } from '../sim/characters.ts';
import type { KartId } from '../sim/karts.ts';

// Mọi con thú nhìn về +z. Đầu tách riêng để lắc lư khi lái.
const FUR: Record<CharId, number> = { chuot: 0.06, trau: 0.05, ho: 0.08, meo: 0.09, rong: 0, ran: 0, ngua: 0.045, de: 0.15, khi: 0.08, ga: 0.075, cho: 0.09, heo: 0 };
/** Nét mặt: thường, cười tít, trúng đòn, tập trung, buồn, ngạc nhiên, chớp mắt */
export type Mood = 'ok' | 'happy' | 'hurt' | 'focus' | 'sad' | 'wow' | 'blink';
interface Face { iris: string; x: number; y: number; s: number; lift: number; mouth?: Mouth; beak?: boolean }
/** Cao, sâu, cỡ, kiểu mèo */
type Mouth = [number, number, number, boolean]
const eyeOf = new WeakMap<Mesher, Face>(), mouthOf = new WeakMap<Mesher, Mouth>();
type P2 = [number, number];
// Đầu chibi chung: khối elip tâm (0, .45, 0). Mọi chi tiết mặt được dán lên mặt cong này.
const W = 0.66, H = 0.56, D = 0.55, INK = '#3a2430';
/** Dán một đốm dẹt lên mặt; both = đối xứng hai bên */
function dab(m: Mesher, c: string, x: number, y: number, s: P2, o: { t?: number; up?: number; both?: boolean; rz?: number; y0?: number; back?: boolean } = {}) {
  const { t = 0.045, up = 0, both = true, rz = 0, y0 = 0, back = false } = o, dy = y - 0.45, z = (back ? -D : D) * Math.sqrt(Math.max(0.03, 1 - (x / W) ** 2 - (dy / H) ** 2)), n = new THREE.Vector3(x / W ** 2, dy / H ** 2, z / D ** 2).normalize();
  const p: [number, number, number] = [x + n.x * up, y + n.y * up - y0, z + n.z * up], r: [number, number, number] = [Math.atan2(-n.y, n.z), Math.asin(n.x), rz];
  if (both) m.pair(c, p, [s[0], s[1], t], r); else m.ball(c, p, [s[0], s[1], t], r);
}
/** Chỉ ghi lại vị trí mắt; hình mắt dựng riêng cho từng nét mặt ở faceGeo */
const eyes = (m: Mesher, iris = '#7a4a2a', x = 0.27, y = 0.43, s = 1, lift = 0) => { eyeOf.set(m, { iris, x, y, s, lift, mouth: mouthOf.get(m) }); };
/** Mắt và miệng dựng quanh y = 0. Chớp mắt là một nét mặt riêng nên miệng không bị ép dẹt theo */
function faceGeo({ iris, x, y, s, lift, mouth, beak }: Face, mood: Mood) {
  const m = new Mesher(); m.kind = 'gloss'; const d = (c: string, a: number, b: number, w: number, h: number, up: number, both = true, rz = 0) => dab(m, c, a, b, [w * s, h * s], { up: up + lift, both, y0: y, rz });
  if (mood === 'happy' || mood === 'blink') { const k = mood === 'happy' ? 1 : -0.55; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI; d(INK, x + Math.cos(a) * 0.115 * s, y - 0.05 * k + Math.sin(a) * 0.105 * s * k, 0.033, 0.033, 0.03); } }
  else if (mood === 'hurt') for (const q of [-1, 1]) d(INK, x + 0.005, y + q * 0.052 * s, 0.115, 0.03, 0.035, true, q * 0.48);
  else {
    // Mắt to long lanh; ngạc nhiên thì tròng nhỏ lại, buồn thì ướt và cụp xuống
    const wow = mood === 'wow', sad = mood === 'sad', k = wow ? 0.72 : 1; d('#fffaf2', x, y, wow ? 0.168 : 0.15, wow ? 0.205 : 0.185, 0.012); d(INK, x, y - 0.005, 0.127 * k, 0.163 * k, 0.034); d(iris, x, y - 0.06 * s * k, 0.09 * k, 0.08 * k, 0.056);
    for (const q of [-1, 1]) { d('#ffffff', q * x + 0.04 * s * k, y + 0.065 * s * k, 0.048 * (sad ? 1.25 : 1), 0.058 * (sad ? 1.2 : 1), 0.08, false); d('#ffffff', q * x - 0.045 * s * k, y - 0.07 * s * k, 0.024 * (sad ? 1.7 : 1), 0.026 * (sad ? 1.6 : 1), 0.085, false); }
    if (mood === 'focus') d(INK, x, y + 0.17 * s, 0.125, 0.032, 0.085, true, 0.34); if (sad) d(INK, x, y + 0.215 * s, 0.1, 0.026, 0.06, true, -0.4); if (wow) d(INK, x, y + 0.27 * s, 0.08, 0.024, 0.05, true, -0.12);
  }
  if (beak && (mood === 'happy' || mood === 'wow' || mood === 'hurt')) { m.ball('#7a1f30', [0, 0.2 - y, 0.6], [0.1, 0.075, 0.13]); m.kind = 'plain'; m.cone('#f06a14', [0, 0.155 - y, 0.63], 0.105, 0.22, [HP + 0.42, 0, 0], 14); }
  if (mouth) {
    const [my, mz, r, cat] = mouth, w = Math.max(0.075, cat ? r * 1.3 : r); m.kind = 'plain';
    if (mood === 'happy' || mood === 'hurt') { const k = mood === 'happy' ? 1 : 0.62; m.ball('#6a1f30', [0, my - w * 0.55 - y, mz + 0.004], [w * 1.12 * k, w * 0.9, 0.035]); m.ball('#ff8296', [0, my - w * 0.92 - y, mz + 0.016], [w * 0.7 * k, w * 0.42, 0.03]); }
    else if (mood === 'wow') m.ball('#6a1f30', [0, my - w * 0.5 - y, mz + 0.004], [w * 0.55, w * 0.72, 0.035]);
    else if (mood === 'sad') m.torus(INK, [0, my - w * 0.95 - y, mz], w * 0.85, 0.016, [0, 0, 0.35], Math.PI - 0.7);
    else if (mood === 'focus') m.torus(INK, [w * 0.25, my + w * 0.35 - y, mz], w * 1.05, 0.016, [0, 0, Math.PI + 0.75], Math.PI - 1.25);
    else for (const q of cat ? [-r, r] : [0]) m.torus(INK, [q, my - y, mz], r, 0.015, [0, 0, Math.PI], Math.PI);
  }
  return m.build();
}
const blush = (m: Mesher, c = '#ff93a4', y = 0.25, x = 0.44) => dab(m, c, x, y, [0.105, 0.062], { t: 0.05, up: 0.01 });
/** Chỉ ghi lại chỗ đặt miệng; hình miệng đổi theo nét mặt ở faceGeo */
const smile = (m: Mesher, y: number, z: number, r = 0.07, cat = false) => { mouthOf.set(m, [y, z, r, cat]); };
/** Vòng ôm quanh đầu: dây kính, băng đô, vòng kim cô */
const strap = (m: Mesher, c: string, y: number, w: number, tilt = 0, up = 0.05) => { const k = Math.sqrt(1 - ((y - 0.45) / H) ** 2); m.add(new THREE.TorusGeometry(1, 0.05, 8, 40).rotateX(Math.PI / 2), c, { p: [0, y, 0], r: [tilt, 0, 0], s: [W * k + up, w / 0.05, D * k + up] }); };
const whiskers = (m: Mesher, c: string) => { for (const s of [1, -1]) for (const y of [0.3, 0.22]) m.box(c, [s * 0.66, y, 0.3], [0.3, 0.016, 0.016], [0, s * 0.5, s * (y - 0.26) * 4]); };
const HP = Math.PI / 2, unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const HEAD: Record<CharId, (m: Mesher) => void> = {
  chuot: (m) => { // Tý: tai tròn to, hai răng cửa
    m.ball('#a9b4cc', [0, 0.45, 0], [W, H, D], undefined, '#c8d1e4'); m.kind = 'cloth'; strap(m, '#6b4228', 0.8, 0.05, 0.1); m.kind = 'metal'; for (const s of [-1, 1]) m.torus('#d9a441', [s * 0.17, 0.83, 0.47], 0.125, 0.035, [-0.62, s * 0.2, 0]); m.kind = 'glass'; m.pair('#8fd8f0', [0.17, 0.83, 0.47], [0.115, 0.115, 0.04], [-0.62, 0.2, 0]); m.kind = 'plain'; /* kính phi công */
    m.ball('#ffffff', [0, 0.23, 0.42], [0.2, 0.14, 0.18]); m.ball('#ff8fa3', [0, 0.31, 0.61], [0.07, 0.055, 0.05]); m.pair('#ffffff', [0.035, 0.1, 0.55], [0.034, 0.06, 0.02]); smile(m, 0.2, 0.59, 0.05, true); whiskers(m, '#ffffff'); blush(m); eyes(m, '#5b4a8a');
  },
  trau: (m) => { // Sửu: sừng ngắn cong, đội nón lá
    m.ball('#6d7890', [0, 0.45, 0], [W, H, D], undefined, '#8a95ac'); m.ball('#d9bfc0', [0, 0.2, 0.38], [0.36, 0.2, 0.25]); m.pair('#7a5560', [0.13, 0.25, 0.61], [0.045, 0.035, 0.03]); smile(m, 0.17, 0.625, 0.08);
    for (const s of [1, -1]) { m.torus('#f3e6c8', [s * 0.6, 0.98, -0.05], 0.22, 0.09, [0, 0, s > 0 ? -1.5 : 2.6], 2); m.torus('#c9b48a', [s * 0.6, 0.98, -0.05], 0.22, 0.096, [0, 0, s > 0 ? -1.5 : 2.6 + 1.7], 0.3); }
    blush(m, '#ff9aa6', 0.3, 0.5); eyes(m, '#4a5a86', 0.27, 0.5); m.cone('#f3e2ae', [0, 1.1, -0.06], 0.5, 0.34, [-0.14, 0, 0], 22, '#d3aa62'); m.torus('#e2574c', [0, 0.95, -0.03], 0.42, 0.03, [1.43, 0, 0]);
  },
  ho: (m) => { // Dần: vằn đen, má trắng
    m.ball('#ff9d3a', [0, 0.45, 0], [W, H, D], undefined, '#ffb65c');
    m.pair('#fff8ee', [0.12, 0.23, 0.43], [0.17, 0.13, 0.14]); m.ball('#e2657a', [0, 0.33, 0.57], [0.075, 0.05, 0.05]); smile(m, 0.23, 0.59, 0.06, true);
    dab(m, INK, 0, 0.87, [0.045, 0.1], { both: false, up: 0.04 }); dab(m, INK, 0.12, 0.87, [0.036, 0.08], { up: 0.04, rz: -0.25 }); for (const [y, w] of [[0.86, 0.13], [0.6, 0.19], [0.44, 0.21], [0.28, 0.17]]) dab(m, INK, 0.2, y, [w, 0.034], { up: 0.085, back: true, rz: 0.18 }); m.kind = 'cloth'; strap(m, '#e8352c', 0.735, 0.05, 0.08, 0.075); m.ball('#e8352c', [0, 0.72, -0.6], [0.09, 0.08, 0.07]); for (const s of [-1, 1]) m.rbox('#e8352c', [s * 0.09, 0.56, -0.68], [0.1, 0.3, 0.03], 0.015, [0.35, 0, s * 0.35]); m.kind = 'metal'; m.ball('#ffcf4a', [0, 0.755, 0.52], [0.075, 0.055, 0.04], [-0.5, 0, 0]); m.kind = 'plain'; /* băng đô quán quân */ dab(m, INK, 0.585, 0.52, [0.09, 0.03], { up: 0.05, rz: 0.25 }); dab(m, INK, 0.585, 0.38, [0.08, 0.028], { up: 0.05 }); whiskers(m, '#ffffff'); blush(m); eyes(m, '#b8741c');
  },
  meo: (m) => { // Mão: mèo Việt Nam
    m.ball('#b3a99d', [0, 0.45, 0], [W, H, D], undefined, '#cdc4b8');
    for (const x of [-0.13, 0, 0.13]) dab(m, '#6b5f54', x, 0.84, [0.034, 0.1], { both: false, up: 0.045 }); for (const [y, w] of [[0.8, 0.12], [0.6, 0.17], [0.4, 0.16]]) dab(m, '#8d8073', 0.19, y, [w, 0.036], { up: 0.09, back: true, rz: 0.2 }); m.kind = 'cloth'; for (const s of [-1, 1]) { m.ball('#ff5f86', [0.34 + s * 0.13, 0.96 - s * 0.05, 0.16], [0.13, 0.095, 0.06], [0, 0, s * -0.5 - 0.35]); m.ball('#ff5f86', [0.34 + s * 0.13, 0.96 - s * 0.05, -0.02], [0.12, 0.09, 0.05], [0, 0, s * -0.5 - 0.35]); } m.ball('#ffd0dc', [0.34, 0.96, 0.18], 0.055); m.kind = 'plain'; /* nơ */ m.pair('#fff8ee', [0.1, 0.24, 0.44], [0.15, 0.115, 0.13]); m.ball('#ff8296', [0, 0.33, 0.56], [0.055, 0.04, 0.04]); smile(m, 0.25, 0.585, 0.055, true); whiskers(m, '#ffffff'); blush(m); eyes(m, '#5fae4a');
  },
  rong: (m) => { // Thìn: gạc vàng, bờm lửa, râu cong
    m.ball('#3fbf92', [0, 0.45, 0], [W, H, D], undefined, '#7fe0b4'); m.ball('#ffeec2', [0, 0.2, 0.36], [0.35, 0.18, 0.27]); m.pair('#2c8f6c', [0.11, 0.29, 0.6], [0.036, 0.028, 0.03]); smile(m, 0.17, 0.63, 0.085); m.pair('#ffffff', [0.13, 0.105, 0.6], [0.025, 0.045, 0.02]);
    m.pair('#ffcf4a', [0.24, 1.14, -0.05], [0.055, 0.46, 0.055], [0, 0, -0.28], unitCyl); m.pair('#ffcf4a', [0.38, 1.2, -0.05], [0.045, 0.24, 0.045], [0, 0, -1], unitCyl); m.pair('#ffcf4a', [0.305, 1.37, -0.05], 0.065); m.pair('#ffcf4a', [0.48, 1.26, -0.05], 0.055);
    for (let i = 0; i < 5; i++) m.cone(i % 2 ? '#ffb02e' : '#ff6a3d', [0, 1.02 - i * 0.2, -0.2 - Math.sin(i * 0.7) * 0.36], 0.16, 0.36, [-0.5 - i * 0.42, 0, 0]); for (const s of [1, -1]) m.torus('#ffcf4a', [s * 0.42, 0.13, 0.5], 0.12, 0.02, [0, s * 0.5, s > 0 ? -1.6 : 1.7], 3); blush(m, '#ff9d9a', 0.31, 0.5); eyes(m, '#c8482f', 0.27, 0.5);
  },
  ran: (m) => { // Tỵ: đầu tròn dẹt, lưỡi chẻ, bông hoa
    m.ball('#8ed14f', [0, 0.45, 0], [W, H, D], undefined, '#b6e87a'); m.ball('#f7f3c4', [0, 0.2, 0.16], [0.5, 0.25, 0.4]); m.pair('#5a9a30', [0.05, 0.34, 0.56], [0.018, 0.014, 0.02]); smile(m, 0.27, 0.565, 0.1); m.box('#f0445e', [0, 0.13, 0.62], [0.05, 0.016, 0.2], [0.35, 0, 0]); m.pair('#f0445e', [0.035, 0.085, 0.74], [0.018, 0.012, 0.06], [0.35, 0.4, 0]);
    for (const [x, y] of [[0, 0.88], [0.2, 0.82], [-0.2, 0.82]]) dab(m, '#5fae35', x, y, [0.075, 0.06], { both: false, up: 0.005 }); for (const [x, y] of [[0, 0.76], [0, 0.52], [0, 0.28]]) dab(m, '#5fae35', x, y, [0.13, 0.085], { both: false, back: true, up: 0.005 }); for (const [x, y] of [[0.26, 0.64], [0.28, 0.4]]) dab(m, '#5fae35', x, y, [0.085, 0.07], { back: true, up: 0.005 }); blush(m); eyes(m, '#d8881c', 0.29, 0.47, 1.05);
  },
  ngua: (m) => { // Ngọ: bờm kem, vệt trắng giữa trán
    m.ball('#c4733f', [0, 0.45, 0], [W * 0.96, H, D], undefined, '#d98d55'); dab(m, '#fff3dc', 0, 0.64, [0.085, 0.24], { both: false, up: 0.02 }); m.ball('#ffe2c2', [0, 0.19, 0.38], [0.31, 0.2, 0.27]); m.pair('#a5644a', [0.1, 0.25, 0.63], [0.036, 0.03, 0.03]); smile(m, 0.16, 0.645, 0.075);
    m.kind = 'cloth'; strap(m, '#1f9aa8', 0.34, 0.034, 0.34, 0.03); m.pair('#e8452f', [0.7, 0.36, 0.1], [0.05, 0.11, 0.11]); m.pair('#ffd24a', [0.735, 0.36, 0.1], [0.04, 0.055, 0.055]); m.kind = 'plain'; for (const [x, y, z, a] of [[0, 1.04, 0.2, 0.5], [0.11, 1.0, 0.24, 0.8], [-0.11, 1.0, 0.22, 0.6]]) m.ball('#fff0c8', [x, y, z], [0.11, 0.17, 0.13], [a, 0, -x * 4]); for (let i = 0; i < 6; i++) m.ball(i % 2 ? '#fff6dc' : '#f7dfa4', [(i % 2 ? 1 : -1) * 0.05, 1.04 - i * 0.19, -0.24 - Math.sin(i * 0.68) * 0.4], [0.17, 0.19, 0.17], [0.5, 0, (i % 2 ? 1 : -1) * 0.35]); blush(m, '#ff8f80', 0.29, 0.48); eyes(m, '#7a3f22', 0.29, 0.49);
  },
  de: (m) => { // Mùi: lông xù, sừng cuộn, chòm râu
    m.ball('#e6d8c2', [0, 0.45, 0], [W, H, D]); m.ball('#efe4d2', [0, 0.92, -0.02], [0.4, 0.25, 0.36]); m.ball('#ffd9c4', [0, 0.22, 0.42], [0.2, 0.14, 0.17]); m.ball('#e88a92', [0, 0.29, 0.59], [0.06, 0.04, 0.03]); smile(m, 0.21, 0.585, 0.05, true); m.cone('#fff1d6', [0, -0.06, 0.42], 0.11, 0.3, [2.9, 0, 0]);
    for (const s of [1, -1]) { m.torus('#d6a866', [s * 0.58, 0.88, -0.12], 0.19, 0.085, [0, s * 0.9, 0], 4.9); m.kind = 'metal'; m.torus('#d9a441', [s * 0.265, 0.43, 0.565], 0.215, 0.02, [0, s * 0.46, 0]); m.kind = 'plain'; } m.kind = 'metal'; m.torus('#d9a441', [0, 0.46, 0.625], 0.06, 0.018, [0, 0, 0], Math.PI); m.kind = 'plain'; for (const [x, y] of [[0, 0.7], [0.3, 0.62], [0.17, 0.4], [0, 0.22]]) dab(m, '#f4ead9', x, y, [0.19, 0.17], { t: 0.12, up: 0.02, back: true }); blush(m); eyes(m, '#4f8fc0');
  },
  khi: (m) => { // Thân: mặt hình trái tim, tai to
    m.ball('#a9693e', [0, 0.45, 0], [W, H, D], undefined, '#bd7d4e'); dab(m, '#ffdcb8', 0.22, 0.48, [0.24, 0.245], { t: 0.06, up: 0.005 }); m.ball('#ffdcb8', [0, 0.23, 0.33], [0.36, 0.21, 0.25]);
    m.pair('#8a5030', [0.035, 0.31, 0.57], [0.018, 0.014, 0.02]); smile(m, 0.24, 0.575, 0.11); m.kind = 'metal'; strap(m, '#ffcf4a', 0.78, 0.045, 0.1, 0.07); for (const s of [-1, 1]) m.torus('#ffcf4a', [s * 0.075, 0.86, 0.52], 0.07, 0.026, [-0.5, 0, s > 0 ? -1.2 : 1.2], 4.4); m.ball('#e8352c', [0, 0.8, 0.54], 0.045); m.kind = 'plain'; m.cone('#8f5530', [0.03, 1.08, 0], 0.11, 0.26, [0.3, 0, -0.35]); m.cone('#8f5530', [-0.05, 1.05, 0], 0.09, 0.2, [0.3, 0, 0.4]); blush(m, '#ff9a90', 0.27, 0.41); eyes(m, '#8a4a20', 0.24, 0.48, 0.95, 0.05);
  },
  ga: (m) => { // Dậu: gà Đông Tảo
    m.ball('#ffb648', [0, 0.45, 0], [W, H, D], undefined, '#ffd27a'); for (const [i, c] of ['#ffd27a', '#f0862e', '#e2603a'].entries()) for (const x of i % 2 ? [-0.24, 0, 0.24] : [-0.13, 0.13, 0.36, -0.36]) m.ball(c, [x, 0.42 - i * 0.12, -0.5 - i * 0.015], [0.13, 0.2, 0.06], [0.25, 0, x * 0.8]); m.cone('#ff7a1f', [0, 0.33, 0.66], 0.15, 0.32, [Math.PI / 2, 0, 0], 14); m.pair('#ee3b35', [0.055, 0.14, 0.52], [0.06, 0.1, 0.05]); m.pair('#ff9d3a', [0.68, 0.4, -0.05], [0.08, 0.17, 0.2], [0, 0, 0.3]); blush(m, '#ff7f78', 0.28, 0.43); eyes(m, '#8a4a1c', 0.27, 0.47);
  },
  cho: (m) => { // Tuất: tai cụp, lè lưỡi
    m.ball('#f0b45c', [0, 0.45, 0], [W, H, D], undefined, '#f8c97c'); dab(m, '#fff6e6', 0, 0.66, [0.1, 0.24], { both: false, up: 0.01 }); m.pair('#fff8ee', [0.11, 0.22, 0.42], [0.18, 0.14, 0.16]); m.ball('#3a2430', [0, 0.34, 0.57], [0.085, 0.06, 0.055]); smile(m, 0.23, 0.595, 0.065, true); m.ball('#ff7f92', [0, 0.11, 0.55], [0.06, 0.085, 0.03]); dab(m, '#c9853a', 0.24, 0.7, [0.06, 0.035], { up: 0.035, rz: 0.2 }); m.kind = 'cloth'; m.fur = 0; m.add(new THREE.SphereGeometry(1, 30, 10, 0, Math.PI * 2, 0, 1.02), '#d8432f', { p: [0, 0.45, -0.03], s: [W + 0.09, H + 0.1, D + 0.1], r: [-0.14, 0, 0] }); m.ball('#ffffff', [0, 1.1, -0.1], [0.06, 0.035, 0.06]); m.ball('#b8321f', [0, 0.72, -0.62], [0.36, 0.045, 0.27], [0.35, 0, 0]); m.kind = 'plain'; /* mũ lưỡi trai đội ngược */ blush(m, '#ff9a8c'); eyes(m, '#7a4320');
  },
  heo: (m) => { // Hợi: mũi to tròn, tai gập
    m.ball('#ffb3c1', [0, 0.45, 0], [W * 1.03, H, D], undefined, '#ffc9d3'); m.cyl('#ff8fa6', [0, 0.29, 0.57], 0.17, 0.19, 0.16, [Math.PI / 2, 0, 0], 22); m.pair('#c9546e', [0.06, 0.29, 0.65], [0.032, 0.048, 0.02]); smile(m, 0.13, 0.5, 0.09);
    for (const [x, y, s] of [[0.17, 0.62, 0.15], [-0.22, 0.36, 0.11]]) dab(m, '#f58fa6', x, y, [s, s * 0.85], { both: false, back: true, up: -0.005 }); m.ball('#7cc860', [0.03, 1.08, 0], [0.14, 0.05, 0.08], [0, 0, 0.5]); m.ball('#7cc860', [-0.12, 1.07, 0], [0.12, 0.045, 0.07], [0, 0, -0.5]); m.cyl('#5f9a3a', [-0.04, 1.03, 0], 0.02, 0.025, 0.12); blush(m, '#ff7f9a', 0.26, 0.47); eyes(m, '#8a3f5a', 0.29, 0.47);
  },
};
/** Cách đặt bánh và chỗ ngồi: [khoảng cách ngang, z bánh trước, z bánh sau, cỡ trước, cỡ sau, bề dày] */
interface Rig { bike?: boolean; lift?: number; w: [number, number, number, number, number, number] }
const CAR: Rig = { w: [0.86, 0.86, -0.82, 1, 1, 1] };
const RIG: Partial<Record<KartId, Rig>> = {
  cacom: { w: [0.84, 0.92, -0.86, 0.85, 1.05, 1] }, saigon: { w: [0.8, 1.08, -1.0, 0.95, 0.95, 0.8] }, cua: { w: [0.95, 1.0, -0.95, 0.95, 1.3, 1.1] }, rali: { w: [0.8, 0.98, -0.95, 0.98, 0.98, 0.85] }, voi: { lift: 0.55, w: [1.0, 0.95, -0.95, 1.65, 1.65, 1.35] },
  nguasat: { bike: true, w: [0.03, 1.15, -1.0, 1.2, 1.2, 0.5] }, com: { bike: true, w: [0.03, 1.15, -0.95, 0.85, 0.85, 0.55] }, catlua: { bike: true, w: [0.05, 1.15, -1.0, 1.1, 1.15, 0.7] }, caocao: { bike: true, w: [0.02, 1.22, -1.02, 1.28, 1.15, 0.45] },
};
/** 16 kiểu xe: ô tô dùng chung gầm, ghế, vô lăng; mô tô dùng chung càng và ghi đông */
function kartGeo(id: KartId) {
  const m = new Mesher(); m.ao = true; const K = '#2b2d35', bike = RIG[id]?.bike; if (!bike) m.rbox(K, [0, 0.26, 0], [1.6, 0.16, 2.3], 0.07);
  const seat = (c: string) => m.rbox(c, [0, 0.82, -0.66], [0.95, 0.85, 0.2], 0.1, [-0.15, 0, 0]), lamp = (x: number, y: number, z: number, r = 0.13) => m.pair('#fff3b0', [x, y, z], [r, r, r * 0.6]), pipe = (c: string, x = 0.36, y = 0.56) => m.pair(c, [x, y, -1.36], [0.13, 0.5, 0.13], [HP, 0, 0], unitCyl);
  const fork = (c: string) => { m.pair(c, [0.17, 0.79, 0.8], [0.045, 0.98, 0.045], [-0.85, 0, 0], unitCyl); m.cyl(c, [0, 1.1, 0.42], 0.04, 0.04, 0.8, [0, 0, HP]); m.pair(K, [0.42, 1.1, 0.4], [0.06, 0.2, 0.06], [0, 0, HP], unitCyl); m.pair(K, [0.15, 0.42, -0.6], [0.04, 0.9, 0.04], [HP, 0, 0], unitCyl); m.rbox(K, [0, 0.36, 0.2], [0.7, 0.07, 0.14], 0.03); }, lampOne = (y: number, z: number) => { m.cyl('#dfe4ea', [0, y, z], 0.15, 0.12, 0.14, [HP, 0, 0]); m.ball('#fff3b0', [0, y, z + 0.07], [0.13, 0.13, 0.06]); }, mud = (c: string) => { m.add(new THREE.CylinderGeometry(0.56, 0.56, 0.26, 16, 1, false, -0.9, 1.9).rotateZ(HP), c, { p: [0, 0.48, -1.0], r: [-0.3, 0, 0] }); };
  if (!bike) m.cyl(K, [0, 0.9, 0.52], 0.04, 0.04, 0.5, [-0.9, 0, 0]);
  if (id === 'guoc') { // Chiếc guốc gỗ quai đỏ
    m.rbox('#c98b4e', [0, 0.42, 0.05], [1.3, 0.34, 2.7], 0.16); m.ball('#d99e60', [0, 0.44, 1.3], [0.66, 0.2, 0.5]); m.rbox('#a86c36', [0, 0.3, -1.05], [1.2, 0.36, 0.6], 0.1); m.torus('#d9342c', [0, 0.42, 1.02], 0.58, 0.13, [0.25, 0, 0], Math.PI); m.ball('#ffd24a', [0, 1.0, 1.16], 0.14); for (let i = 0; i < 5; i++) m.ball('#ffd24a', [Math.sin(i * 1.257) * 0.18, 1.0 + Math.cos(i * 1.257) * 0.18, 1.14], 0.09); seat('#d9342c'); lamp(0.42, 0.46, 1.68); pipe('#8a5a2a');
  } else if (id === 'dua') { // Nửa quả dưa hấu
    m.ball('#2f8a3e', [0, 0.52, 0.05], [0.98, 0.42, 1.68]); for (let i = -2; i <= 2; i++) m.ball('#1c5e2c', [i * 0.36, 0.5, 0.05], [0.07, 0.43, 1.7 - Math.abs(i) * 0.16]); m.ball('#f3f7d8', [0, 0.64, 0.05], [0.92, 0.33, 1.6]); m.ball('#ef4056', [0, 0.69, 0.05], [0.82, 0.31, 1.48]); for (const [x, z] of [[0.3, 1.0], [-0.28, 1.1], [0, 0.85], [0.42, 0.62], [-0.45, 0.66], [0.35, -1.0], [-0.3, -1.1]]) m.ball('#2a1712', [x, 0.93 - Math.abs(z) * 0.07, z], [0.05, 0.03, 0.09]); seat('#2f8a3e'); lamp(0.38, 0.56, 1.52); m.torus('#5a8f3a', [0, 0.72, -1.72], 0.2, 0.05, [0, HP, 0], 4);
  } else if (id === 'ghe') { // Chiếc ghe mũi cong
    m.ball('#8a5230', [0, 0.46, 0.05], [0.88, 0.36, 1.72]); m.rbox('#b9763f', [0, 0.62, 0], [1.28, 0.12, 2.2], 0.05); m.cone('#8a5230', [0, 0.82, 1.72], 0.26, 0.95, [0.75, 0, 0]); m.cone('#8a5230', [0, 0.78, -1.62], 0.24, 0.8, [-0.75, 0, 0]); m.pair('#ffffff', [0.6, 0.6, 1.12], [0.08, 0.16, 0.2]); m.pair('#1c1c22', [0.67, 0.6, 1.16], [0.05, 0.09, 0.1]); m.pair('#e0452e', [0.84, 0.62, 0], [0.07, 0.07, 1.1]); m.cyl('#d8b070', [0.98, 0.9, -0.4], 0.04, 0.04, 2.3, [1.25, 0, 0]); m.rbox('#d8b070', [0.98, 0.56, 0.78], [0.08, 0.3, 0.5], 0.04, [0.3, 0, 0]); seat('#5f3a22');
  } else if (id === 'xichlo') { // Khoang trước có mái che
    m.rbox('#1d7f8c', [0, 0.5, 0.95], [1.3, 0.5, 0.95], 0.2); m.rbox('#e8505b', [0, 0.78, 0.9], [1.05, 0.16, 0.7], 0.08); m.torus('#f1c550', [0, 0.52, 1.44], 0.42, 0.05); m.rbox('#1d7f8c', [0, 0.42, -0.3], [0.95, 0.3, 1.6], 0.12); for (const x of [-0.68, 0.68]) { m.cyl('#d5dae0', [x, 1.62, -0.98], 0.045, 0.045, 2.34, undefined, 8); m.torus('#d5dae0', [x, 0.62, 0.85], 0.5, 0.05, [0, HP, 0], Math.PI); } m.add(new THREE.CylinderGeometry(0.92, 0.92, 1.5, 18, 1, false, 0, Math.PI).rotateZ(HP), '#e8505b', { p: [0, 2.74, -0.95], s: [1, 0.36, 0.78] }, '#ffb06a'); m.rbox('#f6e2b0', [0, 2.74, -0.95], [1.56, 0.08, 1.42], 0.03); seat('#1d7f8c'); lamp(0.45, 0.62, 1.46);
  } else if (id === 'congnong') { // Đầu máy và ống khói
    m.rbox('#d9541e', [0, 0.66, 1.05], [0.95, 0.72, 1.15], 0.12); m.rbox('#ffc23d', [0, 0.45, -0.35], [1.35, 0.32, 1.7], 0.1); for (let i = 0; i < 5; i++) m.box('#3a2a22', [0, 0.46 + i * 0.11, 1.64], [0.7, 0.05, 0.05]); m.cyl('#3a3d45', [0.32, 1.35, 1.25], 0.08, 0.1, 0.9); m.cyl('#3a3d45', [0.32, 1.82, 1.25], 0.13, 0.1, 0.12); m.pair('#ffc23d', [0.86, 0.88, -0.82], [0.27, 0.07, 0.52]); m.pair('#d9541e', [0.84, 0.86, 0.86], [0.24, 0.06, 0.48]); m.rbox('#8a3a16', [0, 0.72, -1.22], [1.3, 0.4, 0.5], 0.08); seat(K); lamp(0.33, 0.9, 1.63, 0.15);
  } else if (id === 'phao') { // Bó ống tre gắn cánh
    for (const [x, y, r] of [[-0.42, 0.45, 0.3], [0.42, 0.45, 0.3], [0, 0.5, 0.36]]) { m.cyl('#8fb84a', [x, y, 0], r, r, 3, [HP, 0, 0], 16); for (const z of [-1, 0.1, 1.1]) m.torus('#5f8a2c', [x, y, z], r, 0.035); m.cone('#e0352b', [x, y, 1.75], r, 0.6, [HP, 0, 0], 16); m.cyl('#2d2a28', [x, y, -1.52], r * 0.75, r * 0.95, 0.14, [HP, 0, 0], 16); } m.pair('#e0352b', [0.62, 0.95, -1.15], [0.05, 0.42, 0.36], [-0.5, 0, 0]); m.rbox('#ffd24a', [0, 0.5, 0.62], [1.5, 0.12, 0.14], 0.05); m.rbox('#ffd24a', [0, 0.5, -0.62], [1.5, 0.12, 0.14], 0.05); seat('#e0352b');
  } else if (id === 'chuon') { // Chuồn chuồn tre bốn cánh
    m.ball('#1fa6a0', [0, 0.52, 0.75], [0.62, 0.34, 0.95]); m.pair('#e8504a', [0.34, 0.72, 1.4], [0.27, 0.27, 0.25]); m.pair('#ffffff', [0.42, 0.84, 1.58], 0.07); m.rbox('#17857f', [0, 0.44, -0.2], [1.05, 0.28, 1.7], 0.12); for (let i = 0; i < 5; i++) m.ball(i % 2 ? '#f2c84b' : '#1fa6a0', [0, 0.52 + i * 0.07, -1.05 - i * 0.24], 0.23 - i * 0.022); m.pair('#c9f2ee', [1.12, 0.86, 0.62], [0.72, 0.03, 0.24], [0, 0.25, 0.22]); m.pair('#a5e4de', [1.08, 0.82, 0.02], [0.66, 0.03, 0.22], [0, -0.2, 0.18]); seat('#17857f');
  } else if (id === 'cacom') { // Go-kart hình con cá
    m.ball('#17a2a8', [0, 0.42, 1.05], [0.62, 0.26, 0.85], undefined, '#7fe0d8'); m.pair('#ffffff', [0.38, 0.56, 1.42], [0.13, 0.13, 0.12]); m.pair('#1c1c22', [0.44, 0.58, 1.5], 0.07); m.rbox('#f7f1e2', [0, 0.32, 1.72], [1.5, 0.14, 0.16], 0.06); m.pair('#f7f1e2', [0.72, 0.42, 0], [0.24, 0.2, 0.58]); m.pair('#ff8a3c', [0.93, 0.44, 0.02], [0.05, 0.1, 0.4]); m.cone('#17a2a8', [0, 0.95, -1.35], 0.36, 0.75, [-0.7, 0, 0], 4); m.rbox('#3d4350', [0, 0.52, -1.08], [0.9, 0.36, 0.42], 0.08); seat('#ff8a3c'); pipe('#c9ced6', 0.32, 0.62);
  } else if (id === 'saigon') { // Mui trần hai tông màu, viền crôm
    m.rbox('#3f8f86', [0, 0.5, 0.05], [1.45, 0.42, 3.3], 0.2); m.rbox('#fbf1d9', [0, 0.7, 1.05], [1.25, 0.2, 1.2], 0.1); m.rbox('#fbf1d9', [0, 0.7, -1.25], [1.25, 0.2, 0.85], 0.1); m.rbox('#dfe4ea', [0, 0.4, 1.72], [1.55, 0.16, 0.18], 0.07); m.rbox('#dfe4ea', [0, 0.4, -1.62], [1.55, 0.16, 0.18], 0.07); for (let i = -3; i <= 3; i++) m.box('#dfe4ea', [i * 0.12, 0.58, 1.71], [0.05, 0.17, 0.05]); m.pair('#3f8f86', [0.58, 0.68, 1.42], [0.2, 0.19, 0.3]); lamp(0.58, 0.68, 1.68, 0.15); m.pair('#dfe4ea', [0.73, 0.52, 0], [0.03, 0.04, 1.35]); m.add(BALL, '#bfe6ee', { p: [0, 0.98, 0.78], s: [0.6, 0.26, 0.05], r: [-0.45, 0, 0] }); m.torus('#23242b', [0, 0.62, -1.68], 0.24, 0.09); seat('#a8452f');
  } else if (id === 'cua') { // Buggy khung ống có hai càng cua
    m.ball('#e8622c', [0, 0.46, 0.95], [0.66, 0.24, 0.72], undefined, '#ff9a55'); m.pair('#e8622c', [0.24, 0.82, 1.28], [0.04, 0.2, 0.04]); m.pair('#ffffff', [0.24, 1.02, 1.3], 0.12); m.pair('#1c1c22', [0.24, 1.03, 1.4], 0.06); m.pair('#e8622c', [0.6, 0.5, 1.6], [0.17, 0.12, 0.2]); m.pair('#c94a1c', [0.52, 0.52, 1.86], [0.06, 0.08, 0.2], [0, -0.35, 0]); m.pair('#c94a1c', [0.72, 0.52, 1.84], [0.06, 0.08, 0.22], [0, 0.1, 0]); m.pair('#f3e3c0', [0.66, 1.2, -1.12], [0.05, 1.5, 0.05], [0.12, 0, 0], unitCyl); m.cyl('#f3e3c0', [0, 1.95, -1.03], 0.05, 0.05, 1.36, [0, 0, HP]); m.pair('#f3e3c0', [0.68, 0.62, -0.1], [0.05, 1.7, 0.05], [HP, 0, 0], unitCyl); m.rbox('#4a4f5c', [0, 0.58, -1.2], [0.8, 0.42, 0.5], 0.08); m.pair('#ffe48a', [0.3, 2.06, -1.0], [0.12, 0.12, 0.08]); seat('#8a3216');
  } else if (id === 'rali') { // Xe rali nhiều đèn, cánh gió sau
    m.rbox('#3b4a9c', [0, 0.5, 0.05], [1.42, 0.42, 3.1], 0.14); m.rbox('#eef0f7', [0, 0.72, 1.0], [1.3, 0.14, 1.15], 0.07, [0.08, 0, 0]); m.rbox('#f0b429', [0, 0.8, 1.0], [0.3, 0.05, 1.12], 0.02, [0.08, 0, 0]); m.rbox('#eef0f7', [0, 0.72, -1.2], [1.3, 0.18, 0.7], 0.07); for (const x of [-0.45, -0.15, 0.15, 0.45]) { m.cyl('#23242b', [x, 0.86, 1.56], 0.15, 0.15, 0.1, [HP, 0, 0]); m.ball('#fff3b0', [x, 0.86, 1.62], [0.12, 0.12, 0.05]); } m.rbox(K, [0, 0.36, 1.62], [1.35, 0.16, 0.16], 0.05); m.pair(K, [0.5, 1.0, -1.42], [0.04, 0.26, 0.1]); m.rbox('#f0b429', [0, 1.26, -1.46], [1.55, 0.08, 0.42], 0.04, [0.15, 0, 0]); m.pair('#f0b429', [0.72, 0.5, 0], [0.03, 0.08, 0.8]); seat('#f0b429'); pipe('#c9ced6', 0.4, 0.36);
  } else if (id === 'voi') { // Xe bánh khủng đầu voi
    m.rbox('#7f86a6', [0, 0.52, 0.05], [1.3, 0.44, 2.7], 0.18); m.ball('#8f96b8', [0, 0.72, 1.15], [0.62, 0.44, 0.62]); m.pair('#a9afcd', [0.74, 0.8, 0.92], [0.36, 0.36, 0.07], [0, 0.5, 0]); m.pair('#e9a5ad', [0.76, 0.79, 0.98], [0.24, 0.25, 0.05], [0, 0.5, 0]); m.torus('#8f96b8', [0, 0.58, 1.95], 0.3, 0.13, [0, HP, 0], 4); m.pair('#fff6e0', [0.3, 0.5, 1.8], [0.07, 0.07, 0.26], [-0.3, 0, 0]); m.pair('#ffffff', [0.3, 0.92, 1.62], 0.12); m.pair('#1c1c22', [0.31, 0.93, 1.71], 0.07); m.rbox('#d8432f', [0, 0.78, -0.95], [1.36, 0.12, 0.95], 0.05); m.rbox('#ffcf4a', [0, 0.72, -0.95], [1.4, 0.06, 1], 0.02); m.pair(K, [0.5, 0.2, 0.86], [0.09, 0.6, 0.09], [0, 0, 0.5], unitCyl); m.pair(K, [0.5, 0.2, -0.82], [0.09, 0.6, 0.09], [0, 0, 0.5], unitCyl); seat('#d8432f');
  } else if (id === 'nguasat') { // Mô tô cổ lấy ý ngựa sắt Thánh Gióng
    fork('#c9ced6'); m.ball('#3c4254', [0, 0.78, 0.38], [0.25, 0.2, 0.46], undefined, '#6d7690'); m.rbox('#d9a441', [0, 0.62, -0.42], [0.42, 0.14, 0.85], 0.06); m.rbox('#7a828f', [0, 0.42, 0.1], [0.36, 0.36, 0.5], 0.06); for (let i = 0; i < 4; i++) m.box('#c9ced6', [0, 0.32 + i * 0.09, 0.1], [0.44, 0.03, 0.56]); m.ball('#3c4254', [0, 1.2, 0.86], [0.17, 0.2, 0.26]); m.ball('#3c4254', [0, 1.12, 1.1], [0.12, 0.12, 0.2]); m.pair('#d9a441', [0.09, 1.42, 0.74], [0.04, 0.1, 0.04]); for (let i = 0; i < 4; i++) m.ball('#d9342c', [0, 1.36 - i * 0.07, 0.68 - i * 0.07], [0.05, 0.12, 0.09]); lampOne(0.92, 1.12); mud('#d9a441'); m.pair('#c9ced6', [0.27, 0.3, -0.75], [0.07, 1.0, 0.07], [HP, 0, 0], unitCyl);
  } else if (id === 'com') { // Xe ga màu cốm
    fork('#dfe4ea'); m.rbox('#9ccf6b', [0, 0.72, 0.72], [0.62, 0.8, 0.12], 0.06, [-0.35, 0, 0]); m.rbox('#e9dcc0', [0, 0.28, 0.2], [0.6, 0.1, 0.85], 0.04); m.ball('#9ccf6b', [0, 0.5, -0.72], [0.36, 0.3, 0.66], undefined, '#c5e89a'); m.rbox('#8a5a34', [0, 0.74, -0.5], [0.44, 0.12, 0.85], 0.06); m.ball('#9ccf6b', [0, 1.14, 0.54], [0.22, 0.15, 0.17]); lampOne(1.14, 0.69); m.ball('#9ccf6b', [0, 0.62, 1.16], [0.17, 0.12, 0.42]); m.rbox('#d9b26a', [0, 0.98, -1.22], [0.5, 0.36, 0.4], 0.05); m.rbox('#5f9a4a', [0, 1.18, -1.22], [0.54, 0.06, 0.44], 0.03); m.pair('#dfe4ea', [0.4, 1.36, 0.46], [0.1, 0.08, 0.03]); m.pair('#2b2d35', [0.36, 1.22, 0.44], [0.02, 0.26, 0.02], [0, 0, -0.25], unitCyl);
  } else if (id === 'catlua') { // Mô tô đua dáng chim cắt
    fork('#2b2d35'); m.ball('#5a2f9a', [0, 0.82, 0.86], [0.3, 0.32, 0.56], undefined, '#8a55d0'); m.cone('#ffb02e', [0, 0.78, 1.5], 0.13, 0.36, [HP, 0, 0]); m.pair('#ffe14a', [0.19, 0.93, 1.2], [0.05, 0.06, 0.12]); m.add(BALL, '#bfe0f5', { p: [0, 1.14, 0.8], s: [0.17, 0.17, 0.2], r: [-0.5, 0, 0] }); m.pair('#ff7a2a', [0.26, 0.52, 0.3], [0.07, 0.28, 0.55], [-0.3, 0, 0]); m.ball('#5a2f9a', [0, 0.66, -0.05], [0.26, 0.2, 0.7]); m.rbox(K, [0, 0.72, -0.55], [0.36, 0.1, 0.6], 0.04); for (const x of [-0.13, 0, 0.13]) m.cone(x ? '#ff7a2a' : '#ffb02e', [x, 0.92, -1.2], 0.1, 0.8, [-1.15, 0, 0]); m.pair('#c9ced6', [0.24, 0.42, -0.95], [0.08, 0.7, 0.08], [1.35, 0, 0], unitCyl);
  } else { // Cào cào: xe địa hình hình châu chấu
    fork('#e8b72c'); m.ball('#5fae35', [0, 0.78, 0.42], [0.2, 0.17, 0.5], undefined, '#a4dc58'); m.ball('#5fae35', [0, 1.02, 0.98], [0.2, 0.2, 0.26]); m.pair('#d8402e', [0.15, 1.1, 1.1], [0.09, 0.11, 0.1]); m.pair('#3d6b22', [0.12, 1.36, 1.18], [0.02, 0.28, 0.02], [0.6, 0, -0.3]); m.rbox('#a4dc58', [0, 0.98, 1.36], [0.24, 0.05, 0.62], 0.02, [0.1, 0, 0]); m.rbox('#3a2f2a', [0, 0.74, -0.42], [0.3, 0.12, 1], 0.05); m.rbox('#a4dc58', [0, 0.86, -1.18], [0.22, 0.05, 0.75], 0.02, [0.3, 0, 0]); m.pair('#5fae35', [0.27, 0.72, -0.72], [0.07, 0.11, 0.5], [0.7, 0, 0]); m.pair('#3d6b22', [0.28, 0.66, -1.12], [0.05, 0.05, 0.4], [-0.7, 0, 0]); m.rbox('#6a7280', [0, 0.45, 0.08], [0.32, 0.34, 0.42], 0.06);
  }
  if (bike) m.ball('#e33b3b', [0, 0.72, -1.05], [0.1, 0.07, 0.06]); else m.pair('#e33b3b', [0.55, 0.5, -1.2], [0.1, 0.08, 0.05]); return m.build();
}
function bodyGeo(id: CharId) {
  const m = new Mesher(), [b, belly, scarf] = BODY[id]; m.kind = 'plain'; m.ao = true; m.fur = FUR[id] * 0.8; m.bald = COVER[id];
  if (id === 'ran') { // Thân cuộn vòng, chóp đuôi giữ tay lái
    for (const [y, R] of [[0.68, 0.36], [0.92, 0.27]]) { m.torus(b, [0, y, -0.18], R, 0.17, [Math.PI / 2, 0, 0]); m.torus('#5fae35', [0, y + 0.1, -0.18], R, 0.09, [Math.PI / 2, 0, 0]); } m.cyl(b, [0, 1.18, -0.16], 0.2, 0.26, 0.5, undefined, 18); m.ball(belly, [0, 1.12, 0.0], [0.15, 0.26, 0.1]);
  } else { m.ball(b, [0, 0.98, -0.2], [0.42, 0.46, 0.37]); m.ball(belly, [0, 0.94, 0.0], [0.31, 0.37, 0.22]); }
  m.fur = 0; outfit(m, id); m.kind = 'cloth';
  m.torus(scarf, [0, 1.36, -0.14], 0.3, 0.085, [Math.PI / 2, 0, 0]); m.ball(scarf, [0.14, 1.25, 0.2], [0.075, 0.13, 0.05], [0, 0, 0.35]); m.ball(scarf, [0.04, 1.31, 0.19], 0.07);
  return m.build();
}
/** Đuôi tách riêng để vẫy, gốc xoay ở lưng */
const TAIL: [number, number, number] = [0, 0.95, -0.56];
function tailGeo(id: CharId) {
  const m = new Mesher(), [b] = BODY[id]; m.kind = 'plain'; const at = (t: number): [number, number, number] => [0.12 + Math.sin(t * 2.6) * 0.22, 0.85 + t * 0.62, -0.58 - Math.sin(t * 2.4) * 0.28], tail = (c: string, n: number, tip = c, r = 0.09) => { for (let i = 0; i < n; i++) m.ball(i > n - 3 ? tip : c, at(i / (n - 1)), r); };
  if (id === 'chuot') tail('#ffb9c4', 9, '#ffb9c4', 0.045); if (id === 'ho') for (let i = 0; i < 8; i++) m.ball(i % 2 ? INK : b, at(i / 7), 0.095); if (id === 'meo') tail(b, 8, '#fff8ee'); if (id === 'khi') tail(b, 10, '#8f5530', 0.065); if (id === 'trau') tail(b, 7, '#3a3440', 0.06);
  if (id === 'ngua') for (let i = 0; i < 5; i++) m.ball('#fff0c8', [0, 1.02 - i * 0.07, -0.6 - i * 0.09], [0.13, 0.16, 0.13]); if (id === 'de') m.ball('#efe4d2', [0, 0.98, -0.62], 0.16); if (id === 'cho') m.torus(b, [0, 1.12, -0.62], 0.16, 0.085, [0, 1.57, 0], 4.4); if (id === 'heo') m.torus('#ff8fa6', [0, 1.0, -0.62], 0.08, 0.03, [0, 0.9, 0]);
  if (id === 'rong') { m.cone(b, [0, 0.82, -0.85], 0.17, 0.75, [-1.35, 0, 0]); m.cone('#ff8a3d', [0, 0.92, -1.2], 0.1, 0.26, [-1.0, 0, 0]); } if (id === 'ga') for (const [i, c] of ['#2f8f6a', '#2f6fb0', '#e8b02c'].entries()) for (const k of [0, 1]) m.ball(c, [(i - 1) * 0.15 + (k - 0.5) * 0.07, 1.2 + k * 0.06, -0.76 - k * 0.06], [0.065, 0.36, 0.13], [-0.55 - k * 0.15, 0, (1 - i) * 0.4]);
  return m.parts.length ? m.build().translate(-TAIL[0], -TAIL[1], -TAIL[2]) : null;
}
/** Vô lăng, quay quanh tâm */
const rimGeo = () => { const m = new Mesher(); m.ao = true; m.kind = 'rubber'; m.torus('#17181d', [0, 0, 0], 0.235, 0.05); m.kind = 'metal'; for (const a of [0.45, Math.PI - 0.45, -HP]) m.box('#aeb5c0', [Math.cos(a) * 0.11, Math.sin(a) * 0.11, -0.01], [0.2, 0.045, 0.03], [0, 0, a]); m.kind = 'gloss'; m.ball('#ffc83a', [0, 0, 0.005], [0.07, 0.07, 0.04]); return m.build(); };
/** Lốp bo tròn vạch trắng, mâm năm chấu */
const wheel = (() => {
  const m = new Mesher(), ring = (c: string, l: [number, number][], n = 20) => m.add(new THREE.LatheGeometry(l.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-HP), c); m.kind = 'rubber'; ring('#26272e', [[0.25, -0.18], [0.33, -0.19], [0.38, -0.15], [0.4, -0.07], [0.4, 0.07], [0.38, 0.15], [0.33, 0.19], [0.25, 0.18]]); m.kind = 'plain'; ring('#f4f1e8', [[0.275, 0.187], [0.315, 0.194]]); ring('#f4f1e8', [[0.315, -0.194], [0.275, -0.187]]);
  m.kind = 'metal'; m.cyl('#8f96a3', [0, 0, 0], 0.255, 0.255, 0.3, [0, 0, HP], 18); m.kind = 'gloss'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; m.box('#fbf6e6', [0, Math.cos(a) * 0.14, Math.sin(a) * 0.14], [0.35, 0.22, 0.075], [a, 0, 0]); } m.cyl('#e8452f', [0, 0, 0], 0.075, 0.075, 0.4, [0, 0, HP], 12); return m.build();
})();
const hatGeo = leafHat();
/** Biển số sau xe: một tấm ảnh chung, mỗi con giáp một ô */
const ZODIAC: Record<CharId, string> = { chuot: 'TÝ', trau: 'SỬU', ho: 'DẦN', meo: 'MÃO', rong: 'THÌN', ran: 'TỴ', ngua: 'NGỌ', de: 'MÙI', khi: 'THÂN', ga: 'DẬU', cho: 'TUẤT', heo: 'HỢI' };
let plateMat: THREE.MeshStandardMaterial | null = null;
function plates() {
  if (plateMat) return plateMat; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  Object.values(ZODIAC).forEach((z, i) => { const x = (i % 4) * 256, y = (i >> 2) * 160; g.fillStyle = '#23242b'; g.fillRect(x, y, 256, 160); g.fillStyle = '#fffdf2'; g.beginPath(); g.roundRect(x + 9, y + 9, 238, 142, 20); g.fill(); g.strokeStyle = g.fillStyle = '#23242b'; g.lineWidth = 5; g.beginPath(); g.roundRect(x + 18, y + 18, 220, 124, 14); g.stroke(); g.font = '800 58px "Baloo 2",sans-serif'; g.fillText(`59-${z}`, x + 128, y + 55, 200); g.font = '800 66px "Baloo 2",sans-serif'; g.fillText(`${String(i + 1).padStart(3, '0')}.27`, x + 128, y + 111, 200); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (plateMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
}
function plateGeo(id: CharId, kart: KartId, body: THREE.BufferGeometry) {
  const P = body.attributes.position, bike = !!RIG[kart]?.bike, y = !bike ? 0.5 : kart === 'com' ? 0.62 : 0.86, r = RIG[kart]?.w ?? CAR.w; let z = bike ? r[2] - 0.38 * r[4] : -0.9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < (bike ? 0.3 : 0.75) && Math.abs(P.getY(i) - y) < 0.2) z = Math.min(z, P.getZ(i));
  const i = Object.keys(ZODIAC).indexOf(id), w = bike ? 0.44 : 0.6, g = new THREE.PlaneGeometry(w, w * 0.625).rotateY(Math.PI).translate(0, y, z - 0.025), U = g.attributes.uv; for (let k = 0; k < 4; k++) U.setXY(k, ((i % 4) + U.getX(k)) / 4, 1 - (((i >> 2) + 1 - U.getY(k)) * 160) / 512); return g;
}
const faces = new Map<CharId, Face>(), cache = new Map<string, THREE.BufferGeometry>(), furs = new Map<string, THREE.BufferGeometry[]>();
const fur = (k: string, src: THREE.BufferGeometry) => { let l = furs.get(k); if (!l) furs.set(k, (l = furry(src))); const o = new THREE.Mesh(l[0], furMat); o.userData.fur = l; return o; };
const geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
/** Phần con thú, tách khỏi xe */
export interface Driver {
  build: readonly number[]; body: THREE.Mesh; head: THREE.Mesh; eyes: THREE.Mesh; arms: [THREE.Object3D, THREE.Object3D]; legs: THREE.Object3D[]; ears: THREE.Mesh[]; ear: EarKind; tail: THREE.Mesh | null; ribbon: THREE.Mesh; face(m: Mood): void;
  /** Cổ so với hông: cao, sâu */ neck?: [number, number]; /** Đứng dưới đất thì nâng người bao nhiêu */ rise?: number; /** Tay chân có khuỷu, có gối */ limbs?(m: Limbs): void;
}
export interface KartView extends Driver {
  char: CharId; bike: boolean; lift: number; root: THREE.Group; tilt: THREE.Group; chassis: THREE.Mesh; wheels: THREE.Mesh[]; hat: THREE.Mesh; shadow: THREE.Mesh; rim: THREE.Mesh; furs: THREE.Mesh[];
  mood: Mood; /** Bước xuống xe: giấu xe, hiện chân */ stand(): void;
}
const shadowTex = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(0.6, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** Con thú dựng bằng khối, đặt vào chỗ ngồi */
function animal(id: CharId, tilt: THREE.Group, bike: boolean): Driver {
  const build = BUILD[id], fz = FUR[id];
  const part = (k: string, f: () => THREE.BufferGeometry, hairy = false) => { const o = new THREE.Mesh(geo(k + id, f), matte); if (hairy && fz) { const h = fur(k + id, o.geometry); h.userData.small = k[0] === 'a' || k[0] === 'r'; o.add(h); } return o; };
  const body = part('b', () => bodyGeo(id), true), head = part('h', () => { const m = new Mesher(); m.kind = 'plain'; m.ao = true; m.fur = fz; HEAD[id](m); const e = eyeOf.get(m)!; e.beak = id === 'ga'; faces.set(id, e); return m.build(); }, true), F = faces.get(id)!, look = (k: Mood) => geo(`e${k}${id}`, () => faceGeo(F, k)), eyes = new THREE.Mesh(look('ok'), paint);
  body.scale.set(build[0], build[1], build[2]); head.scale.set(build[3], build[4], build[5]).multiplyScalar(1.2); eyes.position.y = F.y; head.add(eyes); tilt.add(body, head);
  const E = EARS[id], ears = (E.kind === 'top' ? [1] : [1, -1]).map((s) => { const o = part('r' + s, () => earGeo(id, s, fz), true); o.position.set(E.at[0] * s, E.at[1], E.at[2]); head.add(o); return o; });
  const arms = [1, -1].map((s) => { const o = part('a' + s, () => armGeo(id, s, fz * 0.75), true); o.position.set(SHOULDER[0] * s, SHOULDER[1], SHOULDER[2]); body.add(o); return o; }) as unknown as [THREE.Mesh, THREE.Mesh];
  const legs = (id === 'ran' ? [0] : [1, -1]).map((s) => { const o = part('t' + s, () => legGeo(id, s)); o.position.set(HIP[0] * s * build[0], HIP[1], HIP[2]); o.visible = bike; tilt.add(o); return o; });
  const ribbon = part('s', () => ribbonGeo(id)); ribbon.position.set(...KNOT); ribbon.rotation.order = 'YXZ'; body.add(ribbon);
  let tail: THREE.Mesh | null = null; const tg = cache.get('l' + id) ?? tailGeo(id); if (tg) { cache.set('l' + id, tg); tail = new THREE.Mesh(tg, matte); tail.position.set(...TAIL); /* Ngồi ô tô thì đuôi ngắn bị lưng ghế che, giấu đi cho khỏi đâm xuyên */ tail.visible = bike || ['chuot', 'ho', 'meo', 'khi', 'trau', 'ga'].includes(id); body.add(tail); }
  return { build, body, head, eyes, arms, legs, ears, ear: E.kind, tail, ribbon, face(k) { eyes.geometry = look(k); } };
}
export function makeKart(id: CharId, kart: KartId = 'guoc'): KartView {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const chassis = new THREE.Mesh(geo('k' + kart, () => kartGeo(kart)), paint), rig = RIG[kart] ?? CAR, bike = !!rig.bike, lift = rig.lift ?? 0; chassis.position.y = lift; tilt.add(chassis);
  const rim = new THREE.Mesh(geo('rim', rimGeo), matte); rim.position.set(0, 1.05 + lift, 0.36); rim.rotation.x = -0.6; rim.visible = !bike; tilt.add(rim);
  const who: Driver = id === 'ga' && modelReady() ? dress(tilt, bike) : animal(id, tilt, bike), { eyes, legs, tail } = who;
  const plate = new THREE.Mesh(geo(`n${id}${kart}`, () => plateGeo(id, kart, chassis.geometry)), plates()); plate.userData.noCast = true; chassis.add(plate);
  const wheels = [0, 1, 2, 3].map((i) => { const [wx, zf, zr, rf, rr, wd] = rig.w, x = i % 2 ? -wx : wx, z = i < 2 ? zf : zr, R = i < 2 ? rf : rr; const w = new THREE.Mesh(wheel, matte); w.position.set(x, 0.4 * R, z); w.scale.set(wd, R, R); w.rotation.order = 'YXZ'; tilt.add(w); return w; });
  const hat = new THREE.Mesh(hatGeo, matte); hat.position.y = 3.1; hat.visible = false; root.add(hat);
  const shadow = new THREE.Mesh(plane, shadowMat); shadow.scale.set(bike ? 1.7 : 2.9 + lift, 1, 4); shadow.renderOrder = 1;
  const furs: THREE.Mesh[] = []; root.traverse((o) => { if (o.userData.fur) furs.push(o as THREE.Mesh); }); root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.receiveShadow = true; }); eyes.userData.noCast = true;
  const v: KartView = { ...who, char: id, bike, lift, root, tilt, chassis, wheels, hat, shadow, rim, furs, mood: 'ok', face(k) { if (v.mood !== k) { v.mood = k; who.face(k); } }, stand() { chassis.visible = rim.visible = false; v.lift = who.rise ?? 0; if (tail) tail.visible = true; for (const o of wheels) o.visible = false; for (const o of legs) o.visible = true; } };
  return v;
}
