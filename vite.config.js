import { defineConfig } from 'vite';
import { resolve } from 'node:path';
const r = (p) => resolve(import.meta.dirname, 'game', p);
export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/DuaXeGa/' : '/',
  root: 'game',
  oxc: { jsx: { runtime: 'automatic' } },
  build: { outDir: mode === 'pages' ? '../dist-pages' : '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1500, target: 'es2020',
    rollupOptions: { input: { main: r('index.html'), pad: r('pad.html') } } },
}));
