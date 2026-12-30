import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, Track } from '../game/src/sim/track.ts';
import { Race, noInput } from '../game/src/sim/race.ts';
import { HERD } from '../game/src/sim/items.ts';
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
const solo = (mode = 'race', seed = 1) => { const r = new Race({ mode, track: TRACKS[0], laps: 3, diff: 'normal', seed, entrants: bots(2).slice(0, 2) }); r.karts.forEach((k) => (k.inp = { ...noInput(), gas: true })); while (r.time < 1) r.step(1 / 60); r.evs = []; return r; };
const seat = (r, k, i, v = 28) => { const p = r.track.samples[i]; k.x = p.x; k.z = p.z; k.h = p.h; k.loc = r.track.locate(k.x, k.z); k.y = r.track.height(k.loc); k.air = false; k.v = v; k.boost = k.safe = 0; };
test('drift làm đầy ống Nitro, đầy mới xả được, xả xong về rỗng', () => {
  const r = solo(), k = r.karts[0], got = (t) => r.evs.filter((e) => e.t === t && e.k === 0).length;
  k.inp.nitro = true; r.step(1 / 60); assert.equal(got('nitro'), 0, 'ống rỗng thì bấm không ăn'); k.inp.nitro = false;
  for (let i = 0; i < 60 * 12 && k.nitro < 1; i++) { if (i % 60 === 0) seat(r, k, 5); k.inp.drift = true; k.inp.x = 0.4; r.step(1 / 60); } assert.equal(k.nitro, 1); assert.equal(got('full'), 1);
  k.inp.drift = false; k.inp.x = 0; r.step(1 / 60); seat(r, k, 5); k.tier = 0; const top = k.max; k.inp.nitro = true; for (let i = 0; i < 30; i++) r.step(1 / 60); assert.equal(got('nitro'), 1); assert.equal(k.nitro, 0); assert.ok(k.v > top * 1.35, 'phóng nhanh hơn hẳn'); for (let i = 0; i < 60 * 4; i++) r.step(1 / 60); assert.equal(got('nitro'), 1, 'giữ nút không xả lần hai');
});
test('bùn chỉ làm chậm, không choáng', () => {
  for (const hat of [0, 5]) { const r = solo(), k = r.karts[0]; seat(r, k, 60); k.shield = hat; const p = r.track.samples[63]; r.muds.push({ x: p.x, y: r.track.height(r.track.locate(p.x, p.z)), z: p.z, owner: 1, t: 0 }); let low = 99; for (let i = 0; i < 50; i++) { r.step(1 / 60); low = Math.min(low, k.v); assert.equal(k.stun, 0); } assert.equal(r.evs.some((e) => e.t === 'hit'), false); assert.equal(r.evs.some((e) => e.t === 'mud'), !hat); assert.ok(hat ? low > 25 && k.shield > 0 : low < 21 && low > 12, `tốc độ thấp nhất ${low}`); }
  const r = solo('rice'), k = r.karts[0]; r.rices = []; r.riceT = 99; k.rice = 4; r.muds.push({ x: k.x, y: k.y, z: k.z, owner: 1, t: 2 }); r.step(1 / 60); assert.ok(k.mud > 0); assert.equal(k.rice, 4, 'dính bùn không rơi lúa');
});
test('Thả Thú mỗi lần một con, đủ bảy loài', () => {
  const r = solo(), seen = {}; for (let i = 0; i < 400; i++) { r.karts[0].item = 'vit'; r.karts[0].itemN = 1; r.useItem(r.karts[0]); assert.equal(r.ducks.length, 1); const d = r.ducks.pop(); seen[HERD[d.kind].id] = (seen[HERD[d.kind].id] ?? 0) + 1; }
  console.log(JSON.stringify(seen)); assert.deepEqual(Object.keys(seen).sort(), ['bo', 'cho', 'chuot', 'de', 'meo', 'ran', 'vit']); assert.ok(Math.min(...Object.values(seen)) > 30);
});
test('người chơi không có nút lùi: đâm đầu vào rào hay rào sân lúa kiểu gì cũng tự chạy lại được', () => {
  for (const mode of ['race', 'rice']) for (const ang of [0.5, 1, 1.5, Math.PI / 2, 2, 2.8, -0.5, -1.5, -Math.PI / 2, -2.6]) for (const x of [-1, 0, 1]) {
    const r = new Race({ mode, track: TRACKS[0], laps: 3, diff: 'normal', seed: 5, entrants: bots().map((e, i) => (i ? e : { ...e, human: true })) }), k = r.karts[0]; while (r.time < 0.2) r.step(1 / 60);
    k.h += ang; let slow = 0, worst = 0; for (let i = 0; i < 60 * 12; i++) { k.item = null; k.inp = { ...noInput(), gas: true, x }; r.step(1 / 60); slow = k.v < 5 && k.stun <= 0 ? slow + 1 / 60 : 0; worst = Math.max(worst, slow); }
    assert.ok(worst < 3, `${mode} góc ${ang.toFixed(2)} lái ${x}: kẹt ${worst.toFixed(1)} giây`);
  }
});
test('gói quà bị lấy thì 1 giây sau hiện lại', () => {
  const r = new Race({ mode: 'race', track: TRACKS[0], laps: 3, diff: 'easy', seed: 7, entrants: bots(1) }), b = r.boxes[0], k = r.karts[0];
  r.karts = [k]; Object.assign(k, { x: b.x, y: b.y, z: b.z }); r.pickups(1 / 60); assert.ok(b.cd > 0, 'lấy được quà'); k.x += 500;
  let s = 0; while (b.cd > 0) { r.pickups(1 / 60); s += 1 / 60; assert.ok(s < 3); } assert.ok(Math.abs(s - 1) < 0.05, `hiện lại sau ${s.toFixed(2)} s`);
});
