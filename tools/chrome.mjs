import puppeteer from 'puppeteer-core'; import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { spawnSync } from 'node:child_process';
export async function open(url, w, h) {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: mkdtempSync(join(tmpdir(), 'gaxe-')), args: ['--no-first-run', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'], defaultViewport: { width: w, height: h }, timeout: 30000 });
  process.on('exit', () => browser.process()?.kill('SIGKILL')); /* bài thử hỏng giữa chừng cũng không để sót Chrome chạy ngầm */
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => { errs.push(String(e)); console.log('LỖI TRANG', e.message); }); page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log('console', m.type(), m.text().slice(0, 400)); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.__g || document.querySelector('#app'), { timeout: 20000 }); // close() của Chrome hay treo, nên tắt thẳng tiến trình riêng này
  browser.close = async () => { browser.process()?.kill('SIGKILL'); }; return { browser, page, errs };
}
/** Nén ảnh cho web, cần `brew install webp` */
export function webp(buf, to, q = 86) { /* qua file tạm: cwebp có lúc treo khi đọc ảnh từ stdin */ const tmp = join(mkdtempSync(join(tmpdir(), 'gaxe-anh-')), 'a.png'); writeFileSync(tmp, buf); const r = spawnSync('cwebp', ['-quiet', '-q', String(q), '-alpha_q', '95', '-m', '6', tmp, '-o', to], { timeout: 15000 }); rmSync(tmp); if (r.status) throw new Error('cwebp: ' + (r.error ?? r.stderr)); }
