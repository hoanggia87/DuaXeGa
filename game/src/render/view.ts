import * as THREE from 'three';
import { World } from './world.ts';
import { makeKart, type KartView } from './animals.ts';
import { Mesher, matte, glow, BALL } from './mesher.ts';
import { Sprites } from './soft.ts';
import { KartShadows } from './materials.ts';
import { DUCKS_N, type Ev, type Kart, type Race } from '../sim/race.ts';
import { clamp, damp, lerp, wrapAngle } from '../sim/math.ts';

const M = new Mesher();
const boxGeo = (() => { M.rbox('#ff7a5c', [0, 0, 0], [1.5, 1.35, 1.5], 0.22); M.rbox('#ffe27a', [0, 0, 0], [1.56, 1.4, 0.34], 0.08); M.rbox('#ffe27a', [0, 0, 0], [0.34, 1.4, 1.56], 0.08); M.pair('#ffe27a', [0.3, 0.86, 0], [0.34, 0.2, 0.14], [0, 0, 0.4]); return M.build(); })();
const riceGeo = (() => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.3; M.cyl('#c9a23a', [Math.sin(a) * 0.6, 0.6, 0], 0.05, 0.06, 1.5, [0, 0, -a], 5); for (let k = 0; k < 4; k++) M.ball('#ffd23f', [Math.sin(a) * (1 + k * 0.17), 1.05 + k * 0.2, 0], [0.13, 0.18, 0.13], [0, 0, -a], '#fff0a0'); } M.torus('#d8432b', [0, 0.35, 0], 0.17, 0.07, [Math.PI / 2, 0, 0]); return M.build(); })();
const cocoGeo = (() => { M.ball('#7b4f2c', [0, 0, 0], 0.75, undefined, '#a8733f'); for (const [x, z] of [[0.2, 0.15], [-0.2, 0.15], [0, -0.2]]) M.ball('#2f1c10', [x, 0.68, z], 0.1); return M.build(); })();
const mudGeo = (() => { M.cyl('#6a4326', [0, 0.05, 0], 1.7, 1.9, 0.1, undefined, 20); for (const [x, z, s] of [[1.4, 0.8, 0.8], [-1.3, 0.9, 0.9], [0.2, -1.5, 0.8]]) M.cyl('#6a4326', [x, 0.05, z], s, s, 0.1, undefined, 14); M.ball('#8a5c37', [0.4, 0.1, 0.2], [0.6, 0.1, 0.5]); return M.build(); })();
const duckGeo = (() => { M.ball('#fbf7ea', [0, 0.6, 0], [0.5, 0.45, 0.75]); M.ball('#fbf7ea', [0, 1.2, 0.5], 0.36); M.ball('#f2952c', [0, 1.12, 0.88], [0.17, 0.08, 0.24]); M.pair('#1c1c22', [0.17, 1.3, 0.75], 0.06); M.pair('#efe8d4', [0.44, 0.65, -0.05], [0.12, 0.28, 0.5]); M.pair('#f2952c', [0.2, 0.08, 0.1], [0.12, 0.06, 0.2]); M.cone('#fbf7ea', [0, 0.85, -0.75], 0.2, 0.4, [-1.1, 0, 0]); return M.build(); })();

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; g: number; c: THREE.Color }
const MAXP = 700;
class Particles {
  list: P[] = []; sp = new Sprites(MAXP, true); mesh = this.sp.mesh;
  add(x: number, y: number, z: number, v: number, up: number, c: string, s: number, T: number, g = 9) { if (this.list.length >= MAXP) return; const r = () => (Math.random() - 0.5) * 2; this.list.push({ x, y, z, vx: r() * v, vy: up * (0.5 + Math.random() * 0.7), vz: r() * v, t: 0, T: T * (0.7 + Math.random() * 0.5), s: s * (0.6 + Math.random() * 0.7), g, c: new THREE.Color(c) }); }
  burst(e: { x: number; y: number; z: number }, n: number, v: number, up: number, cols: string[], s: number, T: number, g = 9) { for (let i = 0; i < n; i++) this.add(e.x, e.y + 0.8, e.z, v, up, cols[i % cols.length], s, T, g); }
  step(dt: number) { this.list = this.list.filter((p) => (p.t += dt) < p.T); this.list.forEach((p, i) => { p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = p.t / p.T, smoke = p.g > 0 && p.g < 5; this.sp.put(i, p.x, p.y, p.z, p.s * (smoke ? 1.4 + u * 2.2 : 1.9 * (1 - u * 0.7)), p.c, smoke ? 0.4 * (1 - u) : -(1 - u), smoke ? 1 : 2.2); }); this.sp.done(this.list.length); }
}
export const TIER = ['#ffffff', '#6fd3ff', '#ffb02e', '#ff5fd0'];
class Cam { cam = new THREE.PerspectiveCamera(60, 1, 0.3, 1600); h = 0; y = 0; fov = 0; shake = 0; mist = 0; dark = 0; init = false; }
/** Đồng bộ hình ảnh với trạng thái cuộc đua */
export class View {
  race: Race; world: World; rn: THREE.WebGLRenderer; shades: KartShadows; karts: KartView[] = []; fx = new Particles(); cams = new Map<number, Cam>(); t = 0; spin: number[] = [];
  boxes: THREE.InstancedMesh; pools: Record<'coco' | 'mud' | 'duck' | 'rice', THREE.InstancedMesh>; rings: { m: THREE.Mesh; t: number }[] = []; d = new THREE.Object3D();
  constructor(race: Race, rn: THREE.WebGLRenderer) {
    this.race = race; this.rn = rn; this.world = new World(race, rn); const s = this.world.scene; s.add(this.fx.mesh);
    for (const k of race.karts) { const v = makeKart(k.e.char, k.e.kart); s.add(v.root, v.shadow); this.karts.push(v); this.spin.push(0); }
    this.shades = new KartShadows(this.karts.map((v) => v.root), this.world.sun);
    const im = (g: THREE.BufferGeometry, n: number, m: THREE.Material = matte) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; s.add(o); return o; };
    this.boxes = im(boxGeo, Math.max(1, race.boxes.length)); this.pools = { coco: im(cocoGeo, 24), mud: im(mudGeo, 40), duck: im(duckGeo, 60), rice: im(riceGeo, 60, glow) };
  }
  event(e: Ev) {
    const f = this.fx, c = this.cams.get(e.k);
    if (e.t === 'hit') { f.burst(e, 26, 7, 8, ['#ffd84a', '#ffffff', '#ff7a5c'], 0.35, 0.8); if (c) c.shake = 1; }
    else if (e.t === 'wall') { f.burst(e, 8, 5, 4, ['#fff2b0', '#ffb84a'], 0.18, 0.4); if (c) c.shake = Math.max(c.shake, 0.5 * e.v); }
    else if (e.t === 'bump') f.burst(e, 5, 4, 4, ['#ffffff', '#ffe27a'], 0.2, 0.35);
    else if (e.t === 'block') f.burst(e, 18, 8, 6, ['#f3e2ae', '#d9b566'], 0.35, 0.7);
    else if (e.t === 'land') { const v = this.karts[e.k]; if (v) v.tilt.scale.y = 0.76; f.burst(e, 10, 5, 2, ['#d8c4a0', '#f0e2c4'], 0.4, 0.5, 2); if (c) c.shake = Math.max(c.shake, 0.25); }
    else if (e.t === 'slot' || e.t === 'rice') f.burst(e, 14, 6, 6, ['#ffe27a', '#ff7a5c', '#7ad8ff'], 0.25, 0.6);
    else if (e.t === 'finish') f.burst(e, 70, 9, 13, ['#ff5a4d', '#ffd84a', '#5fd0ff', '#8be36a', '#ff7ac0'], 0.3, 1.8, 8);
    else if (e.t === 'boom') { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true })); m.position.set(e.x, e.y + 0.8, e.z); this.world.scene.add(m); this.rings.push({ m, t: 0 }); }
  }
  pose(k: Kart, a: number) { const h = k.ph + wrapAngle(k.h - k.ph) * a; return { x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a), z: lerp(k.pz, k.z, a), h }; }
  update(dt: number, a: number) {
    this.t += dt; const r = this.race, T = this.t; this.world.tick(T);
    r.karts.forEach((k, i) => {
      const v = this.karts[i], p = this.pose(k, a), s = damp(10, dt); v.root.position.set(p.x, p.y, p.z);
      const spin = k.stun > 0 ? (k.stun * 9) % 6.283 : 0; v.root.rotation.y = p.h + spin - k.drifting * 0.42 * (k.drifting ? 1 : 0); 
      if (r.track) { const q = r.track.at(k.loc.i + 2), o = r.track.at(k.loc.i - 2), sl = Math.atan2(q.y - o.y, 4 * r.track.ds) * Math.cos(k.h - r.track.at(k.loc.i).h); v.tilt.rotation.x += ((k.air ? -k.vy * 0.022 : -sl) - v.tilt.rotation.x) * s; }
      v.tilt.rotation.z += (k.steer * (v.bike ? 0.34 : 0.07) + k.drifting * (v.bike ? 0.24 : 0.09) - v.tilt.rotation.z) * s; v.tilt.position.y = Math.abs(Math.sin(T * 17 + i)) * 0.025 * clamp(k.v / 12, 0, 1);
      v.head.rotation.z = -k.steer * 0.2 + Math.sin(T * 7 + i) * 0.03; v.head.rotation.y = -k.steer * 0.35 + (k.finished ? Math.sin(T * 6) * 0.3 : 0); v.head.position.y = 1.4 + v.lift + Math.sin(T * 9 + i * 2) * 0.02 + (k.finished ? Math.abs(Math.sin(T * 6)) * 0.12 : 0);
      const bl = (T * 0.9 + i * 1.37) % 3.1; v.eyes.scale.y = k.stun > 0 ? 0.25 : bl < 0.13 ? 0.1 : 1; const sq = k.air ? 1.07 : 1 + Math.sin(T * 11 + i) * 0.012; v.tilt.scale.y += (sq - v.tilt.scale.y) * damp(k.air ? 9 : 14, dt); v.body.rotation.z = -k.steer * 0.1;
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
    this.rings = this.rings.filter((o) => { o.t += dt * 2.2; o.m.scale.setScalar(1 + o.t * 16); (o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t; if (o.t >= 1) { this.world.scene.remove(o.m); o.m.geometry.dispose(); return false; } return true; }); this.fx.step(dt); this.shades.render(this.rn);
  }
  /** Sương mù và độ tối hầm riêng cho từng ô màn hình */
  mood(id: number, px: number) {
    const c = this.cams.get(id); if (!c) return; this.world.mood(c.mist, c.dark);
    /* Xe bám đuôi lọt vào giữa camera và xe mình thì ẩn trong ô này, không thì nó che hết đường */
    const q = c.cam.position, me = this.karts[id].root.position, dx = me.x - q.x, dz = me.z - q.z, l = Math.hypot(dx, dz) || 1;
    this.karts.forEach((v, i) => { const o = v.root.position, x = o.x - q.x, z = o.z - q.z, f = (x * dx + z * dz) / l, d = Math.abs(x * dz - z * dx) / l; v.root.visible = i === id || f < -3 || f > l - 2.2 || d > 2.8;
      /* Lông thưa dần theo cỡ cái đầu trên màn hình (điểm ảnh) */ const s = (1.6 * px) / (Math.hypot(x, z) * 2 * Math.tan((c.cam.fov * Math.PI) / 360)), n = s > 190 ? 0 : s > 90 ? 1 : s > 34 ? 2 : 3; for (const m of v.furs) { m.visible = n < 3; if (n < 3) m.geometry = m.userData.fur[n]; } });
  }
  camera(id: number, aspect: number, dt: number, a: number) {
    let c = this.cams.get(id); if (!c) this.cams.set(id, (c = new Cam())); const k = this.race.karts[id], p = this.pose(k, a), look = k.inp.look && k.e.human && !k.auto && !k.finished ? Math.PI : 0;
    const W = this.world, li = k.loc.i % W.mist.length; c.mist += (W.mist[li] - c.mist) * damp(1.6, dt); c.dark += (W.dark[li] - c.dark) * damp(3, dt); const want = p.h - k.drifting * 0.16; if (!c.init) { c.h = want; c.y = p.y; c.init = true; } c.h = wrapAngle(c.h + wrapAngle(want - c.h) * damp(7, dt)); c.y += (p.y - c.y) * damp(9, dt);
    let h = c.h + look, dist = 7.6, hi = 3.7; if (k.finished) { h += this.t * 0.35; dist = 8.5; hi = 3; } if (this.race.time < -1) { const u = clamp((-1 - this.race.time) / 3, 0, 1), e = u * u * (3 - 2 * u); h += e * 2.4; dist += e * 6; hi += e * 3; }
    const base = aspect > 2.4 ? 44 : aspect < 1.1 ? 70 : 58; c.fov += ((k.boost > 0 ? 11 : 0) + clamp(k.v / k.max, 0, 1) * 4 - c.fov) * damp(5, dt); c.shake *= 1 - damp(6, dt); const q = c.cam, j = c.shake * 0.35;
    q.position.set(p.x - Math.sin(h) * dist + (Math.random() - 0.5) * j, c.y + hi + (Math.random() - 0.5) * j, p.z - Math.cos(h) * dist); q.lookAt(p.x + Math.sin(h) * 5, c.y + 1.5, p.z + Math.cos(h) * 5); q.fov = base + c.fov; q.aspect = aspect; q.updateProjectionMatrix(); return q;
  }
  dispose() { this.world.dispose(); this.shades.dispose(); this.fx.mesh.dispose(); }
}
void BALL;
