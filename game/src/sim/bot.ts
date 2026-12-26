import { clamp, wrapAngle } from './math.ts';
import { ARENA, type Kart, type Race } from './race.ts';

export function botDrive(r: Race, k: Kart, dt: number) {
  const I = k.inp; I.gas = true; I.brake = false; I.item = false; I.look = false; I.nitro = false; let tx = 0, tz = 0;
  const t = r.track; k.laneT -= dt;
  if (t) {
    if (k.laneT <= 0) { k.laneT = r.rng.range(1.5, 4); k.lane = r.rng.range(-0.6, 0.6) * t.half; }
    const look = 7 + Math.max(0, k.v) * 0.42; let lane = k.lane;
    const bend = t.at(k.loc.i + Math.round(look * 1.2)).curv; lane += clamp(bend * 90, -1, 1) * t.half * 0.4;
    if (!k.item && k.roll <= 0) { let bd = 1e9; for (const b of r.boxes) { const g = r.gap(b.s, k.loc.s); if (b.cd <= 0 && g > 3 && g < 45) { const q = g * 0.05 + Math.abs(b.d - k.loc.d); if (q < bd) { bd = q; lane = b.d; } } } }
    if (k.skill > 0.5) for (const p of r.pads) { const g = r.gap(p.s, k.loc.s); if (g > 3 && g < 35) lane = p.d; }
    // Né bẫy và vịt
    const dodge = (x: number, z: number, i: number) => { const l = t.locate(x, z, i), g = r.gap(l.s, k.loc.s); if (g > 0 && g < 26 && Math.abs(l.d - lane) < 3) lane = l.d + (l.d > 0 ? -3.6 : 3.6); };
    if (k.skill > 0.45) { for (const m of r.muds) if ((m.x - k.x) ** 2 + (m.z - k.z) ** 2 < 700) dodge(m.x, m.z, k.loc.i + 12); for (const o of r.ducks) if ((o.x - k.x) ** 2 + (o.z - k.z) ** 2 < 700) { const p = r.duckPos(o); dodge(p.x, p.z, k.loc.i + 12); } }
    lane = clamp(lane, -t.half * 0.85, t.half * 0.85);
    const p = t.point(k.loc.s + look, lane); tx = p.x; tz = p.z;
    // Drift ở cua dài
    let c = 0; for (let i = 2; i < 20; i += 3) c += t.at(k.loc.i + i).curv; c /= 6;
    if (k.drifting) I.drift = Math.sign(c) === k.drifting && Math.abs(c) > 0.018 && k.charge < 2.7;
    else I.drift = k.skill > 0.6 && Math.abs(c) > 0.034 && k.v > 20 && Math.sign(k.steer) === Math.sign(c) && Math.abs(k.steer) > 0.35;
    if (k.nitro >= 1 && Math.abs(c) < 0.012 && !k.drifting) I.nitro = true;
  } else {
    I.drift = false;
    let bd = 1e9;
    const see = (x: number, z: number, w: number) => { const d = Math.hypot(x - k.x, z - k.z) * w; if (d < bd) { bd = d; tx = x; tz = z; } };
    for (const q of r.rices) see(q.x, q.z, 1);
    if (!k.item) for (const b of r.boxes) if (b.cd <= 0) see(b.x, b.z, 1.3);
    if (k.item === 'trong' || k.item === 'dua') { const o = r.nearest(k, 60); if (o) see(o.x, o.z, 0.9); }
    // Lách vật cản
    const dx = tx - k.x, dz = tz - k.z, L = Math.hypot(dx, dz) || 1;
    for (const [ox, oz, or] of ARENA.obs) { const f = ((ox - k.x) * dx + (oz - k.z) * dz) / L; if (f < 0 || f > Math.min(L, 24)) continue; const side = ((ox - k.x) * dz - (oz - k.z) * dx) / L, m = or + 2.6; if (Math.abs(side) < m) { const s = side > 0 ? -1 : 1; tx = ox + (dz / L) * m * s; tz = oz - (dx / L) * m * s; } }
  }
  const diff = wrapAngle(Math.atan2(tx - k.x, tz - k.z) - k.h);
  I.x = clamp(-diff * 2.6, -1, 1);
  if (!t) { if (Math.abs(diff) > 0.6 && k.v > 12) { I.gas = false; I.brake = Math.abs(diff) > 1; } if (Math.hypot(k.x + Math.sin(k.h) * k.v * 0.7, k.z + Math.cos(k.h) * k.v * 0.7) > ARENA.R - 3 && k.v > 10) { I.gas = false; I.brake = true; } k.stuck = k.v < 3 ? k.stuck + dt : Math.max(0, k.stuck - dt * 0.5); if (k.stuck > 1) { I.brake = true; I.gas = false; I.x = -I.x || 1; if (k.stuck > 2) k.stuck = 0; } }
  if (k.item && !k.finished && (k.useT -= dt) <= 0) {
    const near = r.nearest(k, 14), id = k.item;
    I.item = id === 'mia' ? !t || Math.abs(t.at(k.loc.i + 12).curv) < 0.02 : id === 'dua' ? !!r.ahead(k) : id === 'trong' ? !!near : id === 'bun' ? r.karts.some((o) => o !== k && (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < 500) || k.useT < -5 : true;
    if (k.useT < -10) I.item = true;
  }
}
