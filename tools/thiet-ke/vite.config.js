import { resolve } from 'node:path'; const root = resolve(import.meta.dirname, '../..');
// Xưởng thiết kế nhân vật, không dính vào bản game phát hành
export default { root: import.meta.dirname, publicDir: resolve(root, 'game/public'), cacheDir: resolve(root, 'node_modules/.vite-thietke'), server: { port: 4978, strictPort: true, hmr: false, watch: null, fs: { allow: [root] } } };
