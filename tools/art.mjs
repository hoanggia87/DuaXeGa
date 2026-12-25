// Chụp cùng khoảnh khắc trên mọi đường để so trước và sau khi sửa hình. node tools/art.mjs <thư mục ảnh> [đường,đường] [cổng]
import { writeFile } from 'node:fs/promises'; import { open } from './chrome.mjs'; import { TRACKS } from '../game/src/sim/track.ts'; const [out, ids = TRACKS.map((t) => t.id).join(), port = '4910'] = process.argv.slice(2);
const { browser, page, errs } = await open(`http://localhost:${port}`, 1600, 900); await page.waitForFunction(() => window.__g?.code); await new Promise((r) => setTimeout(r, 600));
for (const id of ids.split(',')) {
  const L = await page.evaluate(async (id) => { const g = __g; Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7); await g.bench(id, 1); const out = [], me = g.race.karts[0]; for (let k = 0; k < 3; k++) { for (let i = 0; i < 60 * (k ? 9 : 4); i++) { g.race.step(1 / 60); g.race.evs.forEach((e) => g.view.event(e)); g.race.evs = []; g.view.update(1 / 60, 1); g.view.camera(me.id, 16 / 9, 1 / 60, 1); } g.post.render([{ scene: g.view.world.scene, cam: g.view.camera(me.id, 16 / 9, 1 / 60, 1), r: [0, 0, 1, 1], pre: () => g.view.mood(me.id, 1200) }]); out.push(g.renderer.domElement.toDataURL('image/jpeg', 0.93)); } return out; }, id);
  for (let i = 0; i < 3; i++) await writeFile(`${out}/${id}-${i}.jpg`, Buffer.from(L[i].split(',')[1], 'base64'));
}
console.log('lỗi', errs.length); await browser.close(); process.exit(0);
