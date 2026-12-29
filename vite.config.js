import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { CHARACTERS } from './game/src/sim/characters.ts';
import { ITEMS, ITEM_IDS } from './game/src/sim/items.ts';
import { CUPS, TRACKS } from './game/src/sim/track.ts';
const r = (p) => resolve(import.meta.dirname, 'game', p), SITE = 'https://duaxega.lol';
const NAME = 'Đua Xe Gà - đua xe thú Việt Nam cho cả nhà', DESC = 'Game miễn phí trên web: mở trên máy tính hoặc TV, điện thoại làm tay cầm, tối đa 4 người. 12 con giáp, 23 đường đua từ Sài Gòn, Hội An, Đà Lạt tới Hà Nội.';
/** Thẻ để Facebook, Zalo, TikTok hiện ảnh và mô tả khi chia sẻ. Ảnh chụp lại bằng tools/og.mjs */
const meta = (NAME, DESC, path = '/') => `<meta name="description" content="${DESC}"><meta property="og:type" content="website"><meta property="og:site_name" content="Đua Xe Gà"><meta property="og:locale" content="vi_VN"><meta property="og:url" content="${SITE}${path}"><meta property="og:title" content="${NAME}"><meta property="og:description" content="${DESC}"><meta property="og:image" content="${SITE}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`, META = meta(NAME, DESC);
/** Trang giới thiệu và hỗ trợ: mô tả khi chia sẻ. Tay đua, đường đua, món đồ lấy thẳng từ dữ liệu game nên thêm bản đồ mới là trang tự có */
const ABOUT = { '/gioi-thieu/index.html': 'Đua xe 12 con giáp trên TV, điện thoại làm tay cầm, tối đa 4 người. Miễn phí, chơi ngay trên web, không cần cài.', '/ho-tro/index.html': 'Cách sửa lỗi nối điện thoại, giật, mất tiếng khi chơi Đua Xe Gà, và mẫu báo lỗi, góp ý cho tác giả.' };
const pic = (dir, id, w, h) => `<img src="/${dir}/${id}.webp" alt="" width="${w}" height="${h}" loading="lazy">`;
const FILL = {
  'tay-dua': () => CHARACTERS.map((c) => `<li>${pic('chars', c.id, 384, 384)}<b>${c.name}</b><small>${c.tag}</small></li>`).join(''),
  'mon-do': () => ITEM_IDS.map((id) => `<li>${pic('items', id, 64, 64)}<div><b>${ITEMS[id].name}</b><span>${ITEMS[id].desc}</span></div></li>`).join(''),
  'so-duong': () => String(TRACKS.length),
  giai: () => CUPS.map((c) => `<div class="cup"><h3 class="wrap">Giải ${c.name} <small>${c.tracks.length} chặng</small></h3><ul class="rail" tabindex="0" aria-label="Các chặng Giải ${c.name}">${c.tracks.map((t) => `<li>${pic('tracks', t.id, 640, 360)}<b>${t.name}</b><p>${t.desc}</p></li>`).join('')}</ul></div>`).join(''),
};
const about = { name: 'trang', transformIndexHtml: { order: 'pre', handler: (html, c) => {
  const desc = ABOUT[c.path]; if (!desc) return html; const path = c.path.replace('index.html', ''), name = html.match(/<title>(.*?)<\/title>/)[1];
  return html.replace('</title>', `</title><link rel="canonical" href="${SITE}${path}">${meta(name, desc, path)}`).replace(/<!--([a-z-]+)-->/g, (_, k) => FILL[k]());
} } };
/** Đường dẫn riêng cho từng kênh, để Google Analytics biết khách đến từ đâu: duaxega.lol/tiktok … */
const FROM = { tiktok: ['tiktok', 'social'], facebook: ['facebook', 'social'], youtube: ['youtube', 'social'], zalo: ['zalo', 'social'], chiase: ['nguoichoi', 'referral'] };
const links = { name: 'kenh', transformIndexHtml: { order: 'pre', handler: (html, c) => (c.path === '/index.html' ? html.replace('<title>Đua Xe Gà</title>', `<title>${NAME}</title><link rel="canonical" href="${SITE}/">${META}`) : html) },
  generateBundle() { for (const [k, [s, m]] of Object.entries(FROM)) { const to = `/?utm_source=${s}&utm_medium=${m}`; this.emitFile({ type: 'asset', fileName: `${k}/index.html`, source: `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${NAME}</title>${META}<script>location.replace(${JSON.stringify(to)})</script><noscript><meta http-equiv="refresh" content="0;url=${to.replace('&', '&amp;')}"></noscript></head><body style="background:#21163a"></body></html>` }); } } };
export default defineConfig(({ mode }) => ({
  base: '/',
  root: 'game',
  plugins: [links, about],
  oxc: { jsx: { runtime: 'automatic' } },
  build: { outDir: mode === 'pages' ? '../dist-pages' : '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1500, target: 'es2020',
    rollupOptions: { input: { main: r('index.html'), pad: r('pad.html'), privacy: r('privacy.html'), gioithieu: r('gioi-thieu/index.html'), hotro: r('ho-tro/index.html') } } },
}));
