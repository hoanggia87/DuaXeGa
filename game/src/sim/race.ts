import { clamp, damp, wrapAngle, Rng } from './math.ts';
import { Track, type Loc, type TrackDef } from './track.ts';
import { charById, type CharId, type Character } from './characters.ts';
import { kartById, mix, type KartId } from './karts.ts';
import { HERD, rollItem, type ItemId } from './items.ts';
import { botDrive } from './bot.ts';

export interface Input { x: number; gas: boolean; brake: boolean; drift: boolean; item: boolean; look: boolean; nitro: boolean }
export const noInput = (): Input => ({ x: 0, gas: false, brake: false, drift: false, item: false, look: false, nitro: false });
export type Diff = 'easy' | 'normal' | 'hard';
export type Mode = 'race' | 'rice';
export type EvType = 'count' | 'go' | 'hit' | 'wall' | 'bump' | 'boost' | 'tier' | 'item' | 'use' | 'block' | 'lap' | 'finish' | 'land' | 'boom' | 'rice' | 'draft' | 'over' | 'slot' | 'mud' | 'full' | 'nitro';
export interface Ev { t: EvType; k: number; v: number; x: number; y: number; z: number; id?: ItemId }
export interface Entrant { char: CharId; kart?: KartId; human: boolean; slot: number; name: string }

export const DRIFT_T = [0.7, 1.5, 2.5];
const DRIFT_BOOST = [0.6, 1.1, 1.8];
/** Số giây drift để đầy ống Nitro, và số giây phóng khi xả */
const NITRO_FILL = 3.2; export const NITRO_T = 2.2;
const G = 30;

export class Kart {
  id: number; e: Entrant; c: Character;
  x = 0; y = 0; z = 0; h = 0; v = 0; vy = 0; air = false; kx = 0; kz = 0;
  px = 0; py = 0; pz = 0; ph = 0;
  inp: Input = noInput(); prevItem = false; prevDrift = false; steer = 0;
  loc: Loc = { i: 0, s: 0, d: 0 }; lap = 0; dist = 0; rank = 1; finished = 0;
  drifting = 0; charge = 0; tier = 0; boost = 0; stun = 0; safe = 0; shield = 0; draft = 0; mud = 0;
  /** Ống Nitro 0..1, và số giây còn đang xả */ nitro = 0; nos = 0; prevNitro = false;
  item: ItemId | null = null; itemN = 0; roll = 0; wallCd = 0; startAt = -9;
  rice = 3; mul = 1; stuck = 0; auto = false;
  // Bot
  lane = 0; laneT = 0; useT = 0; skill = 0.7;
  slide: number; max: number; acc: number; trn: number; drf: number; mass: number;
  constructor(id: number, e: Entrant) {
    this.id = id; this.e = e; const ch = (this.c = charById(e.char)), kd = kartById(e.kart), c = { speed: mix(ch, kd, 'speed'), accel: mix(ch, kd, 'accel'), turn: mix(ch, kd, 'turn'), drift: mix(ch, kd, 'drift'), weight: mix(ch, kd, 'weight') }; this.slide = c.drift;
    this.max = 30.4 + c.speed * 0.5; this.acc = 13 + c.accel * 2.6; this.trn = 1.7 + c.turn * 0.09; this.drf = 0.8 + c.drift * 0.08; this.mass = 0.6 + c.weight * 0.22;
  }
  get bot() { return !this.e.human || this.auto; }
}
export interface Coconut { x: number; y: number; z: number; h: number; i: number; owner: number; target: number; life: number }
export interface Mud { x: number; y: number; z: number; owner: number; t: number }
/** Gói quà bị lấy thì bao nhiêu giây sau hiện lại */
export const HIEN_LAI = 1;
export interface Ducks { x: number; y: number; z: number; rx: number; rz: number; w: number; owner: number; t: number; /** loài, thứ tự trong HERD */ kind: number; /** đang ở đoạn nào của đường đi qua lại */ ph: number }
export interface Box { x: number; y: number; z: number; s: number; d: number; cd: number }
export interface Rice { x: number; z: number; t: number }
export const ARENA = { R: 56, obs: [[0, 0, 7], [26, 18, 4], [-26, 18, 4], [26, -18, 4], [-26, -18, 4], [0, 36, 3.2], [0, -36, 3.2]] as [number, number, number][] };
const DIFF = { easy: { m: 0.87, s: 0.4 }, normal: { m: 0.945, s: 0.7 }, hard: { m: 0.995, s: 0.95 } };

