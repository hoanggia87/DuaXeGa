import { defineConfig } from 'vite';
import { resolve } from 'node:path';
const r = (p) => resolve(import.meta.dirname, 'game', p), SITE = 'https://duaxega.lol';
const NAME = 'Đua Xe Gà - đua xe thú Việt Nam cho cả nhà', DESC = 'Game miễn phí trên web: mở trên máy tính hoặc TV, điện thoại làm tay cầm, tối đa 4 người. 12 con giáp, 13 đường đua từ Sài Gòn, Hội An, Đà Lạt tới Hà Nội.';
/** Thẻ để Facebook, Zalo, TikTok hiện ảnh và mô tả khi chia sẻ. Ảnh chụp lại bằng tools/og.mjs */
const META = `<meta name="description" content="${DESC}"><meta property="og:type" content="website"><meta property="og:site_name" content="Đua Xe Gà"><meta property="og:locale" content="vi_VN"><meta property="og:url" content="${SITE}/"><meta property="og:title" content="${NAME}"><meta property="og:description" content="${DESC}"><meta property="og:image" content="${SITE}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
/** Đường dẫn riêng cho từng kênh, để Google Analytics biết khách đến từ đâu: duaxega.lol/tiktok … */
const FROM = { tiktok: ['tiktok', 'social'], facebook: ['facebook', 'social'], youtube: ['youtube', 'social'], zalo: ['zalo', 'social'], chiase: ['nguoichoi', 'referral'] };
const links = { name: 'kenh', transformIndexHtml: { order: 'pre', handler: (html, c) => (c.path === '/index.html' ? html.replace('<title>Đua Xe Gà</title>', `<title>${NAME}</title><link rel="canonical" href="${SITE}/">${META}`) : html) },
  generateBundle() { for (const [k, [s, m]] of Object.entries(FROM)) { const to = `/?utm_source=${s}&utm_medium=${m}`; this.emitFile({ type: 'asset', fileName: `${k}/index.html`, source: `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${NAME}</title>${META}<script>location.replace(${JSON.stringify(to)})</script><noscript><meta http-equiv="refresh" content="0;url=${to.replace('&', '&amp;')}"></noscript></head><body style="background:#21163a"></body></html>` }); } } };
export default defineConfig(({ mode }) => ({
  base: '/',
  root: 'game',
  plugins: [links],
  oxc: { jsx: { runtime: 'automatic' } },
  build: { outDir: mode === 'pages' ? '../dist-pages' : '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1500, target: 'es2020',
    rollupOptions: { input: { main: r('index.html'), pad: r('pad.html'), privacy: r('privacy.html') } } },
}));
