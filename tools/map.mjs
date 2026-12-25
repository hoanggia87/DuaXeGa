// Xem một bản đồ: tờ ảnh ghép góc nhìn người lái tại nhiều chỗ, kèm một ảnh từ trên cao.
// node tools/map.mjs <đường> <ảnh.jpg> [cổng] [vị trí 0–1 cách nhau dấu phẩy | số ảnh=11] [cao=3.4] [quay phải, radian=0] [lùi=8]
import { writeFile } from 'node:fs/promises'; import { open } from './chrome.mjs'; const [id, out, port = '4910', at = '11', hi = '3.4', yaw = '0', back = '8'] = process.argv.slice(2);
const F = at.includes(',') || +at < 1 ? at.split(',').map(Number) : Array.from({ length: +at }, (_, i) => i / +at);
const { browser, page, errs } = await open(`http://localhost:${port}`, 1280, 720); await page.waitForFunction(() => window.__g?.code); await new Promise((r) => setTimeout(r, 500));
const { url, info } = await page.evaluate(async (id, F, hi, yaw, back) => {
  const g = __g, b = await g.bench(id, 1), w = g.view.world, t = g.race.track, cam = new g.THREE.PerspectiveCamera(68, 16 / 9, 0.3, 1600), n = F.length + 1, C = n > 4 ? 3 : 2, W = C === 3 ? 660 : 900, H = Math.round((W * 9) / 16), c = document.createElement('canvas'); c.width = C * W; c.height = Math.ceil(n / C) * H; const x = c.getContext('2d');
  g.view.karts.forEach((k) => { k.root.visible = k.shadow.visible = false; }); w.tick(7); const fog = [w.look.near, w.look.far];
  for (let i = 0; i < n; i++) {
    const top = i === n - 1; w.look.near = top ? 2000 : fog[0]; w.look.far = top ? 4000 : fog[1];
    if (top) { const [x0, x1, z0, z1] = w.mini.box; cam.up.set(0, 0, -1); cam.position.set((x0 + x1) / 2, 60 + Math.max((x1 - x0) * 0.44, (z1 - z0) * 0.78), (z0 + z1) / 2); cam.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2); }
    else { const s = Math.round(F[i] * t.n), p = t.at(s), q = t.at(s + 14); cam.up.set(0, 1, 0); cam.position.set(p.x - p.tx * back, p.y + hi, p.z - p.tz * back); cam.lookAt(q.x, q.y + 1.6 + (hi > 6 ? 0 : 0.6), q.z); cam.rotateOnWorldAxis(new g.THREE.Vector3(0, 1, 0), -yaw); }
    cam.updateMatrixWorld(); w.cull(cam.position, false, top ? 9 : 1, top ? 9000 : 900); g.renderer.shadowMap.needsUpdate = i === 0 || top; if (i === 0) w.cull(cam.position, true); const m = top ? 0 : w.mist[Math.round(F[i] * t.n) % t.n], d = top ? 0 : w.dark[Math.round(F[i] * t.n) % t.n];
    g.post.render([{ scene: w.scene, cam, r: [0, 0, 1, 1], pre: () => w.mood(m, d) }]); x.drawImage(g.renderer.domElement, (i % C) * W, Math.floor(i / C) * H, W, H); x.font = '700 22px sans-serif'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 4; const L = top ? 'từ trên cao' : F[i].toFixed(3); x.strokeText(L, (i % C) * W + 12, Math.floor(i / C) * H + 28); x.fillText(L, (i % C) * W + 12, Math.floor(i / C) * H + 28);
  } return { url: c.toDataURL('image/jpeg', 0.88), info: `${(b.tris / 1e6).toFixed(2)} triệu tam giác, ${b.calls} lệnh vẽ, dựng ${b.build | 0} ms, vòng ${t.len | 0} m` };
}, id, F, +hi, +yaw, +back);
await writeFile(out, Buffer.from(url.split(',')[1], 'base64')); console.log(id, info, '| lỗi', errs.length, errs.slice(0, 2).join(' | ')); await browser.close(); process.exit(errs.length ? 1 : 0);
