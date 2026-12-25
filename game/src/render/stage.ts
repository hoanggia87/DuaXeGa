import * as THREE from 'three';
import { makeKart, type KartView } from './animals.ts';
import { Mesher, matte } from './mesher.ts';
import { Bits } from './view.ts';
import type { Shot } from './soft.ts';
import { damp } from '../sim/math.ts';
import type { CharId } from '../sim/characters.ts';
import type { KartId } from '../sim/karts.ts';

/** Bục trống đồng: mặt trống có sao nhiều cánh và các vành hoa văn */
const face = () => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = '#a9763a'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.strokeStyle = g.fillStyle = '#e9c077'; for (const r of [90, 100, 146, 156, 206, 216, 244]) { g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.beginPath(); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 26 : 84; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); for (let i = 0; i < 40; i++) { g.save(); g.rotate((i / 40) * Math.PI * 2); g.beginPath(); g.moveTo(112, -7); g.lineTo(136, 0); g.lineTo(112, 7); g.fill(); g.beginPath(); g.arc(181, 0, 8, 0, 7); g.stroke(); g.fillRect(222, -4, 16, 8); g.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
/** Nền trời chuyển màu theo người chơi, có đốm sáng mờ */
const sky = (color: string) => { const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d')!, k = new THREE.Color(color), mx = (t: string, a: number) => '#' + k.clone().lerp(new THREE.Color(t), a).getHexString(), l = g.createLinearGradient(0, 0, 0, 288); l.addColorStop(0, mx('#bfe6ff', 0.72)); l.addColorStop(0.55, mx('#fff0cf', 0.66)); l.addColorStop(1, mx('#5a4632', 0.35)); g.fillStyle = l; g.fillRect(0, 0, 512, 288); for (let i = 0; i < 26; i++) { const x = (i * 197) % 512, y = (i * 83) % 230, r = 14 + ((i * 37) % 40), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,250,225,.3)'); q.addColorStop(0.8, 'rgba(255,250,225,.16)'); q.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
interface Cell { scene: THREE.Scene; cam: THREE.PerspectiveCamera; spin: THREE.Group; key: string; view: KartView | null; pop: number }
export interface Pick { slot: number; char: CharId; kart: KartId; driverOnly: boolean; color: string; done: boolean }
export class Stage {
  cells = new Map<number, Cell>(); drum: THREE.BufferGeometry | null = null; top: THREE.Texture | null = null; t = 0;
  cell(p: Pick) {
    let c = this.cells.get(p.slot); if (c) return c;
    if (!this.drum) { const m = new Mesher(); m.cyl('#8a5a2a', [0, -0.35, 0], 2.55, 2.2, 0.7, undefined, 48, '#c18a45'); m.torus('#d9a75a', [0, -0.03, 0], 2.52, 0.09, [Math.PI / 2, 0, 0]); m.cyl('#7a4e24', [0, -1.1, 0], 2, 2.5, 0.9, undefined, 48); this.drum = m.build(); this.top = face(); }
    const scene = new THREE.Scene(), spin = new THREE.Group(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); scene.background = sky(p.color); scene.add(spin, new THREE.HemisphereLight('#ffffff', '#d8b090', 1.5)); const d = new THREE.DirectionalLight('#fff2d8', 2.6); d.position.set(4, 6, 7); scene.add(d);
    const f = new THREE.Mesh(new THREE.CircleGeometry(2.5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.top, roughness: 0.4, metalness: 0.35 })); f.position.y = 0.015; spin.add(new THREE.Mesh(this.drum, matte), f);
    c = { scene, cam, spin, key: '', view: null, pop: 0 }; this.cells.set(p.slot, c); return c;
  }
  /** Bục nhận giải: ba con đứng trên trống, hạng nhất nhảy mừng, giấy màu bay */
  pod: { scene: THREE.Scene; cam: THREE.PerspectiveCamera; key: string; v: KartView[]; g: THREE.Group; bits: Bits; wait: number; t: number } | null = null;
  podium(l: { char: CharId; color: string }[], env: THREE.Texture, aspect: number, dt: number): Shot {
    const X = [0, -2.75, 2.75], Y = [1.75, 1.15, 0.75];
    if (!this.pod) {
      const scene = new THREE.Scene(), g = new THREE.Group(), bits = new Bits(), m = new Mesher(); scene.background = sky('#ffb84a'); scene.environment = env; scene.environmentIntensity = 0.6; const d = new THREE.DirectionalLight('#fff2d8', 2.7); d.position.set(-4, 7, 8); scene.add(g, bits.mesh, d, new THREE.HemisphereLight('#ffffff', '#d8a880', 1.5)); m.ao = true;
      X.forEach((x, i) => { const c = ['#e0392c', '#2f7fd0', '#2fa35a'][i]; m.kind = 'gloss'; m.cyl(c, [x, Y[i] / 2, 0], 1.28, 1.36, Y[i], undefined, 40); m.kind = 'metal'; m.torus('#ffcf5a', [x, Y[i], 0], 1.28, 0.08, [Math.PI / 2, 0, 0]); m.torus('#ffcf5a', [x, 0.08, 0], 1.38, 0.08, [Math.PI / 2, 0, 0]); m.kind = 'plain'; m.cyl('#fff0cc', [x, Y[i], 0], 1.24, 1.24, 0.06, undefined, 40); });
      m.kind = 'wood'; m.cyl('#a8703c', [0, -0.25, 0], 6, 6.4, 0.5, undefined, 60, '#c98f54'); m.kind = 'metal'; m.torus('#ffcf5a', [0, 0, 0], 6, 0.07, [Math.PI / 2, 0, 0]);
      // Hai cột cờ và dây cờ đuôi nheo phía sau
      for (const s of [-1, 1]) { m.kind = 'wood'; m.cyl('#a5774a', [s * 5, 3.2, -2.4], 0.09, 0.13, 6.4); m.kind = 'metal'; m.ball('#ffcf5a', [s * 5, 6.5, -2.4], 0.2); } m.kind = 'cloth'; for (let i = 1; i < 14; i++) { const u = (i / 14) * 2 - 1; m.add(new THREE.ConeGeometry(0.27, 0.62, 3), ['#e8453a', '#ffc83a', '#2f9fd8', '#4cb86a', '#f07ab0'][i % 5], { p: [u * 5, 5.2 + u * u * 1, -2.4], r: [Math.PI, 0.5, 0], s: [1, 1, 0.3] }); }
      scene.add(new THREE.Mesh(m.build(), matte)); X.forEach((x, i) => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d')!; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 118px "Baloo 2",sans-serif'; q.lineWidth = 14; q.lineJoin = 'round'; q.strokeStyle = '#2a1a3a'; q.fillStyle = '#ffe9a8'; q.strokeText(`${i + 1}`, 64, 72); q.fillText(`${i + 1}`, 64, 72); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = Math.min(1, Y[i] * 0.85), p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t, transparent: true })); p.position.set(x, Y[i] / 2, 1.42); scene.add(p); });
      this.pod = { scene, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 80), key: '', v: [], g, bits, wait: 0, t: 0 };
    }
    const P = this.pod, key = l.map((q) => q.char).join(); P.scene.environment = env; if (key !== P.key || !P.v.length) { P.g.clear(); P.key = key; P.t = 0; P.v = l.map((q, i) => { const v = makeKart(q.char); v.hold('paws'); v.chassis.visible = false; v.wheels.forEach((w) => (w.visible = false)); v.feet.visible = true; v.root.scale.setScalar(i ? 1.02 : 1.16); v.root.position.set(X[i], Y[i] - 0.36, 0); P.g.add(v.root); return v; }); }
    P.t += dt; const T = P.t; P.v.forEach((v, i) => { const hop = Math.abs(Math.sin(T * (i ? 3.4 : 5) + i)) * (i ? 0.12 : 0.42), land = Math.max(0, 1 - hop * 9) * (i ? 0.04 : 0.1); v.tilt.position.y = hop; v.tilt.scale.set(1 + land, 1 - land, 1 + land); v.face(i && Math.sin(T * 0.8 + i * 2) > 0.2 ? 'ok' : 'happy'); v.eyes.scale.y = v.mood === 'ok' && (T + i) % 2.7 < 0.13 ? 0.1 : 1; v.head.rotation.z = Math.sin(T * (i ? 2 : 5) + i) * 0.12; v.root.rotation.y = 0.12 - X[i] * 0.06 + Math.sin(T * 0.9 + i) * 0.16; v.turn(Math.sin(T * 5 + i) * 0.6); if (v.tail) v.tail.rotation.y = Math.sin(T * 13) * 0.5; });
    P.wait -= dt; if (P.wait <= 0) { P.wait = 0.3; for (const s of [-1, 1]) P.bits.burst({ x: s * 4.3, y: 0, z: -1 }, 7, ['#ff5a4d', '#ffd84a', '#5fd0ff', '#8be36a', '#ff7ac0'], 2.6, 0, 0); } P.bits.step(dt);
    P.cam.aspect = aspect; P.cam.position.set(Math.sin(T * 0.25) * 0.7, 3.6, 17.5); P.cam.lookAt(0, 2.5, 0); P.cam.setViewOffset(1000, 1000, 235, 0, 1000, 1000); P.cam.aspect = aspect; P.cam.updateProjectionMatrix(); return { scene: P.scene, cam: P.cam, r: [0, 0, 1, 1] };
  }
  shots(list: Pick[], rects: Map<number, [number, number, number, number]>, env: THREE.Texture, aspect: number, dt: number): Shot[] {
    this.t += dt; const out: Shot[] = [];
    for (const p of list) {
      const r = rects.get(p.slot); if (!r) continue; const c = this.cell(p), key = `${p.char}|${p.driverOnly ? '' : p.kart}`;
      if (key !== c.key) { if (c.view) c.spin.remove(c.view.root, c.view.shadow); const v = (c.view = makeKart(p.char, p.kart)); v.shadow.position.y = 0.04; if (p.driverOnly) { v.chassis.visible = false; v.hold('paws'); v.wheels.forEach((w) => (w.visible = false)); v.feet.visible = true; v.feet.scale.x = 1; v.body.position.y = 0; v.head.position.y = 1.4; v.grip.position.y = 1.05; v.root.scale.setScalar(1.25); v.root.position.set(0, -0.42, 0.2); v.shadow.scale.set(2.4, 1, 2.2); } c.spin.add(v.root, v.shadow); c.key = key; c.pop = 1; }
      const v = c.view!, T = this.t + p.slot; c.pop *= 1 - damp(6, dt); c.spin.rotation.y = 0.32 + Math.sin(T * 0.7) * 0.42 + c.pop * 2.4; v.tilt.position.y = Math.abs(Math.sin(c.pop * 6)) * 0.35 + (p.done ? Math.abs(Math.sin(T * 6)) * 0.16 : 0); v.tilt.scale.y = 1 + Math.sin(T * 3) * 0.012; v.head.rotation.z = Math.sin(T * 2.1) * 0.07; v.face(p.done || c.pop > 0.25 ? 'happy' : 'ok'); v.eyes.scale.y = v.mood === 'ok' && T % 3.1 < 0.13 ? 0.1 : 1; v.turn(Math.sin(T) * -0.7); if (v.tail) v.tail.rotation.y = Math.sin(T * (p.done ? 12 : 2.6)) * 0.35; v.wheels.forEach((w, i) => (w.rotation.y = i < 2 ? 0.35 * Math.sin(T) : 0));
      const as = (r[2] * aspect) / r[3]; c.cam.aspect = as; const tall = as < 1.2, D = tall ? Math.max(17, 14 / as) : Math.max(11, 19.5 / as); c.cam.position.set(0, 3.4, D); c.cam.lookAt(0, 1.15, 0); c.cam.setViewOffset(1000, 1000, tall ? 0 : -245, tall ? 215 : 20, 1000, 1000); /* setViewOffset đổi aspect theo khung giả */ c.cam.aspect = as; c.cam.updateProjectionMatrix(); c.scene.environment = env; c.scene.environmentIntensity = 0.55; out.push({ scene: c.scene, cam: c.cam, r });
    }
    for (const s of this.cells.keys()) if (!list.some((p) => p.slot === s)) this.cells.delete(s); return out;
  }
}
