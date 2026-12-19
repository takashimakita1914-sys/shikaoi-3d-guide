import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { Store } from './db.ts';
import { Auth } from './auth.ts';
import { createApp } from './app.ts';
import { seedIfEmpty } from './seed.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '127.0.0.1'; // 既定はローカルのみ。LAN公開は HOST=0.0.0.0 を明示
const staticDir = process.env.STATIC_DIR ?? join(ROOT, 'dist');

const store = new Store();
seedIfEmpty(store);
const auth = new Auth(store);
const handler = createApp(store, auth, { staticDir: existsSync(staticDir) ? staticDir : null, secureCookie: process.env.COOKIE_SECURE === '1' });
setInterval(() => store.pruneAnalytics(Number(process.env.ANALYTICS_RETENTION_DAYS ?? 400)), 6 * 3600e3).unref();

createServer((req, res) => { void handler(req, res); }).listen(port, host, () => {
  console.log(`[api] SHIKAOI 3D GUIDE server http://${host}:${port}  static=${existsSync(staticDir) ? staticDir : '(none: use Vite dev)'}`);
});