export class Race {
  mode: Mode; track: Track | null; laps: number; rng: Rng; karts: Kart[] = []; order: Kart[] = [];
  time = -4; done = false; endT = 0; evs: Ev[] = []; left = 120; diff: Diff;
  coconuts: Coconut[] = []; muds: Mud[] = []; ducks: Ducks[] = []; boxes: Box[] = []; rices: Rice[] = []; riceT = 0;
  pads: { s: number; d: number }[] = []; jumps: number[] = [];
  constructor(o: { mode: Mode; track: TrackDef; laps: number; diff: Diff; seed: number; entrants: Entrant[] }) {
    this.mode = o.mode; this.laps = o.laps; this.diff = o.diff; this.rng = new Rng(o.seed);
    this.track = o.mode === 'race' ? new Track(o.track) : null;
    const t = this.track;
    if (t) {
      for (const f of o.track.boxes) for (const d of [-0.66, -0.22, 0.22, 0.66]) { const s = f * t.len; this.boxes.push({ ...t.point(s, d * t.half), s, d: d * t.half, cd: 0 }); }
      this.pads = o.track.pads.map(([f, d]) => ({ s: t.straight(f), d }));
      this.jumps = o.track.jumps.map((f) => t.straight(f));
    } else {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 44 : 17; this.boxes.push({ x: Math.sin(a) * r, y: 0, z: Math.cos(a) * r, s: 0, d: 0, cd: 0 }); }
      for (let i = 0; i < 8; i++) this.addRice();
    }
    o.entrants.forEach((e, i) => {
      const k = new Kart(i, e);
      if (t) {
        const s = -7 - Math.floor(i / 2) * 5.5 - (i % 2) * 2.4, d = i % 2 ? 2.8 : -2.8, p = t.point(s, d);
        k.x = p.x; k.z = p.z; k.h = t.atS(s).h; k.loc = t.locate(k.x, k.z); k.y = t.height(k.loc); k.lap = -1; k.dist = k.loc.s - t.len;
      } else { const a = (i / o.entrants.length) * Math.PI * 2; k.x = Math.sin(a) * 48; k.z = Math.cos(a) * 48; k.h = a + Math.PI; }
      k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h;
      k.skill = clamp(DIFF[o.diff].s + this.rng.range(-0.15, 0.15), 0.2, 1);
      k.mul = DIFF[o.diff].m + this.rng.range(-0.025, 0.025);
      this.karts.push(k);
    });
    this.rankAll();
  }
  emit(t: EvType, k: Kart | null, v = 0, id?: ItemId) { this.evs.push({ t, k: k?.id ?? -1, v, x: k?.x ?? 0, y: k?.y ?? 0, z: k?.z ?? 0, id }); }
  addRice(x?: number, z?: number) {
    if (x === undefined) for (let i = 0; i < 20; i++) {
      const a = this.rng.range(0, 6.283), r = this.rng.range(10, ARENA.R - 5); x = Math.sin(a) * r; z = Math.cos(a) * r;
      if (ARENA.obs.every(([ox, oz, or]) => Math.hypot(x! - ox, z! - oz) > or + 2.5)) break;
    }
    this.rices.push({ x: x!, z: z!, t: 0 });
  }
  addBoost(k: Kart, t: number) { k.boost = Math.max(k.boost, t); this.emit('boost', k, t); }
  /** Trúng đòn. Trả về false nếu được đỡ. */
  hit(k: Kart, dur: number) {
    if (k.safe > 0 || k.finished) return false;
    if (k.shield > 0) { k.shield = 0; k.safe = 1; this.emit('block', k); return false; }
    k.stun = dur * (k.c.id === 'heo' ? 0.75 : 1); k.safe = k.stun + 1.6; k.drifting = 0; k.charge = 0; k.tier = 0; k.boost = 0; k.nos = 0;
    this.emit('hit', k);
    if (this.mode === 'rice') {
      const n = Math.min(2, k.rice); k.rice -= n;
      for (let i = 0; i < n; i++) {
        const a = this.rng.range(0, 6.283); let x = k.x + Math.sin(a) * 5, z = k.z + Math.cos(a) * 5; const r = Math.hypot(x, z);
        if (r > ARENA.R - 3) { x *= (ARENA.R - 3) / r; z *= (ARENA.R - 3) / r; }
        this.rices.push({ x, z, t: -0.8 });
      }
    }
    return true;
  }
  step(dt: number) {
    const was = this.time; this.time += dt;
    if (this.time < 0) {
      const n = Math.ceil(-this.time); if (n <= 3 && n !== Math.ceil(-was)) this.emit('count', null, n);
      for (const k of this.karts) { if (k.inp.drift && !k.prevDrift) k.startAt = this.time; k.prevDrift = k.inp.drift; k.steer += (k.inp.x - k.steer) * damp(12, dt); }
      return;
    }
    if (was < 0) {
      this.emit('go', null);
      for (const k of this.karts) if ((k.bot ? -this.rng.range(0.1, 1.6) : k.startAt) > -0.6) { k.v = 16; this.addBoost(k, 1); }
    }
    for (const k of this.karts) { k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h; if (k.bot || k.finished) botDrive(this, k, dt); this.stepKart(k, dt); }
    this.bumps(); this.pickups(dt); this.stepItems(dt); this.rankAll();
    if (this.mode === 'rice') {
      this.left -= dt; this.riceT -= dt;
      if (this.riceT <= 0 && this.rices.length < 14) { this.riceT = 2; this.addRice(); }
      if (this.left <= 0 && !this.done) { this.done = true; this.emit('over', null); }
    } else if (!this.done) {
      // Mọi người chơi đã về đích thì chốt sau vài giây
      if (this.karts.every((k) => k.finished || k.bot)) { if (this.karts.some((k) => k.finished)) this.endT += dt; }
      const humans = this.karts.some((k) => k.e.human);
      if (this.karts.every((k) => k.finished) || (humans && this.endT > 4)) { this.done = true; this.emit('over', null); }
    }
  }
  stepKart(k: Kart, dt: number) {
    const inp = k.inp, t = this.track;
    for (const f of ['boost', 'safe', 'shield', 'mud', 'nos', 'wallCd'] as const) if (k[f] > 0) k[f] = Math.max(0, k[f] - dt);
    if (k.roll > 0 && (k.roll -= dt) <= 0) {
      const pos = (k.rank - 1) / Math.max(1, this.karts.length - 1), r = rollItem(pos, this.rng); k.item = r.id; k.itemN = r.n; k.useT = this.rng.range(0.8, 4); this.emit('item', k, r.n, r.id);
    }
    k.steer += (clamp(inp.x, -1, 1) - k.steer) * damp(k.e.human ? 13 : 9, dt);
    const stunned = k.stun > 0; if (stunned) k.stun = Math.max(0, k.stun - dt);
    const off = !!t && Math.abs(k.loc.d) > t.half + 0.3;
    let max = k.max * (k.bot ? this.pace(k) : 1) * (1 + (this.mode === 'rice' ? -0.22 : 0));
    if (k.boost > 0) max *= k.nos > 0 ? 1.42 : 1.32; else if (off) max *= 0.62;
    if (k.mud > 0) max *= 0.55;
    if (stunned) k.v *= 1 - damp(3.2, dt);
    else if (k.boost > 0 && k.v < max) k.v = Math.min(max, k.v + 46 * dt);
    else if (inp.brake && !k.drifting) k.v = k.v > 0.5 ? Math.max(0, k.v - 44 * dt) : Math.max(-9, k.v - 14 * dt);
    else if (inp.gas) { if (k.v < max) k.v = Math.min(max, k.v + k.acc * dt * (k.v < 0 ? 2 : 1.08 - 0.85 * (k.v / max))); }
    else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 9 * dt);
    if (k.v > max) k.v += (max - k.v) * damp(k.mud > 0 ? 5 : off ? 3.5 : 1.6, dt);
    // Xả Nitro: chỉ bấm được khi ống đầy
    const fire = inp.nitro && !k.prevNitro; k.prevNitro = inp.nitro;
    if (fire && k.nitro >= 1 && !stunned && !k.finished) { k.nitro = 0; k.nos = NITRO_T; this.addBoost(k, NITRO_T); this.emit('nitro', k); }
    // Drift
    const press = inp.drift && !k.prevDrift; k.prevDrift = inp.drift;
    if (!stunned) {
      if (press && !k.air && k.v > 9) { k.vy = 4.2; k.air = true; }
      if (inp.drift && !k.drifting && Math.abs(k.steer) > 0.3 && k.v > 13) { k.drifting = Math.sign(k.steer); k.charge = 0; k.tier = 0; }
      if (k.drifting) {
        if (inp.drift && k.v > 10) {
          if (!k.air && k.nos <= 0 && k.nitro < 1 && (k.nitro = Math.min(1, k.nitro + (dt * k.drf) / NITRO_FILL)) >= 1) this.emit('full', k);
          if (!k.air) k.charge += dt * k.drf * (0.75 + 0.45 * Math.max(0, k.steer * k.drifting));
          const n = DRIFT_T.filter((q) => k.charge >= q).length; if (n > k.tier) { k.tier = n; this.emit('tier', k, n); }
        } else { if (!inp.drift && k.tier) this.addBoost(k, DRIFT_BOOST[k.tier - 1]); k.drifting = 0; k.charge = 0; k.tier = 0; }
      }
      const sf = clamp(k.v / 9, -1, 1) * (1 - 0.22 * clamp(k.v / k.max, 0, 1));
      const turn = k.drifting ? k.drifting * (1.2 + 0.85 * k.steer * k.drifting) * (0.92 + k.slide * 0.025) : k.steer * k.trn * sf * (this.mode === 'rice' ? 1.2 : 1);
      k.h = wrapAngle(k.h - turn * dt * (k.air ? 0.5 : 1));
    }
    const kd = 1 - damp(5, dt); k.kx *= kd; k.kz *= kd;
    k.x += (Math.sin(k.h) * k.v + k.kx) * dt; k.z += (Math.cos(k.h) * k.v + k.kz) * dt;
    let ground = 0;
    if (t) {
      const old = k.loc; let l = t.locate(k.x, k.z, old.i); const lim = t.limit - 1;
      if (Math.abs(l.d) > lim) {
        const p = t.samples[l.i], sd = Math.sign(l.d), over = Math.abs(l.d) - lim; k.x -= p.rx * sd * over; k.z -= p.rz * sd * over;
        const fwd = Math.cos(k.h - p.h) >= 0 ? 1 : -1, ang = wrapAngle(k.h - (fwd > 0 ? p.h : p.h + Math.PI)), into = -Math.sign(ang) * Math.sign(k.v || 1) * fwd === sd;
        if (into && !stunned) {
          const imp = Math.abs(Math.sin(ang));
          if (k.wallCd <= 0 && imp * Math.abs(k.v) > 5) { k.v *= 1 - 0.6 * imp; k.wallCd = 0.35; k.kx -= p.rx * sd * 5 * imp; k.kz -= p.rz * sd * 5 * imp; this.emit('wall', k, imp); k.drifting = 0; k.charge = 0; k.tier = 0; }
          k.h = wrapAngle(k.h - ang * damp(5, dt)); 
        }
        l = t.locate(k.x, k.z, l.i);
      }
      let ds = l.s - old.s; if (ds < -t.len / 2) ds += t.len; else if (ds > t.len / 2) ds -= t.len;
      k.dist += ds; k.loc = l; ground = t.height(l);
      const lap = Math.floor(k.dist / t.len);
      if (lap > k.lap) {
        k.lap = lap;
        if (lap >= this.laps && !k.finished) { k.finished = this.time; this.emit('finish', k, this.karts.filter((o) => o.finished).length); }
        else if (lap > 0 && !k.finished) this.emit('lap', k, lap + 1);
      }
      if (!k.air) for (const p of this.pads) if (this.gap(k.loc.s, p.s) ** 2 < 6 && Math.abs(k.loc.d - p.d) < 2.6 && k.boost < 0.7) this.addBoost(k, 0.95);
      if (!k.air) for (const s of this.jumps) { const g = this.gap(s, k.loc.s); if (g >= 0 && g < 1.2 && k.v > 16) { k.vy = 10; k.air = true; } }
      // Kẹt lâu: đặt lại giữa đường. Tay cầm không còn nút lùi nên người chơi cũng được cứu, trừ khi đang chủ động phanh
      if ((k.bot || (inp.gas && !inp.brake)) && !stunned && !k.finished) { k.stuck = k.v < 5 ? k.stuck + dt : 0; if (k.stuck > 2.5) { const p = t.samples[l.i]; k.x = p.x; k.z = p.z; k.h = p.h; k.stuck = 0; } }
    } else {
      const solid = (nx: number, nz: number) => { const into = -(Math.sin(k.h) * nx + Math.cos(k.h) * nz) * Math.sign(k.v); if (into > 0.05 && k.wallCd <= 0) { const sp = Math.abs(k.v); k.wallCd = 0.25; k.kx += nx * sp * 0.4 * into; k.kz += nz * sp * 0.4 * into; k.v *= 1 - 0.6 * into; if (sp * into > 5) this.emit('wall', k, into); } };
      const r = Math.hypot(k.x, k.z);
      if (r > ARENA.R - 1.2) { const nx = -k.x / r, nz = -k.z / r; k.x = -nx * (ARENA.R - 1.2); k.z = -nz * (ARENA.R - 1.2); solid(nx, nz); }
      for (const [ox, oz, or] of ARENA.obs) { const dx = k.x - ox, dz = k.z - oz, d = Math.hypot(dx, dz) || 1; if (d < or + 1.2) { k.x = ox + (dx / d) * (or + 1.2); k.z = oz + (dz / d) * (or + 1.2); solid(dx / d, dz / d); } }
    }
    if (k.air) { k.vy -= G * dt; k.y += k.vy * dt; if (k.y <= ground) { if (k.vy < -7) this.emit('land', k); k.y = ground; k.vy = 0; k.air = false; } }
    else k.y = ground;
    // Núp gió
    if (this.mode === 'race' && !stunned && k.v > 22) {
      const fx = Math.sin(k.h), fz = Math.cos(k.h);
      const in_ = this.karts.some((o) => { if (o === k) return false; const dx = o.x - k.x, dz = o.z - k.z, f = dx * fx + dz * fz; return f > 3 && f < 15 && Math.abs(dx * fz - dz * fx) < 1.8 && o.v > 18; });
      k.draft = in_ ? k.draft + dt : Math.max(0, k.draft - dt * 2);
      if (k.draft > 1.5) { k.draft = 0; this.addBoost(k, 0.7); this.emit('draft', k); }
    }
    if (inp.item && !k.prevItem && k.item && !stunned) this.useItem(k);
    k.prevItem = inp.item;
  }
  /** Quãng đường ngắn nhất từ b tới a theo chiều đua */
  gap(a: number, b: number) { const L = this.track!.len; let g = (a - b) % L; if (g > L / 2) g -= L; else if (g < -L / 2) g += L; return g; }
  pace(k: Kart) {
    if (this.mode !== 'race' || k.finished) return k.mul;
    let best: Kart | null = null; for (const o of this.karts) if (!o.bot && (!best || o.dist > best.dist)) best = o;
    if (!best) return k.mul;
    const g = best.dist - k.dist; return k.mul + (g > 0 ? 0.035 * Math.min(1, g / 120) : -0.09 * Math.min(1, Math.max(0, -g - 25) / 120));
  }
  bumps() {
    const K = this.karts;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > 2.3 || Math.abs(a.y - b.y) > 2) continue;
      const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, push = 2.3 - d, wa = b.mass / (a.mass + b.mass), wb = 1 - wa;
      a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.z += nz * push * wb;
      const rel = (Math.sin(a.h) * a.v - Math.sin(b.h) * b.v) * nx + (Math.cos(a.h) * a.v - Math.cos(b.h) * b.v) * nz;
      if (rel > 1) { const imp = Math.min(12, rel * 0.7 + 2); a.kx -= nx * imp * wa; a.kz -= nz * imp * wa; b.kx += nx * imp * wb; b.kz += nz * imp * wb; if (rel > 4) { this.emit('bump', a, rel); this.emit('bump', b, rel); } }
    }
  }
  pickups(dt: number) {
    for (const b of this.boxes) {
      if (b.cd > 0) { b.cd -= dt; continue; }
      for (const k of this.karts) if ((k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 5.3 && Math.abs(k.y - b.y) < 3 && !k.finished) { b.cd = HIEN_LAI; if (!k.item && k.roll <= 0) k.roll = 1; this.emit('slot', k); break; }
    }
    for (let i = this.rices.length - 1; i >= 0; i--) {
      const r = this.rices[i]; r.t += dt; if (r.t < 0) continue;
      const k = this.karts.find((q) => q.stun <= 0 && (q.x - r.x) ** 2 + (q.z - r.z) ** 2 < 5); if (k) { k.rice++; this.rices.splice(i, 1); this.emit('rice', k, k.rice); }
    }
  }
  ahead(k: Kart) { return this.mode === 'race' ? this.karts.find((o) => o.rank === k.rank - 1 && !o.finished) : this.nearest(k, 40, 0.75); }
  nearest(k: Kart, R: number, cone = -1) {
    let best: Kart | undefined, bd = R; const fx = Math.sin(k.h), fz = Math.cos(k.h);
    for (const o of this.karts) { if (o === k || o.finished) continue; const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fx + dz * fz) / (d || 1) > cone) { bd = d; best = o; } }
    return best;
  }
  useItem(k: Kart) {
    const id = k.item!, kind = id === 'vit' ? Math.floor(this.rng.next() * HERD.length) : 0; this.emit('use', k, kind, id); const fx = Math.sin(k.h), fz = Math.cos(k.h);
    if (--k.itemN <= 0) k.item = null; else k.useT = 1.5;
    if (id === 'mia') this.addBoost(k, 1.35);
    else if (id === 'non') k.shield = 9;
    else if (id === 'dua') this.coconuts.push({ x: k.x + fx * 3, y: k.y, z: k.z + fz * 3, h: k.h, i: k.loc.i, owner: k.id, target: this.ahead(k)?.id ?? -1, life: 5 });
    else if (id === 'bun') this.muds.push({ x: k.x - fx * 3.4, y: k.y, z: k.z - fz * 3.4, owner: k.id, t: 0 });
    else if (id === 'trong') { this.emit('boom', k, 17); for (const o of this.karts) if (o !== k && (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < 17 * 17) this.hit(o, 1); }
    else if (this.track) {
      const lead = this.order.find((o) => o !== k && !o.finished) ?? k, p = this.track.atS(lead.dist + 42);
      this.ducks.push({ x: p.x, y: p.y, z: p.z, rx: p.rx, rz: p.rz, w: this.track.half - 1, owner: k.id, t: 0, kind, ph: this.rng.range(0, 6.283) });
    } else { const o = this.nearest(k, 200) ?? k, a = o.h, x = o.x + Math.sin(a) * 14, z = o.z + Math.cos(a) * 14; this.ducks.push({ x, y: 0, z, rx: -Math.cos(a), rz: Math.sin(a), w: 6, owner: k.id, t: 0, kind, ph: this.rng.range(0, 6.283) }); }
  }
  /** Con thú đi qua đi lại hết bề ngang đường */
  duckPos(d: Ducks) { const u = Math.sin(d.t * 0.75 + d.ph) * d.w; return { x: d.x + d.rx * u, z: d.z + d.rz * u }; }
  stepItems(dt: number) {
    this.coconuts = this.coconuts.filter((c) => {
      c.life -= dt; const t = this.track, tg = this.karts[c.target]; let want = c.h;
      if (tg && Math.hypot(tg.x - c.x, tg.z - c.z) < (t ? 20 : 45)) want = Math.atan2(tg.x - c.x, tg.z - c.z);
      else if (t) { const p = t.at(c.i + 7); want = Math.atan2(p.x - c.x, p.z - c.z); }
      c.h = wrapAngle(c.h + clamp(wrapAngle(want - c.h), -4.5 * dt, 4.5 * dt)); c.x += Math.sin(c.h) * 50 * dt; c.z += Math.cos(c.h) * 50 * dt;
      if (t) { const l = t.locate(c.x, c.z, c.i); c.i = l.i; c.y = t.height(l); if (Math.abs(l.d) > t.limit) return false; }
      else if (Math.hypot(c.x, c.z) > ARENA.R || ARENA.obs.some(([x, z, r]) => Math.hypot(c.x - x, c.z - z) < r + 0.5)) return false;
      for (const k of this.karts) if (k.id !== c.owner && (k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 4.4 && Math.abs(k.y - c.y) < 3) { this.hit(k, 1.2); return false; }
      const m = this.muds.findIndex((q) => (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < 4); if (m >= 0) { this.muds.splice(m, 1); return false; }
      return c.life > 0;
    });
    this.muds = this.muds.filter((m) => { m.t += dt; for (const k of this.karts) if ((k.id !== m.owner || m.t > 1.5) && !k.air && (k.x - m.x) ** 2 + (k.z - m.z) ** 2 < 4.8 && Math.abs(k.y - m.y) < 3) { /* chỉ chậm lại, không choáng; đang có Nón Lá hoặc vừa trúng đòn thì lướt qua */ if (k.safe <= 0 && k.shield <= 0 && !k.finished) { k.mud = 2; this.emit('mud', k); return false; } } return m.t < 45; });
    this.ducks = this.ducks.filter((d) => { d.t += dt; const p = this.duckPos(d); for (const k of this.karts) if (k.id !== d.owner && k.y - d.y < 1.6 && (k.x - p.x) ** 2 + (k.z - p.z) ** 2 < HERD[d.kind].hit) this.hit(k, 0.8); return d.t < 9; });
  }
  rankAll() {
    const sc = (k: Kart) => (this.mode === 'rice' ? k.rice * 100 - k.id * 0.01 : k.finished ? 1e7 - k.finished : k.dist);
    this.order = [...this.karts].sort((a, b) => sc(b) - sc(a)); this.order.forEach((k, i) => (k.rank = i + 1));
  }
}
