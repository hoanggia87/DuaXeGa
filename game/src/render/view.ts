import * as THREE from 'three';
import { World } from './world.ts';
import { makeKart, type KartView } from './animals.ts';
import { Mesher, matte, glow } from './mesher.ts';
import { lite } from './lod.ts';
import { Flames } from './flame.ts';
import { ANIMALS, MODELS, SHOW, coco, gift, mud, rice, star } from './items.ts';
import { Actor, Spring, back, ease, hop } from './actor.ts';
import { Feel, type Cue } from './feel.ts';
import { HERD, ITEM_IDS, type HerdId, type ItemId } from '../sim/items.ts';
import { Sprites } from './soft.ts';
import { KartShadows } from './materials.ts';
import { type Ev, type Kart, type Race } from '../sim/race.ts';
import { clamp, damp, lerp, wrapAngle } from '../sim/math.ts';

/** Mảnh vỡ hộp quà: khối thật rơi, nảy và xoay */
interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; t: number; g: number; c: THREE.Color; s: number }
const bitGeo = new Mesher().rbox('#ffffff', [0, 0, 0], [0.42, 0.3, 0.09], 0.03).build(); bitGeo.attributes.color.applyMatrix4(new THREE.Matrix4().makeScale(1.7, 1.7, 1.7));
export class Bits {
  list: Bit[] = []; mesh = new THREE.InstancedMesh(bitGeo, matte, 120); d = new THREE.Object3D();
  constructor() { this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color()); }
  burst(e: { x: number; y: number; z: number }, n: number, cols: string[], v = 6, vx = 0, vz = 0) { for (let i = 0; i < n && this.list.length < 120; i++) { const a = Math.random() * 6.283, q = v * (0.4 + Math.random() * 0.8); this.list.push({ p: new THREE.Vector3(e.x, e.y + 1.2, e.z), v: new THREE.Vector3(Math.cos(a) * q + vx, 3 + Math.random() * 6, Math.sin(a) * q + vz), r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), t: 0, g: e.y + 0.12, c: new THREE.Color(cols[i % cols.length]), s: 0.6 + Math.random() * 0.8 }); } }
  step(dt: number) { this.list = this.list.filter((b) => (b.t += dt) < 1.3); this.list.forEach((b, i) => { b.v.y -= 24 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < b.g && b.v.y < 0) { b.p.y = b.g; b.v.y *= -0.42; b.v.x *= 0.6; b.v.z *= 0.6; b.r.multiplyScalar(0.6); } this.d.position.copy(b.p); this.d.rotation.set(b.r.x * b.t, b.r.y * b.t, b.r.z * b.t); this.d.scale.setScalar(b.s * Math.min(1, (1.3 - b.t) * 3)); this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix); this.mesh.setColorAt(i, b.c); }); this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}
