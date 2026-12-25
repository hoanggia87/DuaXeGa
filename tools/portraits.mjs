// Tạo ảnh chân dung nhân vật cho màn hình lớn, tay cầm web và app iPhone.
import { writeFile, mkdir } from 'node:fs/promises'; import { open } from './chrome.mjs';
const { browser, page } = await open(process.argv[2] ?? 'http://localhost:4910', 600, 600);
const p = await page.evaluate(() => window.__g.portraits()); const root = new URL('..', import.meta.url).pathname;
for (const [key, u] of Object.entries(p)) { const [dir, n] = key.split('/'), id = dir === 'karts' ? 'k_' + n : n, b = Buffer.from(u.split(',')[1], 'base64'); await mkdir(`${root}game/public/${dir}`, { recursive: true }); await writeFile(`${root}game/public/${key}.png`, b); const d = `${root}ios/Sources/Assets.xcassets/${id}.imageset`; await mkdir(d, { recursive: true }); await writeFile(`${d}/${id}.png`, b); await writeFile(`${d}/Contents.json`, JSON.stringify({ images: [{ idiom: 'universal', filename: `${id}.png` }], info: { author: 'xcode', version: 1 } })); }
await writeFile(`${root}ios/Sources/Assets.xcassets/Contents.json`, JSON.stringify({ info: { author: 'xcode', version: 1 } })); await browser.close(); console.log('ok', Object.keys(p).length);
