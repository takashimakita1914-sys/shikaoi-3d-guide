import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// `vite build --mode artifact`：サーバーなしで動く試用版（相対パス・地図なし・API不使用・案内端末のみ）
const trialHtml = {
  name: 'trial-html',
  transformIndexHtml(html: string) {
    return html
      .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '')
      .replace(/<link rel="manifest"[^>]*>\n?/, '')
      .replace('initial-scale=1, viewport-fit=cover', 'initial-scale=1')
      .replace(/(<title>.*<\/title>)/, '$1\n    <meta name="claude:search" content="北海道鹿追町の観光・グルメ案内の試用版。食べたい料理から店を探し、営業中かどうか、施設詳細、道路に沿った道案内、季節のイベント、ふるさと納税の案内を表示する、タブレット向けの案内端末アプリ。" />');
  },
};

// `vite build --mode pages`：GitHub Pages 用（3D地図あり・サーバーなし・管理画面なし）
const PAGES_BASE = process.env.PAGES_BASE ?? '/shikaoi-3d-guide/';
const PAGES_URL = process.env.PAGES_URL ?? 'https://takashimakita1914-sys.github.io/shikaoi-3d-guide';

export default defineConfig(({ mode }) => mode === 'pages' ? {
  base: PAGES_BASE,
  plugins: [react()],
  define: { 'import.meta.env.VITE_PAGES': JSON.stringify('1'), 'import.meta.env.VITE_PUBLIC_BASE_URL': JSON.stringify(PAGES_URL) },
  build: { outDir: 'dist-pages', chunkSizeWarningLimit: 1500 },
} : mode === 'artifact' ? {
  base: './',
  plugins: [react(), trialHtml],
  define: { 'import.meta.env.VITE_STATIC': JSON.stringify('1') },
  build: { outDir: 'dist-trial', chunkSizeWarningLimit: 1500 },
} : {
  plugins: [react()],
  server: { port: 5173, host: true, proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } } },
  preview: { port: 4173, proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } } },
  build: {
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html') } },
    chunkSizeWarningLimit: 1500,
  },
});
