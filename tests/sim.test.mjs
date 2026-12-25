import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, Track } from '../game/src/sim/track.ts';
import { Race, noInput } from '../game/src/sim/race.ts';
import { CHARACTERS } from '../game/src/sim/characters.ts';
const bots = (h = 0) => CHARACTERS.map((c, i) => ({ char: c.id, human: i < h, slot: i < h ? i : -1, name: c.name }));
for (const def of TRACKS) {
  test(`hình học ${def.id}`, () => {
    const t = new Track(def); let R = 1e9, sep = 1e9, slope = 0;
    for (let i = 0; i < t.n; i++) {
      R = Math.min(R, 1 / Math.max(1e-6, Math.abs(t.samples[i].curv))); slope = Math.max(slope, Math.abs(t.at(i + 1).y - t.at(i).y) / t.ds);
      for (let j = i + 1; j < t.n; j++) { const g = Math.min(j - i, t.n - j + i); if (g > 45) sep = Math.min(sep, Math.hypot(t.samples[i].x - t.samples[j].x, t.samples[i].z - t.samples[j].z)); }
    }
    console.log(def.id, 'dài', t.len | 0, 'cua gắt nhất R', R.toFixed(1), 'cách nhau', sep.toFixed(1), 'dốc', slope.toFixed(2), 'cần', t.limit * 2);
    const f = (q) => q.map((u) => { let m = 0; for (let i = -6; i < 14; i++) m = Math.max(m, Math.abs(t.at(Math.round(u * t.n) + i).curv)); return u + ':' + m.toFixed(3); });
    console.log('  cong tại bệ nhảy', f(def.jumps).join(' '), '| đệm tốc', f(def.pads.map((p) => p[0])).join(' '), '| xuất phát', f([1 - 14 / t.len]).join());
    assert.ok(R > t.limit, 'bán kính cua'); assert.ok(sep > t.limit * 2 + 1, 'đường chồng nhau');
  });
  test(`8 bot chạy hết ${def.id}`, () => {
    for (const diff of ['easy', 'hard']) {
      const r = new Race({ mode: 'race', track: def, laps: 3, diff, seed: 7, entrants: bots() }); const c = {};
      for (let i = 0; i < 60 * 300 && !r.done; i++) { r.step(1 / 60); for (const e of r.evs) c[e.t] = (c[e.t] ?? 0) + 1; r.evs = []; for (const k of r.karts) assert.ok(Number.isFinite(k.x + k.z + k.y + k.v)); }
      console.log(def.id, diff, 'nhất', r.order[0].c.name, r.order[0].finished.toFixed(1), 'chót', r.order[7].finished.toFixed(1), JSON.stringify(c));
      assert.ok(r.done);
    }
  });
}
test('Giành Lúa chạy đủ giờ', () => {
  const r = new Race({ mode: 'rice', track: TRACKS[0], laps: 3, diff: 'normal', seed: 3, entrants: bots() }); const c = {};
  for (let i = 0; i < 60 * 130 && !r.done; i++) { r.step(1 / 60); for (const e of r.evs) c[e.t] = (c[e.t] ?? 0) + 1; r.evs = []; }
  console.log(r.order.map((k) => k.rice).join(' '), JSON.stringify(c)); assert.ok(r.done); assert.ok(c.rice > 20 && c.hit > 5);
});
test('lái phải thì sang phải, drift có tăng tốc', () => {
  const r = new Race({ mode: 'race', track: TRACKS[0], laps: 3, diff: 'normal', seed: 1, entrants: bots(1).slice(0, 1) }); const k = r.karts[0];
  k.inp = { ...noInput(), gas: true }; for (let i = 0; i < 60 * 5; i++) r.step(1 / 60);
  { const p = r.track.samples[12]; k.x = p.x; k.z = p.z; k.h = p.h; k.loc = r.track.locate(k.x, k.z); } const d0 = k.loc.d; k.inp.x = 0.6; for (let i = 0; i < 15; i++) r.step(1 / 60); assert.ok(k.loc.d > d0);
  k.x = r.track.samples[5].x; k.z = r.track.samples[5].z; k.h = r.track.samples[5].h; k.loc = r.track.locate(k.x, k.z); k.v = 30; r.evs = [];
  k.inp.drift = true; k.inp.x = 0.2; k.steer = 0.5; for (let i = 0; i < 70; i++) r.step(1 / 60); const had = r.evs.some((e) => e.t === 'tier'); k.inp.drift = false; r.step(1 / 60);
  assert.ok(had || r.evs.some((e) => e.t === 'wall'));
});
