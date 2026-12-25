import * as THREE from 'three';
import { World } from './world.ts';
import { makeKart, type KartView } from './animals.ts';
import { Mesher, matte, glow } from './mesher.ts';
import { coco, duck, gift, mud, rice } from './items.ts';
import { Sprites } from './soft.ts';
import { KartShadows } from './materials.ts';
import { DUCKS_N, type Ev, type Kart, type Race } from '../sim/race.ts';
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
/** Lò xo cho đầu, đuôi và độ nhún của xe */
class Spring { x = 0; v = 0; k: number; c: number; constructor(k: number, c: number, x = 0) { this.k = k; this.c = c; this.x = x; } to(t: number, dt: number) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }
interface Body { nod: Spring; tail: Spring; squash: Spring; pitch: Spring; v: number }

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; g: number; c: THREE.Color }
const MAXP = 700;
class Particles {
  list: P[] = []; sp = new Sprites(MAXP, true); mesh = this.sp.mesh;
  add(x: number, y: number, z: number, v: number, up: number, c: string, s: number, T: number, g = 9) { if (this.list.length >= MAXP) return; const r = () => (Math.random() - 0.5) * 2; this.list.push({ x, y, z, vx: r() * v, vy: up * (0.5 + Math.random() * 0.7), vz: r() * v, t: 0, T: T * (0.7 + Math.random() * 0.5), s: s * (0.6 + Math.random() * 0.7), g, c: new THREE.Color(c) }); }
  burst(e: { x: number; y: number; z: number }, n: number, v: number, up: number, cols: string[], s: number, T: number, g = 9) { for (let i = 0; i < n; i++) this.add(e.x, e.y + 0.8, e.z, v, up, cols[i % cols.length], s, T, g); }
  step(dt: number) { this.list = this.list.filter((p) => (p.t += dt) < p.T); this.list.forEach((p, i) => { p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = p.t / p.T, smoke = p.g > 0 && p.g < 5; this.sp.put(i, p.x, p.y, p.z, p.s * (smoke ? 1.4 + u * 2.2 : 1.9 * (1 - u * 0.7)), p.c, smoke ? 0.4 * (1 - u) : -(1 - u), smoke ? 1 : 2.2); }); this.sp.done(this.list.length); }
}
/** Hai góc bay giới thiệu mỗi đường: [vị trí theo vòng, cao, quay phải] */
const FLY: Record<string, [number, number, number][]> = { saigon: [[0.2, 7, 0.1], [0.78, 5, -0.15]], benthanh: [[0.075, 4.5, 0], [0.5, 4.5, 0.25]], hoian: [[0.03, 6, -0.3], [0.68, 5, 0.1]], mientay: [[0.88, 7, 0.15], [0.44, 6, 0.2]], taybac: [[0.08, 9, 0.6], [0.44, 7, 0.4]] };
export const FLY_T = 4.8;
export const TIER = ['#ffffff', '#6fd3ff', '#ffb02e', '#ff5fd0'];
class Cam { cam = new THREE.PerspectiveCamera(60, 1, 0.3, 1600); h = 0; y = 0; fov = 0; shake = 0; roll = 0; fin = 0; mist = 0; dark = 0; init = false; }
/** Đồng bộ hình ảnh với trạng thái cuộc đua */
export class View {
  race: Race; world: World; rn: THREE.WebGLRenderer; shades: KartShadows; karts: KartView[] = []; fx = new Particles(); cams = new Map<number, Cam>(); t = 0; spin: number[] = [];
  boxes: THREE.InstancedMesh; pools: Record<'coco' | 'mud' | 'duck' | 'rice', THREE.InstancedMesh>; rings: { m: THREE.Mesh; t: number }[] = []; d = new THREE.Object3D(); bits = new Bits(); soft: Body[] = [];
  constructor(race: Race, rn: THREE.WebGLRenderer) {
    this.race = race; this.rn = rn; this.world = new World(race, rn); const s = this.world.scene; s.add(this.fx.mesh, this.bits.mesh);
    for (const k of race.karts) { const v = makeKart(k.e.char, k.e.kart); s.add(v.root, v.shadow); this.karts.push(v); this.spin.push(0); this.soft.push({ nod: new Spring(130, 11), tail: new Spring(70, 5), squash: new Spring(340, 15, 1), pitch: new Spring(110, 13), v: 0 }); }
    this.shades = new KartShadows(this.karts.map((v) => v.root), this.world.sun);
    const im = (g: THREE.BufferGeometry, n: number, m: THREE.Material = matte) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; s.add(o); return o; };
    this.boxes = im(gift(), Math.max(1, race.boxes.length)); this.pools = { coco: im(coco(), 24), mud: im(mud(), 40), duck: im(duck(), 60), rice: im(rice(), 60, glow) };
  }
  event(e: Ev) {
    const f = this.fx, c = this.cams.get(e.k);
    if (e.t === 'hit') { f.burst(e, 26, 7, 8, ['#ffd84a', '#ffffff', '#ff7a5c'], 0.35, 0.8); const q = this.soft[e.k]; if (q) q.squash.v = -4; if (c) c.shake = 1; }
    else if (e.t === 'wall') { f.burst(e, 8, 5, 4, ['#fff2b0', '#ffb84a'], 0.18, 0.4); if (c) c.shake = Math.max(c.shake, 0.5 * e.v); }
    else if (e.t === 'bump') f.burst(e, 5, 4, 4, ['#ffffff', '#ffe27a'], 0.2, 0.35);
    else if (e.t === 'block') f.burst(e, 18, 8, 6, ['#f3e2ae', '#d9b566'], 0.35, 0.7);
    else if (e.t === 'land') { const v = this.karts[e.k]; if (v) this.soft[e.k].squash.v = -5; f.burst(e, 10, 5, 2, ['#d8c4a0', '#f0e2c4'], 0.4, 0.5, 2); if (c) c.shake = Math.max(c.shake, 0.25); }
    else if (e.t === 'slot') { const k = this.race.karts[e.k], w = k ? k.v * 0.7 : 0, h = k?.h ?? 0; this.bits.burst(e, 16, ['#f2553a', '#ff7650', '#ffd65a', '#fff3d0'], 5, Math.sin(h) * w, Math.cos(h) * w); f.burst(e, 14, 6, 6, ['#ffe27a', '#ff7a5c', '#7ad8ff'], 0.25, 0.6); }
    else if (e.t === 'rice') f.burst(e, 14, 6, 6, ['#ffe27a', '#ff7a5c', '#7ad8ff'], 0.25, 0.6);
    else if (e.t === 'finish') f.burst(e, 70, 9, 13, ['#ff5a4d', '#ffd84a', '#5fd0ff', '#8be36a', '#ff7ac0'], 0.3, 1.8, 8);
    else if (e.t === 'boom') { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true })); m.position.set(e.x, e.y + 0.8, e.z); this.world.scene.add(m); this.rings.push({ m, t: 0 }); }
  }
  pose(k: Kart, a: number) { const h = k.ph + wrapAngle(k.h - k.ph) * a; return { x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a), z: lerp(k.pz, k.z, a), h }; }
  update(dt: number, a: number) {
    this.t += dt; const r = this.race, T = this.t; this.world.tick(T);
    r.karts.forEach((k, i) => {
      const v = this.karts[i], p = this.pose(k, a), s = damp(10, dt); v.root.position.set(p.x, p.y, p.z);
      const spin = k.stun > 0 ? (k.stun * 9) % 6.283 : 0; v.root.rotation.y = p.h + spin - k.drifting * 0.42 * (k.drifting ? 1 : 0); 
      if (r.track) { const q = r.track.at(k.loc.i + 2), o = r.track.at(k.loc.i - 2), sl = Math.atan2(q.y - o.y, 4 * r.track.ds) * Math.cos(k.h - r.track.at(k.loc.i).h); const u = this.soft[i]; v.tilt.rotation.x += ((k.air ? -k.vy * 0.022 : -sl) - (v.tilt.rotation.x - u.pitch.x)) * s; }
      const u = this.soft[i], acc = dt > 0 ? clamp((k.v - u.v) / dt, -45, 45) : 0, win = k.finished > 0 && k.rank <= 3, lost = k.finished > 0 && !win; u.v = k.v;
      const p0 = u.pitch.x; v.tilt.rotation.x += u.pitch.to(-acc * 0.0032, dt) - p0; v.tilt.rotation.z += (k.steer * (v.bike ? 0.34 : 0.07) + k.drifting * (v.bike ? 0.24 : 0.09) - v.tilt.rotation.z) * s; v.tilt.position.y = Math.abs(Math.sin(T * 17 + i)) * 0.025 * clamp(k.v / 12, 0, 1) + (win ? Math.abs(Math.sin(T * 6 + i)) * 0.22 : 0);
      v.head.rotation.z = -k.steer * 0.2 + Math.sin(T * 7 + i) * 0.03 + (win ? Math.sin(T * 6 + i) * 0.16 : 0); v.head.rotation.y = -k.steer * 0.35 + (win ? Math.sin(T * 3) * 0.3 : 0); v.head.rotation.x = u.nod.to(-acc * 0.009 + (k.boost > 0 ? -0.1 : 0) + (lost ? 0.34 : 0) + (k.stun > 0 ? Math.sin(T * 24) * 0.12 : 0), dt); v.head.position.y = 1.4 + v.lift + Math.sin(T * 9 + i * 2) * 0.02;
      if (v.tail) { v.tail.rotation.y = u.tail.to(k.steer * 0.75 + (win || k.boost > 0 ? Math.sin(T * 17) * 0.55 : Math.sin(T * 3.1 + i) * 0.14), dt); v.tail.rotation.x = clamp(k.v / k.max, 0, 1) * 0.16 + u.nod.x * 0.5; } v.turn(k.steer);
      v.face(k.stun > 0 ? 'hurt' : win ? 'happy' : lost ? 'sad' : k.boost > 0 ? 'happy' : k.drifting ? 'focus' : 'ok'); const bl = (T * 0.9 + i * 1.37) % 3.1; v.eyes.scale.y = v.mood === 'ok' && bl < 0.13 ? 0.1 : 1;
      const sq = clamp(u.squash.to(k.air ? 1.07 : 1 + Math.sin(T * 11 + i) * 0.012, dt), 0.6, 1.3); v.tilt.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); v.body.rotation.z = -k.steer * 0.1;
      this.spin[i] += k.v * dt * 2.4; v.wheels.forEach((w, n) => { w.rotation.x = this.spin[i]; w.rotation.y = n < 2 ? -k.steer * 0.42 : 0; });
      v.hat.visible = k.shield > 0; v.hat.rotation.y = T * 3; const g = r.track ? r.track.height(k.loc) : 0; v.shadow.position.set(p.x, g + 0.06, p.z); v.shadow.rotation.y = v.root.rotation.y;
      const blink = k.safe > 0 && k.stun <= 0 && Math.floor(T * 14) % 2 === 0; v.tilt.visible = !blink;
      const fx = Math.sin(p.h), fz = Math.cos(p.h);
      if (k.drifting && !k.air && Math.random() < dt * 90) for (const q of [-1, 1]) this.fx.add(p.x - fx * 1 - fz * (v.bike ? 0.25 : 0.9) * q, p.y + 0.2, p.z - fz * 1 + fx * (v.bike ? 0.25 : 0.9) * q, 2.4, 3, TIER[k.tier], 0.17 + k.tier * 0.05, 0.35);
      if (k.boost > 0) for (let n = 0; n < Math.ceil(dt * 90); n++) for (const q of [-1, 1]) this.fx.add(p.x - fx * 1.9 + fz * 0.36 * q, p.y + 0.6, p.z - fz * 1.9 - fx * 0.36 * q, 1.2, 0.6, Math.random() < 0.5 ? '#ffd84a' : '#ff6a2a', 0.34, 0.26, 0);
      if (r.track && Math.abs(k.loc.d) > r.track.half + 0.3 && k.v > 8 && Math.random() < dt * 40) this.fx.add(p.x - fx, p.y + 0.2, p.z - fz, 2, 2.4, '#cdb98c', 0.4, 0.5, 2);
      if (k.stun > 0 && Math.random() < dt * 20) this.fx.add(p.x, p.y + 3, p.z, 2, 1, '#ffe27a', 0.2, 0.5, 0);
    });
    const D = this.d, put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry = 0, s = 1, rx = 0) => { D.position.set(x, y, z); D.rotation.set(rx, ry, 0, 'YXZ'); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); };
    r.boxes.forEach((b, i) => put(this.boxes, i, b.x, b.y + 1.25 + Math.sin(T * 2.4 + i) * 0.16, b.z, T * 1.6 + i, b.cd > 0 ? (b.cd < 0.4 ? 1 - b.cd / 0.4 : 0.0001) : 1)); this.boxes.count = r.boxes.length; this.boxes.instanceMatrix.needsUpdate = true;
    const pl = this.pools; pl.coco.count = Math.min(24, r.coconuts.length); r.coconuts.slice(0, 24).forEach((c, i) => put(pl.coco, i, c.x, c.y + 0.75, c.z, c.h, 1, T * 22)); pl.mud.count = Math.min(40, r.muds.length); r.muds.slice(0, 40).forEach((m, i) => put(pl.mud, i, m.x, m.y + 0.04, m.z, i, Math.min(1, m.t * 5 + 0.1)));
    let n = 0; for (const f of r.ducks) for (let i = 0; i < DUCKS_N && n < 60; i++) { const p = r.duckPos(f, i), dir = Math.cos(f.t * 0.75 - i * 0.28) > 0 ? 1 : -1; put(pl.duck, n++, p.x, f.y + Math.abs(Math.sin(T * 9 + i)) * 0.22, p.z, Math.atan2(f.rx * dir, f.rz * dir), 1.15 * Math.min(1, f.t * 4, (9 - f.t) * 3 + 0.01)); } pl.duck.count = n;
    pl.rice.count = Math.min(60, r.rices.length); r.rices.slice(0, 60).forEach((q, i) => put(pl.rice, i, q.x, 0.5 + Math.sin(T * 3 + i) * 0.15 + (q.t < 0 ? -q.t * 4 : 0), q.z, T * 2 + i, 1.3)); for (const m of Object.values(pl)) m.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter((o) => { o.t += dt * 2.2; o.m.scale.setScalar(1 + o.t * 16); (o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t; if (o.t >= 1) { this.world.scene.remove(o.m); o.m.geometry.dispose(); return false; } return true; }); this.fx.step(dt); this.bits.step(dt); this.shades.render(this.rn);
  }
  /** Sương mù và độ tối hầm riêng cho từng ô màn hình */
  mood(id: number, px: number) {
    const c = this.cams.get(id); if (!c) return; this.world.mood(c.mist, c.dark); this.world.cull(c.cam.position, this.rn.shadowMap.needsUpdate, px > 750 ? 1 : 0.8);
    /* Xe bám đuôi lọt vào giữa camera và xe mình thì ẩn trong ô này, không thì nó che hết đường */
    const q = c.cam.position, me = this.karts[id].root.position, dx = me.x - q.x, dz = me.z - q.z, l = Math.hypot(dx, dz) || 1;
    this.karts.forEach((v, i) => { const o = v.root.position, x = o.x - q.x, z = o.z - q.z, f = (x * dx + z * dz) / l, d = Math.abs(x * dz - z * dx) / l; v.root.visible = i === id || f < -3 || f > l - 2.2 || d > 2.8;
      /* Lông thưa dần theo cỡ cái đầu trên màn hình (điểm ảnh) */ const s = (1.6 * px) / (Math.hypot(x, z) * 2 * Math.tan((c.cam.fov * Math.PI) / 360)), n = s > 190 ? 0 : s > 90 ? 1 : s > 34 ? 2 : 3; for (const m of v.furs) { m.visible = n < 3; if (n < 3) m.geometry = m.userData.fur[n]; } });
  }
  introCam = new THREE.PerspectiveCamera(55, 1, 0.3, 1600);
  /** Đoạn phim giới thiệu đường đua: hai cảnh bay dọc đường rồi lướt trước mặt dàn xe. u từ 0 đến 1 */
  intro(u: number, aspect: number) {
    const t = this.race.track, c = this.introCam, W = this.world, shot = t ? Math.min(2, Math.floor(u * 3)) : 2, k = t ? u * 3 - shot : u, F = t && FLY[t.def.theme]; c.aspect = aspect; c.fov = 55; let mist = 0, dark = 0;
    if (t && F && shot < 2) { const [f, hi, yaw] = F[shot], s = f * t.len + k * 26, p = t.atS(s), q = t.atS(s + 22); c.position.set(p.x, p.y + hi + k * 1.2, p.z); c.lookAt(q.x, (p.y + q.y) / 2 + hi * 0.62, q.z); c.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, -yaw * (1.25 - k * 0.5)); const i = Math.round((s / t.len) * t.n) % t.n; mist = W.mist[i] * 0.6; dark = W.dark[i]; }
    else { let x = 0, z = 0, y = 0; for (const o of this.race.karts) { x += o.x / this.race.karts.length; z += o.z / this.race.karts.length; y += o.y / this.race.karts.length; } const h = this.race.karts[0].h, e = k * k * (3 - 2 * k), a = h + (t ? 0.5 - e * 0.75 : k * 1.5), D = t ? 17 - e * 3 : 34 - e * 6; c.position.set(x + Math.sin(a) * D, y + (t ? 2.4 + e * 1.6 : 9), z + Math.cos(a) * D); c.lookAt(x, y + 1.1, z); }
    c.updateProjectionMatrix(); return { cam: c, pre: () => { W.mood(mist, dark); W.cull(c.position, this.rn.shadowMap.needsUpdate); for (const v of this.karts) { v.root.visible = true; for (const m of v.furs) { m.visible = shot === 2; m.geometry = m.userData.fur[1]; } } } };
  }
  /** Nghiêng máy quay khi vào cua, tắt được nếu người chơi bị chóng mặt */
  tilt = true;
  camera(id: number, aspect: number, dt: number, a: number) {
    let c = this.cams.get(id); if (!c) this.cams.set(id, (c = new Cam())); const k = this.race.karts[id], p = this.pose(k, a), look = k.inp.look && k.e.human && !k.auto && !k.finished ? Math.PI : 0;
    const W = this.world, li = k.loc.i % W.mist.length; c.mist += (W.mist[li] - c.mist) * damp(1.6, dt); c.dark += (W.dark[li] - c.dark) * damp(3, dt); const want = p.h - k.drifting * 0.16; if (!c.init) { c.h = want; c.y = p.y; c.init = true; } c.h = wrapAngle(c.h + wrapAngle(want - c.h) * damp(7, dt)); c.y += (p.y - c.y) * damp(9, dt);
    let h = c.h + look, dist = 7.6, hi = 3.7; c.fin = k.finished ? c.fin + dt : 0; if (c.fin > 0) { /* vòng ra trước mặt để thấy nét mặt lúc về đích */ const u = clamp((c.fin - 0.35) / 1.5, 0, 1), e = u * u * (3 - 2 * u); h += e * (Math.PI - 0.45) + Math.sin(c.fin * 0.5) * 0.35 * e; dist -= e * 0.8; hi -= e * 1.7; } if (this.race.time < -1) { const u = clamp((-1 - this.race.time) / 3, 0, 1), e = u * u * (3 - 2 * u); h += e * 2.4; dist += e * 6; hi += e * 3; }
    const base = aspect > 2.4 ? 44 : aspect < 1.1 ? 70 : 58; c.fov += ((k.boost > 0 ? 11 : 0) + clamp(k.v / k.max, 0, 1) * 4 - c.fov) * damp(5, dt); c.shake *= 1 - damp(6, dt); const q = c.cam, j = c.shake * 0.35;
    q.position.set(p.x - Math.sin(h) * dist + (Math.random() - 0.5) * j, c.y + hi + (Math.random() - 0.5) * j, p.z - Math.cos(h) * dist); const near = c.fin > 0 ? 5 * (1 - clamp((c.fin - 0.35) / 1.5, 0, 1)) : 5; q.lookAt(p.x + Math.sin(h) * near, c.y + 1.5, p.z + Math.cos(h) * near); c.roll += ((this.tilt && !k.finished ? k.steer * 0.022 + k.drifting * 0.04 : 0) * clamp(k.v / 20, 0, 1) - c.roll) * damp(4, dt); q.rotateZ(c.roll); q.fov = base + c.fov; q.aspect = aspect; q.updateProjectionMatrix(); return q;
  }
  dispose() { this.world.dispose(); this.shades.dispose(); for (const m of [this.boxes, ...Object.values(this.pools), this.fx.mesh, this.bits.mesh]) { m.geometry.dispose(); m.dispose(); } }
}
