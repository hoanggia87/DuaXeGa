// Thử đường dự phòng qua trạm: chặn điện thoại nối thẳng, phải vào được qua trạm, đua, tải lại, rồi thoát. node tools/tram.mjs <url game> [thang]  ("thang": không chặn, trạm phải đứng yên)
import assert from 'node:assert/strict'; import { open } from './chrome.mjs'; const [url, kieu] = process.argv.slice(2), wait = (m) => new Promise((r) => setTimeout(r, m)), chan = kieu !== 'thang';
const a = await open(url, 1280, 720); await a.page.waitForFunction(() => window.__g.code, { timeout: 25000 }); const code = await a.page.evaluate(() => window.__g.code); await wait(1500);
const b = await open(`${url}pad.html`, 760, 360), p = b.page; await p.evaluateOnNewDocument((chan) => {
  const W = window.WebSocket; window.__tram = 0; window.WebSocket = class extends W { constructor(u, x) { super(u, x); if (String(u).includes('/r/')) window.__tram++; } };
  if (chan) { const R = window.RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor(c) { super({ ...c, iceTransportPolicy: 'relay' }); } }; }
}, chan);
const t0 = Date.now(); await p.goto(`${url}pad.html?r=${code}`); await p.waitForSelector('.ch.on', { timeout: 25000 }); console.log(`vào phòng sau ${((Date.now() - t0) / 1000).toFixed(1)} giây, số lần mở trạm: ${await p.evaluate(() => window.__tram)}`);
for (let i = 0; i < 20; i++) { await wait(150); assert.ok(await p.$('.ch.on'), 'vào phòng rồi lại rớt'); } assert.equal(await p.evaluate(() => window.__tram), chan ? 1 : 0);
for (let i = 0; i < 2; i++) { await p.evaluate(() => [...document.querySelectorAll('.nav .act')].pop().click()); await wait(700); } await p.waitForFunction(() => [...document.querySelectorAll('.act')].some((x) => x.textContent === 'XUẤT PHÁT'), { timeout: 8000 }); await p.evaluate(() => [...document.querySelectorAll('.act')].find((x) => x.textContent === 'XUẤT PHÁT').click());
const k = () => a.page.evaluate(() => { const q = window.__g.race.karts.find((x) => x.e.human); return q && { v: q.v | 0, auto: q.auto }; });
await a.page.waitForFunction(() => window.__g.phase === 'race' && window.__g.race.time > 3 && window.__g.race.karts.some((q) => q.e.human), { timeout: 25000 }); assert.equal((await k()).auto, false);
if (chan) { await p.reload(); await p.waitForSelector('.pad', { timeout: 20000 }); await wait(700); assert.equal((await k()).auto, false, 'tải lại điện thoại vẫn lái tiếp'); }
await wait(6000); const q = await k(); console.log(JSON.stringify(q)); assert.equal(q.auto, false); await b.browser.close(); await a.page.waitForFunction(() => window.__g.race.karts.some((q) => q.e.human && q.auto), { timeout: 9000 }); console.log('điện thoại rời đi, máy lái thay: đạt');
assert.equal(a.errs.length + b.errs.length, 0); console.log(chan ? 'qua trạm: đạt' : 'nối thẳng, không đụng tới trạm: đạt'); process.exit(0);