/** Dáng đi từng loài: nhịp chân, độ nảy, gật, lắc hông, vẫy đuôi, cỡ */
const GAIT: Record<HerdId, { f: number; hop: number; nod: number; roll: number; yaw: number; s: number }> = {
  cho: { f: 12, hop: 0.22, nod: 0.1, roll: 0.05, yaw: 0.06, s: 1.15 }, bo: { f: 6.5, hop: 0.1, nod: 0.05, roll: 0.08, yaw: 0.04, s: 1.25 }, vit: { f: 11, hop: 0.13, nod: 0.05, roll: 0.2, yaw: 0.1, s: 1.15 }, de: { f: 9, hop: 0.42, nod: 0.12, roll: 0.04, yaw: 0.05, s: 1.12 },
  meo: { f: 11, hop: 0.16, nod: 0.08, roll: 0.06, yaw: 0.08, s: 1.15 }, chuot: { f: 17, hop: 0.1, nod: 0.06, roll: 0.07, yaw: 0.12, s: 1.15 }, ran: { f: 7, hop: 0, nod: 0, roll: 0.03, yaw: 0.32, s: 1.2 },
};
interface Body { squash: Spring; pitch: Spring; v: number; rank: number; shield: number }
/** Món đồ bật lên khỏi đầu khi vừa nhận hoặc vừa dùng */
interface Pop { id: ItemId; k: number; t: number; T: number; big: number }

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; g: number; c: THREE.Color; /** hút về phía vật này */ to?: THREE.Vector3 }
const MAXP = 820, GLOWS = 110, GOLD = new THREE.Color('#ffc94a'), LEAF = new THREE.Color('#fff0b8');
class Particles {
  list: P[] = []; halo: [number, number, number, number, THREE.Color, number][] = []; sp = new Sprites(MAXP + GLOWS, true); mesh = this.sp.mesh;
  add(x: number, y: number, z: number, v: number, up: number, c: string, s: number, T: number, g = 9) { if (this.list.length >= MAXP) return; const r = () => (Math.random() - 0.5) * 2; this.list.push({ x, y, z, vx: r() * v, vy: up * (0.5 + Math.random() * 0.7), vz: r() * v, t: 0, T: T * (0.7 + Math.random() * 0.5), s: s * (0.6 + Math.random() * 0.7), g, c: new THREE.Color(c) }); }
  burst(e: { x: number; y: number; z: number }, n: number, v: number, up: number, cols: string[], s: number, T: number, g = 9) { for (let i = 0; i < n; i++) this.add(e.x, e.y + 0.8, e.z, v, up, cols[i % cols.length], s, T, g); }
  /** Vòng bụi hoặc tia toả đều sát mặt đất */
  ring(e: { x: number; y: number; z: number }, n: number, v: number, c: string[], s: number, T: number, g = 2, up = 0.6) { const o = Math.random() * 6.283; for (let i = 0; i < n && this.list.length < MAXP; i++) { const a = o + (i / n) * 6.283, q = v * (0.85 + Math.random() * 0.3); this.list.push({ x: e.x + Math.cos(a) * 0.7, y: e.y + 0.25, z: e.z + Math.sin(a) * 0.7, vx: Math.cos(a) * q, vy: up * (0.6 + Math.random()), vz: Math.sin(a) * q, t: 0, T: T * (0.8 + Math.random() * 0.4), s: s * (0.8 + Math.random() * 0.5), g, c: new THREE.Color(c[i % c.length]) }); } }
  /** Hạt bung ra rồi bị hút vào xe: cảm giác "nhặt được" */
  gather(e: { x: number; y: number; z: number }, to: THREE.Vector3, n: number, c: string[], s = 0.2) { for (let i = 0; i < n && this.list.length < MAXP; i++) { this.add(e.x, e.y + 1.2, e.z, 7, 6, c[i % c.length], s, 0.62, 0); this.list[this.list.length - 1].to = to; } }
  /** Pháo hoa: quả cầu tia sáng nổ trên cao */
  shell(x: number, y: number, z: number, c: string[], v = 7) { for (let i = 0; i < 34 && this.list.length < MAXP; i++) { const a = Math.random() * 6.283, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h) * v; this.list.push({ x, y, z, vx: Math.cos(a) * q, vy: h * v + 2, vz: Math.sin(a) * q, t: 0, T: 0.9 + Math.random() * 0.5, s: 0.34, g: 7, c: new THREE.Color(c[i % c.length]) }); } }
  step(dt: number) { this.list = this.list.filter((p) => (p.t += dt) < p.T); this.list.forEach((p, i) => { if (p.to) { const w = (p.t / p.T) ** 2, m = 1 - damp(3 + w * 16, dt); p.x += (p.to.x - p.x) * (1 - m) * w * 2; p.y += (p.to.y + 1.6 - p.y) * (1 - m) * w * 2; p.z += (p.to.z - p.z) * (1 - m) * w * 2; p.vx *= m; p.vy *= m; p.vz *= m; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = p.t / p.T, smoke = p.g > 0 && p.g < 5; this.sp.put(i, p.x, p.y, p.z, p.s * (smoke ? 1.4 + u * 2.2 : 1.9 * (1 - u * 0.7)), p.c, smoke ? 0.4 * (1 - u) : -(1 - u), smoke ? 1 : 2.2); }); /* Quầng sáng của hộp quà, bông lúa, khiên */ let n = this.list.length; for (const h of this.halo) if (n < MAXP + GLOWS) this.sp.put(n++, h[0], h[1], h[2], h[3], h[4], -h[5]); this.halo.length = 0; this.sp.done(n); }
}
/** Hai góc bay giới thiệu mỗi đường: [vị trí theo vòng, cao, quay phải] */
const CONFETTI = ['#ff5a4d', '#ffd84a', '#5fd0ff', '#8be36a', '#ff7ac0'];
const FLY: Record<string, [number, number, number][]> = { saigon: [[0.2, 7, 0.1], [0.78, 5, -0.15]], benthanh: [[0.075, 4.5, 0], [0.5, 4.5, 0.25]], hoian: [[0.03, 6, -0.3], [0.68, 5, 0.1]], mientay: [[0.88, 7, 0.15], [0.44, 6, 0.2]], taybac: [[0.08, 9, 0.6], [0.44, 7, 0.4]] };
export const FLY_T = 4.8;
export const TIER = ['#ffffff', '#6fd3ff', '#ffb02e', '#ff5fd0'];
/** Máy quay của một người chơi. Cú hích là lò xo nên luôn tự về giữa, không cộng dồn */
class Cam { cam = new THREE.PerspectiveCamera(60, 1, 0.3, 1600); h = 0; y = 0; fov = 0; shake = 0; kx = new Spring(120, 15); kz = new Spring(120, 15); dip = new Spring(150, 15); zoom = new Spring(90, 14); far = 0; lead = 0; roll = 0; fin = 0; mist = 0; dark = 0; init = false; }
/** Đồng bộ hình ảnh với trạng thái cuộc đua */
export class View {
  race: Race; world: World; rn: THREE.WebGLRenderer; shades: KartShadows; karts: KartView[] = []; fx = new Particles(); cams = new Map<number, Cam>(); t = 0; spin: number[] = [];
  /** Hộp quà chia theo hàng trên đường để bỏ được hàng ngoài khung hình; `at` là chỗ của từng hộp trong hàng */
  boxes: { m: THREE.InstancedMesh; c: THREE.Vector3; n: number }[] = []; at: { g: number; i: number }[] = []; gift: [THREE.BufferGeometry, THREE.BufferGeometry]; fire!: Flames; pools: Record<'coco' | 'mud' | 'rice', THREE.InstancedMesh>; herd: THREE.InstancedMesh[]; rings: { m: THREE.Mesh; t: number }[] = []; d = new THREE.Object3D(); bits = new Bits(); soft: Body[] = []; cast: Actor[] = []; pops: Pop[] = []; shown: Record<ItemId, THREE.InstancedMesh>; stars: THREE.InstancedMesh; fresh = new WeakMap<object, number>(); feel: Feel; cues: Cue[] = []; shells: { t: number; k: number; i: number }[] = [];
  constructor(race: Race, rn: THREE.WebGLRenderer) {
    this.race = race; this.rn = rn; this.feel = new Feel(race); this.world = new World(race, rn); const s = this.world.scene; s.add(this.fx.mesh, this.bits.mesh);
    for (const k of race.karts) { const v = makeKart(k.e.char, k.e.kart); s.add(v.root, v.shadow); this.karts.push(v); this.spin.push(0); this.soft.push({ squash: new Spring(340, 15, 1), pitch: new Spring(110, 13), v: 0, rank: k.rank, shield: 0 }); this.cast.push(new Actor(v, k.id)); }
    this.shades = new KartShadows(this.karts.map((v) => v.root), this.world.sun);
    const im = (g: THREE.BufferGeometry, n: number, m: THREE.Material = matte) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; s.add(o); return o; };
    this.fire = new Flames(race.karts.length); s.add(this.fire.mesh); { const g = gift(); this.gift = [g, lite(g, 0.11) ?? g]; for (const b of race.boxes) { let n = this.boxes.findIndex((q) => (q.c.x - b.x) ** 2 + (q.c.z - b.z) ** 2 < 196); if (n < 0) n = this.boxes.push({ m: null!, c: new THREE.Vector3(b.x, b.y + 1.25, b.z), n: 0 }) - 1; this.at.push({ g: n, i: this.boxes[n].n++ }); } for (const q of this.boxes) { q.m = im(g, q.n); q.m.count = q.n; q.m.frustumCulled = true; q.m.boundingSphere = new THREE.Sphere(q.c, 16); } } this.pools = { coco: im(coco(), 24), mud: im(mud(), 40), rice: im(rice(), 60, glow) }; this.herd = HERD.map((q) => im(ANIMALS[q.id](), 40)); this.shown = Object.fromEntries(ITEM_IDS.map((id) => [id, im(MODELS[id](), 8)])) as Record<ItemId, THREE.InstancedMesh>; this.stars = im(star(), 32, glow);
  }
  event(e: Ev) {
    const f = this.fx, c = this.cams.get(e.k), who = this.cast[e.k], pop = (id: ItemId, T: number, big = 1) => { if (this.pops.length < 24) this.pops.push({ id, k: e.k, t: 0, T, big }); };
    if (e.t === 'item' && e.id) { pop(e.id, 1.05); who?.act('pump'); f.burst({ x: e.x, y: e.y + 2, z: e.z }, 8, 3, 3, ['#ffe27a', '#ffffff'], 0.16, 0.5, 2); }
    else if (e.t === 'use' && e.id) { if (e.id === 'dua') who?.act('throw'); else if (e.id === 'bun' || e.id === 'vit') who?.act('drop'); else who?.act('pump'); if (e.id === 'trong') pop('trong', 0.9, 1.45); }
    else if (e.t === 'lap') who?.act('pump');
    if (e.t === 'hit') { f.burst(e, 20, 8, 8, ['#ffc23a', '#ff9a5c', '#ff7a5c'], 0.26, 0.7); const q = this.soft[e.k]; if (q) q.squash.v = -4; if (c) { c.shake = 1; c.zoom.v = -70; } f.ring(e, 10, 10, ['#ffb84a', '#ff7a5c'], 0.16, 0.35, 0); }
    else if (e.t === 'wall') { /* tia lửa bắn từ phía chạm tường, máy quay bị hích theo hướng xe bật ra */ const k = this.race.karts[e.k], l = Math.hypot(k.kx, k.kz) || 1, nx = k.kx / l, nz = k.kz / l; f.burst({ x: e.x - nx * 1.1, y: e.y - 0.2, z: e.z - nz * 1.1 }, 8 + Math.round(e.v * 10), 5, 4, ['#fff2b0', '#ffb84a', '#ffffff'], 0.17, 0.4); this.soft[e.k].squash.v -= 2.5 * e.v; if (c) { c.shake = Math.max(c.shake, 0.55 * e.v); c.kx.v += nx * 5 * e.v; c.kz.v += nz * 5 * e.v; } }
    else if (e.t === 'bump') { const k = this.race.karts[e.k], v = clamp(e.v / 16, 0.2, 1), l = Math.hypot(k.kx, k.kz) || 1; f.burst(e, 5 + Math.round(v * 6), 4, 4, ['#ffffff', '#ffe27a'], 0.2, 0.35); this.soft[e.k].squash.v -= 3 * v; if (c) { c.shake = Math.max(c.shake, 0.3 * v); c.kx.v += (k.kx / l) * 3 * v; c.kz.v += (k.kz / l) * 3 * v; } }
    else if (e.t === 'tier') { const col = TIER[e.v]; f.ring({ x: e.x, y: e.y, z: e.z }, 10 + e.v * 4, 5, [col, '#ffffff'], 0.2, 0.35, 0, 1.6); if (c) c.zoom.v -= 10 * e.v; }
    else if (e.t === 'boost') { const k = this.race.karts[e.k], b = { x: e.x - Math.sin(k.h) * 2, y: e.y, z: e.z - Math.cos(k.h) * 2 }; f.ring(b, 12, 6, ['#ffd84a', '#ff8a3a', '#ffffff'], 0.26, 0.38, 0, 1.2); this.soft[e.k].squash.v -= 2; if (c) c.zoom.v += 55 * clamp(e.v, 0.5, 1.3); }
    else if (e.t === 'nitro') { const k = this.race.karts[e.k], b = { x: e.x - Math.sin(k.h) * 2.2, y: e.y + 0.4, z: e.z - Math.cos(k.h) * 2.2 }; f.ring(b, 18, 9, ['#5fd6ff', '#ffffff', '#3f8dff'], 0.34, 0.45, 0, 1.4); f.burst(b, 14, 6, 5, ['#9beaff', '#ffffff'], 0.22, 0.5); this.soft[e.k].squash.v -= 2.5; who?.act('pump'); if (c) { c.zoom.v += 60; c.shake = Math.max(c.shake, 0.35); } }
    else if (e.t === 'full') f.ring({ x: e.x, y: e.y + 0.6, z: e.z }, 14, 5, ['#5fd6ff', '#ffffff'], 0.2, 0.4, 0, 2);
    else if (e.t === 'mud') { f.burst({ x: e.x, y: e.y + 0.2, z: e.z }, 18, 6, 5, ['#6a4326', '#8a5c37', '#4e3019'], 0.34, 0.7, 9); this.soft[e.k].squash.v -= 1.5; }
    else if (e.t === 'block') f.burst(e, 18, 8, 6, ['#f3e2ae', '#d9b566'], 0.35, 0.7), this.bits.burst({ x: e.x, y: e.y + 1.5, z: e.z }, 12, ['#f3e2ae', '#d9b566', '#c9a052'], 6);
        else if (e.t === 'slot') { const k = this.race.karts[e.k], w = k ? k.v * 0.7 : 0, h = k?.h ?? 0; this.bits.burst(e, 16, ['#f2553a', '#ff7650', '#ffd65a', '#fff3d0'], 5, Math.sin(h) * w, Math.cos(h) * w); f.gather(e, this.karts[e.k].root.position, 16, ['#ffe27a', '#ffffff', '#ff9a6a'], 0.22); this.soft[e.k].squash.v += 2.4; if (c) c.zoom.v -= 14; }
    else if (e.t === 'rice') { f.gather(e, this.karts[e.k].root.position, 16, ['#ffe27a', '#fff3c0', '#ffc22e'], 0.24); f.ring(e, 10, 5, ['#ffe27a'], 0.18, 0.35, 0, 2); this.soft[e.k].squash.v += 3; who?.act('pump'); }
    else if (e.t === 'finish') f.burst(e, 70, 9, 13, CONFETTI, 0.3, 1.8, 8), this.party(e, c);
    else if (e.t === 'boom') { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true })); m.position.set(e.x, e.y + 0.8, e.z); this.world.scene.add(m); this.rings.push({ m, t: 0 }); }
  }
  /** Về đích: giấy màu bắn hai bên cổng, ba loạt pháo hoa phía trước mặt, máy quay hơi áp vào */
  party(e: Ev, c?: Cam) { if (!c) return; const k = this.race.karts[e.k], fx = Math.sin(k.h), fz = Math.cos(k.h); for (const s of [-1, 1]) this.bits.burst({ x: e.x + fx * 6 + fz * 5 * s, y: e.y, z: e.z + fz * 6 - fx * 5 * s }, 18, CONFETTI, 4, fx * 9 - fz * 3 * s, fz * 9 + fx * 3 * s); if (e.v <= 3) for (let i = 0; i < 3; i++) this.shells.push({ t: 0.7 + i * 0.6, k: e.k, i }); c.zoom.v -= 60; }
  /** Bật nhảy và chạm đất: nhún xe, bụi toả vòng, máy quay lún theo */
  cue(q: Cue) {
    const f = this.fx, c = this.cams.get(q.k), u = this.soft[q.k], dust = ['#e2d2b0', '#f5ead0', '#cdb98c'];
    if (q.t === 'hop') { u.squash.v += 2.2; f.ring(q, 7, 3, dust, 0.34, 0.34); }
    else if (q.t === 'jump') { u.squash.v += 4.5; f.ring(q, 16, 6, dust, 0.5, 0.5); this.cast[q.k].act('pump'); if (c) c.zoom.v += 24; }
    else if (q.t === 'touch') { u.squash.v -= 3; f.ring(q, 9, 3.6, dust, 0.36, 0.36); if (c) c.dip.v -= 0.9; }
    else if (q.t === 'land') { u.squash.v -= 4 + q.v * 3; f.ring(q, 26, 8, dust, 0.6, 0.6); if (c) { c.dip.v -= 2 + q.v * 3.5; c.shake = Math.max(c.shake, 0.3 * q.v); } }
    else if (q.t === 'up' && c) f.ring(q, 12, 4, ['#8be36a', '#e6ffd0'], 0.2, 0.5, -3, 2.4);
  }
  pose(k: Kart, a: number) { const h = k.ph + wrapAngle(k.h - k.ph) * a; return { x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a), z: lerp(k.pz, k.z, a), h }; }
  update(dt: number, a: number) {
    this.t += dt; const r = this.race, T = this.t; this.world.tick(T); for (const q of this.feel.step(r, dt)) { this.cue(q); if (this.cues.length < 40) this.cues.push(q); }
    this.shells = this.shells.filter((s) => { if ((s.t -= dt) > 0) return true; const o = this.karts[s.k].root.position, q = this.cams.get(s.k)!.cam.position, dx = o.x - q.x, dz = o.z - q.z, l = Math.hypot(dx, dz) || 1, d = [-6, 6, 0][s.i]; /* nổ phía sau xe theo hướng máy quay đang nhìn, để luôn thấy được */ this.fx.shell(o.x + (dx / l) * 9 - (dz / l) * d, o.y + 6.5 + (s.i === 2 ? 1.5 : 0), o.z + (dz / l) * 9 + (dx / l) * d, [CONFETTI[Math.floor(Math.random() * 5)], '#fff6d8']); return false; });
    this.fire.begin();
    r.karts.forEach((k, i) => {
      const v = this.karts[i], p = this.pose(k, a), s = damp(10, dt); v.root.position.set(p.x, p.y, p.z);
      const spin = k.stun > 0 ? (k.stun * 9) % 6.283 : 0; v.root.rotation.y = p.h + spin - k.drifting * 0.42 * (k.drifting ? 1 : 0); 
      if (r.track) { const q = r.track.at(k.loc.i + 2), o = r.track.at(k.loc.i - 2), sl = Math.atan2(q.y - o.y, 4 * r.track.ds) * Math.cos(k.h - r.track.at(k.loc.i).h); const u = this.soft[i]; v.tilt.rotation.x += ((k.air ? -k.vy * 0.022 : -sl) - (v.tilt.rotation.x - u.pitch.x)) * s; }
      const u = this.soft[i], acc = dt > 0 ? clamp((k.v - u.v) / dt, -45, 45) : 0, win = k.finished > 0 && k.rank <= 3, lost = k.finished > 0 && !win; u.v = k.v; if (k.rank < u.rank && k.rank === 1 && r.time > 4 && !k.finished) this.cast[i].act('pump'); u.rank = k.rank;
      const [hy, hs] = win ? hop((T * 1.25 + i * 0.3) % 1) : [0, 1], p0 = u.pitch.x; v.tilt.rotation.x += u.pitch.to(-acc * 0.0032, dt) - p0; v.tilt.rotation.z += (k.steer * (v.bike ? 0.34 : 0.07) + k.drifting * (v.bike ? 0.24 : 0.09) - v.tilt.rotation.z) * s; v.tilt.position.y = Math.abs(Math.sin(T * 17 + i)) * 0.025 * clamp(k.v / 12, 0, 1) + hy * 0.3 + (r.time < 0 ? Math.sin(T * 38 + i) * 0.008 : 0);
      this.cast[i].drive(dt, { steer: k.steer, drift: k.drifting, air: k.air, boost: k.boost > 0, stun: k.stun > 0, pace: clamp(k.v / k.max, 0, 1.2), acc, wait: r.time < -1.2, look: k.inp.look && k.e.human && !k.auto && !k.finished, win, lose: lost });
      const sq = clamp(u.squash.to(k.air ? 1.07 : 1 + Math.sin(T * 11 + i) * 0.012, dt), 0.6, 1.3) * hs; v.tilt.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      this.spin[i] += k.v * dt * 2.4; v.wheels.forEach((w, n) => { w.rotation.x = this.spin[i]; w.rotation.y = n < 2 ? -k.steer * 0.42 : 0; });
      u.shield = clamp(u.shield + (k.shield > 0 ? dt * 3.2 : -dt * 7), 0, 1); v.hat.visible = u.shield > 0; if (v.hat.visible) { v.hat.rotation.set(Math.sin(T * 2.3) * 0.07, T * 2.2, Math.cos(T * 2.3) * 0.07); v.hat.scale.setScalar((k.shield > 0 ? back(u.shield) : u.shield) * 0.86); v.hat.position.y = 3.1 + v.lift + Math.sin(T * 3) * 0.08; this.fx.halo.push([p.x, p.y + 1.9 + v.lift, p.z, 2.7, LEAF, 0.16 * u.shield]); } const g = r.track ? r.track.height(k.loc) : 0; v.shadow.position.set(p.x, g + 0.06, p.z); v.shadow.rotation.y = v.root.rotation.y;
      const blink = k.safe > 0 && k.stun <= 0 && Math.floor(T * 14) % 2 === 0; v.tilt.visible = !blink;
      const fx = Math.sin(p.h), fz = Math.cos(p.h);
      if (k.drifting && !k.air && Math.random() < dt * 90) for (const q of [-1, 1]) this.fx.add(p.x - fx * 1 - fz * (v.bike ? 0.25 : 0.9) * q, p.y + 0.2, p.z - fz * 1 + fx * (v.bike ? 0.25 : 0.9) * q, 2.4, 3, TIER[k.tier], 0.17 + k.tier * 0.05, 0.35);
      this.fire.kart(i, k.boost > 0 && v.tilt.visible, dt, v.root, v.bike, k.nos > 0); if (k.boost > 0 && Math.random() < dt * 26) this.fx.add(p.x - fx * 2.6, p.y + 0.6, p.z - fz * 2.6, 2.2, 2.4, k.nos > 0 ? (Math.random() < 0.5 ? '#7fe3ff' : '#3f8dff') : Math.random() < 0.5 ? '#ffd84a' : '#ff7a2a', 0.09, 0.38, 0);
      if (k.mud > 0 && k.v > 6 && Math.random() < dt * 34) this.fx.add(p.x - fx * 1.3, p.y + 0.2, p.z - fz * 1.3, 2.6, 4, '#7a5632', 0.24, 0.5, 4.5);
      if (r.track && Math.abs(k.loc.d) > r.track.half + 0.3 && k.v > 8 && Math.random() < dt * 40) this.fx.add(p.x - fx, p.y + 0.2, p.z - fz, 2, 2.4, '#cdb98c', 0.4, 0.5, 2);
    });
    const D = this.d, put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry = 0, s = 1, rx = 0) => { D.position.set(x, y, z); D.rotation.set(rx, ry, 0, 'YXZ'); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); };
    const F = this.fx; let ns = 0; r.karts.forEach((k, i) => { if (k.stun <= 0) return; const o = this.karts[i].root.position; for (let j = 0; j < 4 && ns < 32; j++) { const w = T * 5 + j * 1.571; put(this.stars, ns++, o.x + Math.cos(w) * 1.05, o.y + 3.05 + this.karts[i].lift + Math.sin(w * 2) * 0.12, o.z + Math.sin(w) * 1.05, -w, 0.24 * Math.min(1, k.stun * 5)); } }); this.stars.count = ns; this.stars.instanceMatrix.needsUpdate = true;
    // Hộp quà: nảy ra khi hồi lại, lơ lửng xoay, quầng vàng thở nhẹ và lấp lánh
    this.fire.end();
    r.boxes.forEach((b, i) => { const on = b.cd > 0 ? (b.cd < 0.45 ? back(1 - b.cd / 0.45) : 0) : 1, y = b.y + 1.25 + Math.sin(T * 2.4 + i) * 0.16; put(this.boxes[this.at[i].g].m, this.at[i].i, b.x, y, b.z, T * 1.6 + i, Math.max(0.0001, on), Math.sin(T * 1.9 + i) * 0.09); if (on > 0.5 && F.halo.length < 70) F.halo.push([b.x, y, b.z, 2.1 + Math.sin(T * 3 + i) * 0.15, GOLD, 0.17]); if (on > 0.9 && Math.random() < dt * 1.1) F.add(b.x + Math.random() - 0.5, y - 0.4, b.z + Math.random() - 0.5, 0.7, 1.3, '#ffe9a0', 0.13, 0.8, 0); }); for (const q of this.boxes) q.m.instanceMatrix.needsUpdate = true;
    const pl = this.pools; pl.coco.count = Math.min(24, r.coconuts.length); r.coconuts.slice(0, 24).forEach((c, i) => { put(pl.coco, i, c.x, c.y + 0.75, c.z, c.h, 1, T * 22); if (Math.random() < dt * 45) F.add(c.x, c.y - 0.4, c.z, 1.2, 1.4, '#cdb98c', 0.32, 0.5, 2); }); pl.mud.count = Math.min(40, r.muds.length); r.muds.slice(0, 40).forEach((m, i) => { const b = this.fresh.get(m) ?? (this.fresh.set(m, T), T), u = (T - b) / 0.45, w = u < 3 ? Math.sin(u * 7) * Math.exp(-u * 1.6) * 0.14 : Math.sin(T * 2 + i) * 0.012; D.position.set(m.x, m.y + 0.04, m.z); D.rotation.set(0, i * 1.7, 0); const z = Math.max(0.05, back(u)); D.scale.set(z * (1 + w), 1 + w * 2, z * (1 - w)); D.updateMatrix(); pl.mud.setMatrixAt(i, D.matrix); });
    // Thú qua đường: mỗi loài một dáng đi
    for (const m of this.herd) m.count = 0;
    for (const f of r.ducks) { const q = HERD[f.kind], g = GAIT[q.id], m = this.herd[f.kind]; if (m.count < 40) { const p = r.duckPos(f), dir = Math.cos(f.t * 0.75 + f.ph) > 0 ? 1 : -1, w = T * g.f + f.ph; D.position.set(p.x, f.y + Math.abs(Math.sin(w)) * g.hop, p.z); D.rotation.set(Math.sin(w * 2) * g.nod, Math.atan2(f.rx * dir, f.rz * dir) + Math.sin(w) * g.yaw, Math.sin(w) * g.roll, 'YXZ'); D.scale.setScalar(g.s * Math.max(0.01, Math.min(1, f.t * 4, (9 - f.t) * 3 + 0.01))); D.updateMatrix(); m.setMatrixAt(m.count++, D.matrix); } m.instanceMatrix.needsUpdate = true; }
    pl.rice.count = Math.min(60, r.rices.length); r.rices.slice(0, 60).forEach((q, i) => { const b = this.fresh.get(q) ?? (this.fresh.set(q, T), T), y = 0.5 + Math.sin(T * 3 + i) * 0.15 + (q.t < 0 ? -q.t * 4 : 0); put(pl.rice, i, q.x, y, q.z, T * 2 + i, 1.3 * Math.max(0.05, back((T - b) / 0.4)), Math.sin(T * 2.2 + i) * 0.12); if (F.halo.length < 90) F.halo.push([q.x, y + 1.1, q.z, 1.9, GOLD, 0.2]); if (Math.random() < dt * 1.6) F.add(q.x, y + 1.2, q.z, 0.9, 1.4, '#ffe9a0', 0.13, 0.7, 0); }); for (const m of Object.values(pl)) m.instanceMatrix.needsUpdate = true;
    // Món đồ vừa nhận nảy lên trên đầu, xoay một vòng rồi thu lại
    for (const id of ITEM_IDS) this.shown[id].count = 0; this.pops = this.pops.filter((o) => (o.t += dt) < o.T); for (const o of this.pops) { const v = this.karts[o.k], m = this.shown[o.id]; if (!v || m.count >= 8) continue; const u = o.t / o.T, c = v.root.position, [s, dy] = SHOW[o.id], z = s * o.big * back(u / 0.28) * (1 - ease((u - 0.78) / 0.22)), beat = o.id === 'trong' ? 1 + Math.abs(Math.sin(u * 19)) * 0.14 * (1 - u) : 1; put(m, m.count++, c.x, c.y + 3.35 + v.lift + ease(u / 0.35) * 0.45 + dy * z, c.z, v.root.rotation.y + Math.PI + ease(u / 0.6) * 6.283, Math.max(0.001, z * beat)); F.halo.push([c.x, c.y + 3.8 + v.lift, c.z, 1.5 * o.big, GOLD, 0.3 * Math.sin(Math.min(1, u * 1.05) * Math.PI)]); m.instanceMatrix.needsUpdate = true; }
    if (r.track) for (const o of r.pads) if (Math.random() < dt * 5) { const q = r.track.point(o.s + Math.random() * 4 - 2, o.d + Math.random() * 4 - 2); F.add(q.x, q.y - 0.6, q.z, 0.3, 2.2, '#ffb84a', 0.14, 0.6, 0); }
    this.rings = this.rings.filter((o) => { o.t += dt * 2.2; o.m.scale.setScalar(1 + o.t * 16); (o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t; if (o.t >= 1) { this.world.scene.remove(o.m); o.m.geometry.dispose(); return false; } return true; }); this.fx.step(dt); this.bits.step(dt); this.shades.render(this.rn);
  }
  /** Sương mù và độ tối hầm riêng cho từng ô màn hình */
  mood(id: number, px: number) {
    const c = this.cams.get(id); if (!c) return; this.world.mood(c.mist, c.dark); this.world.cull(c.cam.position, this.rn.shadowMap.needsUpdate, px > 750 ? 1 : 0.8, px); for (const b of this.boxes) b.m.geometry = this.gift[+(b.c.distanceTo(c.cam.position) > 16 + px * 0.022)];
    /* Xe bám đuôi lọt vào giữa camera và xe mình thì ẩn trong ô này, không thì nó che hết đường */
    const q = c.cam.position, me = this.karts[id].root.position, dx = me.x - q.x, dz = me.z - q.z, l = Math.hypot(dx, dz) || 1;
    this.karts.forEach((v, i) => { const o = v.root.position, x = o.x - q.x, z = o.z - q.z, f = (x * dx + z * dz) / l, d = Math.abs(x * dz - z * dx) / l; v.root.visible = i === id || f < -3 || f > l - 2.2 || d > 2.8;
      /* Lông thưa dần theo cỡ cái đầu trên màn hình (điểm ảnh) */ const s = (1.6 * px) / (Math.hypot(x, z) * 2 * Math.tan((c.cam.fov * Math.PI) / 360)), n = s > 190 ? 0 : s > 90 ? 1 : s > 34 ? 2 : 3; for (const m of v.furs) { m.visible = n < (m.userData.small ? 2 : 3); if (m.visible) m.geometry = m.userData.fur[n]; }
      /* Chi tiết nhỏ ở xa không ai thấy, bỏ bớt lệnh vẽ */ const far = s < 26; v.ribbon.visible = !far; v.rim.visible = !v.bike && !far; });
  }
  introCam = new THREE.PerspectiveCamera(55, 1, 0.3, 1600);
  /** Đoạn phim giới thiệu đường đua: hai cảnh bay dọc đường rồi lướt trước mặt dàn xe. u từ 0 đến 1 */
  intro(u: number, aspect: number) {
    const t = this.race.track, c = this.introCam, W = this.world, shot = t ? Math.min(2, Math.floor(u * 3)) : 2, k = t ? u * 3 - shot : u, F = t && (W.art?.fly ?? FLY[t.def.theme]); c.aspect = aspect; c.fov = 55; let mist = 0, dark = 0;
    if (t && F && shot < 2) { const [f, hi, yaw] = F[shot], s = f * t.len + k * 26, p = t.atS(s), q = t.atS(s + 22); c.position.set(p.x, p.y + hi + k * 1.2, p.z); c.lookAt(q.x, (p.y + q.y) / 2 + hi * 0.62, q.z); c.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, -yaw * (1.25 - k * 0.5)); const i = Math.round((s / t.len) * t.n) % t.n; mist = W.mist[i] * 0.6; dark = W.dark[i]; }
    else { let x = 0, z = 0, y = 0; for (const o of this.race.karts) { x += o.x / this.race.karts.length; z += o.z / this.race.karts.length; y += o.y / this.race.karts.length; } const h = this.race.karts[0].h, e = k * k * (3 - 2 * k), a = h + (t ? 0.5 - e * 0.75 : k * 1.5), D = t ? 17 - e * 3 : 34 - e * 6; c.position.set(x + Math.sin(a) * D, y + (t ? 2.4 + e * 1.6 : 9), z + Math.cos(a) * D); c.lookAt(x, y + 1.1, z); }
    c.updateProjectionMatrix(); return { cam: c, pre: () => { W.mood(mist, dark); W.cull(c.position, this.rn.shadowMap.needsUpdate, 1, 1400); for (const b of this.boxes) b.m.geometry = this.gift[+(b.c.distanceTo(c.position) > 45)]; for (const v of this.karts) { v.root.visible = v.ribbon.visible = true; v.rim.visible = !v.bike; for (const m of v.furs) { m.visible = shot === 2; m.geometry = m.userData.fur[1]; } } } };
  }
  /** Nghiêng máy quay khi vào cua, tắt được nếu người chơi bị chóng mặt */
  tilt = true; /** Ít chuyển động: không rung, không giãn góc nhìn khi tăng tốc */ calm = false;
  /** Màn chính: máy quay lượn chậm quanh xe qua bốn góc, mỗi góc giữ vài giây */ tour = false; tourW = 0;
  camera(id: number, aspect: number, dt: number, a: number) {
    let c = this.cams.get(id); if (!c) this.cams.set(id, (c = new Cam())); const k = this.race.karts[id], p = this.pose(k, a), look = k.inp.look && k.e.human && !k.auto && !k.finished ? Math.PI : 0;
    const W = this.world, li = k.loc.i % W.mist.length; c.mist += (W.mist[li] - c.mist) * damp(1.6, dt); c.dark += (W.dark[li] - c.dark) * damp(3, dt); const want = p.h - k.drifting * 0.16; if (!c.init) { c.h = want; c.y = p.y; c.init = true; } c.h = wrapAngle(c.h + wrapAngle(want - c.h) * damp(7, dt)); c.y += (p.y - c.y) * damp(9, dt);
    let h = c.h + look, dist = 7.6, hi = 3.7; c.fin = k.finished ? c.fin + dt : 0; if (c.fin > 0) { /* vòng ra trước mặt để thấy nét mặt lúc về đích */ const u = clamp((c.fin - 0.35) / 1.5, 0, 1), e = u * u * (3 - 2 * u); h += e * (Math.PI - 0.45) + Math.sin(c.fin * 0.5) * 0.35 * e; dist -= e * 0.8; hi -= e * 1.7; } this.tourW += ((this.tour && !this.calm ? 1 : 0) - this.tourW) * damp(1.2, dt); if (this.tourW > 0.001) { /* luôn thấy mặt tay đua: chếch trái, thấp sát đường, chếch phải, cao nhìn cả đoàn phía sau */ const A = [2.62, 2.2, 3.7, 3.3], B = [-1.1, -1.7, -1.3, 1.1], H = [-1.7, -2.4, -1.9, -0.2], n = this.t / 8, a0 = Math.floor(n) % 4, a1 = (a0 + 1) % 4, u = clamp(((n % 1) - 0.62) / 0.38, 0, 1), e = u * u * (3 - 2 * u), w = this.tourW; h += lerp(A[a0], A[a1], e) * w; dist += lerp(B[a0], B[a1], e) * w; hi += lerp(H[a0], H[a1], e) * w; }
    if (this.race.time < -1) { const u = clamp((-1 - this.race.time) / 3, 0, 1), e = u * u * (3 - 2 * u); h += e * 2.4; dist += e * 6; hi += e * 3; }
    const base = aspect > 2.4 ? 44 : aspect < 1.1 ? 70 : 58; c.fov += ((this.calm ? 0 : (k.boost > 0 ? 11 : 0) + clamp(k.v / k.max, 0, 1) * 4) - c.fov) * damp(5, dt); c.shake *= 1 - damp(5, dt); const q = c.cam, on = this.calm ? 0 : 1, T = this.t + id * 7, j = on * c.shake * c.shake * 0.3, kx = on * clamp(c.kx.to(0, dt), -0.7, 0.7), kz = on * clamp(c.kz.to(0, dt), -0.7, 0.7), dip = on * clamp(c.dip.to(0, dt), -0.55, 0.3), zoom = on * clamp(c.zoom.to(0, dt), -5, 5);
    /* tăng tốc: máy quay tụt lại một chút rồi bám kịp; vào cua: nhìn trước vào trong cua */ c.far += (on * (k.boost > 0 && !k.finished ? 0.75 : 0) - c.far) * damp(3.5, dt); c.lead += (on * (k.finished ? 0 : k.steer * 0.1 + k.drifting * 0.05) - c.lead) * damp(3, dt); dist += c.far; const lh = h - c.lead * (look ? 0 : 1);
    q.position.set(p.x - Math.sin(h) * dist + kx + Math.sin(T * 41) * j, c.y + hi + dip + Math.sin(T * 53 + 1.7) * j, p.z - Math.cos(h) * dist + kz + Math.sin(T * 47 + 4.1) * j); const near = c.fin > 0 ? 5 * (1 - clamp((c.fin - 0.35) / 1.5, 0, 1)) : 5 * (1 - this.tourW); q.lookAt(p.x + Math.sin(lh) * near + kx * 0.4, c.y + 1.5 + dip * 0.35, p.z + Math.cos(lh) * near + kz * 0.4); c.roll += ((this.tilt && !k.finished ? k.steer * 0.022 + k.drifting * 0.04 : 0) * clamp(k.v / 20, 0, 1) - c.roll) * damp(4, dt); q.rotateZ(c.roll); q.fov = base + c.fov + zoom; q.aspect = aspect; q.updateProjectionMatrix(); return q;
  }
  dispose() { this.world.dispose(); this.shades.dispose(); this.gift[1].dispose(); this.fire.dispose(); for (const m of [...this.boxes.map((q) => q.m), ...Object.values(this.pools), ...Object.values(this.shown), this.stars, this.fx.mesh, this.bits.mesh]) { m.geometry.dispose(); m.dispose(); } }
}
