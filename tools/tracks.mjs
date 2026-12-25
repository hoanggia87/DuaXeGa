// node tools/tracks.mjs [đường,đường] [cổng]. Chụp ảnh đại diện từng đường đua, vẽ kèm sơ đồ vòng, lưu cho web và app iPhone.
import { mkdir, writeFile } from 'node:fs/promises'; import { open, webp } from './chrome.mjs'; import { TRACKS } from '../game/src/sim/track.ts'; const root = new URL('../', import.meta.url).pathname;
// [vị trí theo vòng, cao, lùi, quay phải]
const V = { saigon: [0.2, 5.5, 8, 0.05], benthanh: [0.095, 4.2, 9, 0], hoian: [0.02, 5.5, 8, -0.18], mientay: [0.9, 6, 8, 0.12], taybac: [0.1, 8, 7, 0.55] };
const { browser, page } = await open(`http://localhost:${process.argv[3] ?? 4910}`, 960, 540);
for (const id of process.argv[2] ? process.argv[2].split(',') : TRACKS.map((t) => t.id)) { const v = V[id] ?? null;
  await page.evaluate((t) => localStorage.setItem('duaxega:cfg', JSON.stringify({ mode: 'quick', track: t, diff: 'normal' })), id); await page.reload(); await page.waitForFunction(() => window.__g?.race?.track); await new Promise((r) => setTimeout(r, 900));
  const u = await page.evaluate((v) => {
    const g = window.__g, [f, hi, back, yaw] = v ?? g.view.world.art.thumb, t = g.race.track, w = g.view.world, W = 640, H = 360, i = Math.round(f * t.n), p = t.at(i), q = t.at(i + 14), cam = new g.THREE.PerspectiveCamera(62, 16 / 9, 0.3, 1600); g.view.karts.forEach((k) => { k.root.visible = k.shadow.visible = false; });
    cam.position.set(p.x - p.tx * back, p.y + hi, p.z - p.tz * back); cam.lookAt(q.x, p.y + 2 + (q.y - p.y) * 0.5, q.z); cam.rotateOnWorldAxis(new g.THREE.Vector3(0, 1, 0), -yaw); w.tick(7); g.post.render([{ scene: w.scene, cam, r: [0, 0, 1, 1], pre: () => w.mood(0, 0) }]);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(g.renderer.domElement, 0, 0, W, H);
    const [x0, x1, z0, z1] = w.mini.box, k = Math.min(150 / (x1 - x0), 116 / (z1 - z0)), P = (a) => [W - 98 + (a.x - (x0 + x1) / 2) * k, H - 78 + (a.z - (z0 + z1) / 2) * k]; x.fillStyle = 'rgba(27,20,40,.72)'; x.beginPath(); x.roundRect(W - 186, H - 148, 176, 138, 18); x.fill();
    const line = (col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); for (let n = 0; n < t.n; n += 4) x.lineTo(...P(t.samples[n])); x.closePath(); x.stroke(); }; line('#1b1428', 12); line('#ffffff', 6);
    const s = P(t.samples[0]), h = t.samples[8]; x.save(); x.translate(...s); x.rotate(Math.atan2(h.tz, h.tx)); x.fillStyle = '#ffc83a'; x.strokeStyle = '#1b1428'; x.lineWidth = 3; x.beginPath(); x.moveTo(13, 0); x.lineTo(-8, -10); x.lineTo(-8, 10); x.closePath(); x.stroke(); x.fill(); x.restore(); return c.toDataURL('image/jpeg', 0.86); }, v);
  const b = Buffer.from(u.split(',')[1], 'base64'), d = `${root}ios/Sources/Assets.xcassets/t_${id}.imageset`; await mkdir(`${root}game/public/tracks`, { recursive: true }); await mkdir(d, { recursive: true }); await webp(b, `${root}game/public/tracks/${id}.webp`); await writeFile(`${d}/t_${id}.jpg`, b); await writeFile(`${d}/Contents.json`, JSON.stringify({ images: [{ idiom: 'universal', filename: `t_${id}.jpg` }], info: { author: 'xcode', version: 1 } }));
}
console.log('ok'); browser.process().kill(); process.exit(0);
