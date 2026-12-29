// Đo thời gian vẽ thật của GPU (không bị chặn 60 FPS): node tools/bench.mjs [số người=4] [đường,đường] [ảnh ra thư mục] [cổng] [chỉ một con thú]
import { open } from './chrome.mjs'; import { TRACKS } from '../game/src/sim/track.ts'; const n = +(process.argv[2] ?? 4), only = process.argv[3] ? process.argv[3].split(',') : undefined, out = process.argv[4], wait = (m) => new Promise((r) => setTimeout(r, m));
const { browser, page, errs } = await open(`http://localhost:${process.argv[5] ?? 4910}`, 1920, 1080); await page.waitForFunction(() => window.__g?.code); await wait(800);
for (const id of only ?? TRACKS.map((t) => t.id)) {
  const r = await page.evaluate(async (id, n, only) => {
    const g = window.__g, b = await g.bench(id, n, only); return b;
  }, id, n, process.argv[6]);
  console.log(id.padEnd(9), `${r.ms.toFixed(1)} ms`.padEnd(9), `(${r.lo.toFixed(1)}–${r.hi.toFixed(1)})`.padEnd(13), `${(r.tris / 1e6).toFixed(2)} triệu tam giác`, `${r.calls} lệnh vẽ`, `dựng ${r.build | 0} ms`);
  if (out) await page.screenshot({ path: `${out}/bench-${id}-${n}.png` });
}
console.log('lỗi', errs.length, errs.slice(0, 2).join()); await browser.close(); process.exit(0);
