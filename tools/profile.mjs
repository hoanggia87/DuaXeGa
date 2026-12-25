// Soi chỗ tốn: node tools/profile.mjs [đường,đường]. Vật nặng nhất trong cảnh, thời gian CPU mỗi khung, React vẽ lại, khung hình khựng.
import { open } from './chrome.mjs'; import { TRACKS } from '../game/src/sim/track.ts'; const ids = process.argv[2]?.split(',') ?? TRACKS.map((t) => t.id), port = process.argv[3] ?? 4910, wait = (m) => new Promise((r) => setTimeout(r, m));
const { browser, page, errs } = await open(`http://localhost:${port}`, 1600, 900); await page.waitForFunction(() => window.__g?.code); await wait(500);
for (const id of ids) {
  const r = await page.evaluate(async (id) => {
    const g = __g; await g.bench(id, 1); const rn = g.renderer, sc = g.view.world.scene, by = new Map(), raw = rn.renderBufferDirect, draw = raw.bind(rn); let on = 0;
    rn.renderBufferDirect = (c, s, geo, m, o, gr) => { if (on) { const n = (geo.index ? geo.index.count : geo.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : geo.isInstancedBufferGeometry ? geo.instanceCount : 1), b = (geo.boundingSphere ?? (geo.computeBoundingSphere(), geo.boundingSphere)).radius, k = `${m.type}#${geo.id} ${geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3} tam giác/vật, bán kính ${b.toFixed(1)}${o.isInstancedMesh ? ` ×${o.count}` : ''}${o.frustumCulled ? '' : ' KHÔNG cắt'}`.replace(/ ×\d+/, ' nhiều bản'), q = by.get(k) ?? [0, 0]; q[0] += n; q[1]++; by.set(k, q); } return draw(c, s, geo, m, o, gr); };
    const R = [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], shots = (n) => R.slice(0, n).map((r, i) => ({ scene: sc, cam: g.view.camera(i, 16 / 9, 1 / 60, 1), r, pre: () => g.view.mood(i, 450) }));
    on = 1; g.post.render(shots(4)); on = 0; const heavy = [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, 7).map(([k, v]) => `${k}: ${(v[0] / 1e3) | 0}k/${v[1]}`);
    let up = 0, dr = 0; for (let i = 0; i < 60; i++) { let t = performance.now(); g.race.step(1 / 60); g.race.evs = []; g.view.update(1 / 60, 1); up += performance.now() - t; t = performance.now(); g.post.render(shots(4)); dr += performance.now() - t; if (i % 10 === 9) await new Promise(requestAnimationFrame); }
    rn.renderBufferDirect = raw; return { heavy, cpu: `mô phỏng+chuyển động ${(up / 60).toFixed(2)} ms, ra lệnh vẽ ${(dr / 60).toFixed(2)} ms`, mem: JSON.stringify(rn.info.memory), prog: rn.info.programs.length };
  }, id); console.log(`\n${id}  ${r.cpu}  ${r.mem} shader ${r.prog}\n  ${r.heavy.join('\n  ')}`);
}
console.log('lỗi', errs.length); await browser.close(); process.exit(0);
