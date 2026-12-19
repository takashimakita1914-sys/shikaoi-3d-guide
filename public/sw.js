// SHIKAOI 3D GUIDE Service Worker
// 目的：通信が途切れても案内端末が最後に取得した情報で動き続けること。
// - アプリ本体・公開データ・道路グラフ：ネットワーク優先、失敗時はキャッシュ
// - 地理院タイル：キャッシュ優先（上限件数あり）
// - 管理画面・管理API・分析送信はキャッシュしない
const VERSION = 'sg-v1';
const SHELL = `${VERSION}-shell`;
const TILES = `${VERSION}-tiles`;
const TILE_LIMIT = 3000;
const PHOTOS = `${VERSION}-photos`; // 観光協会の写真：表示したものだけを保存（キャッシュ優先・上限件数あり）
const PHOTO_LIMIT = 800;
// 配置先のパス（GitHub Pages ではリポジトリ名の下）に合わせて相対で解決する
const BASE = new URL('./', self.location).pathname;
const PRECACHE = ['', 'index.html', 'data/bundle.json', 'data/roads.json', 'icon.svg', 'manifest.webmanifest'].map((p) => BASE + p);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function networkFirst(req, cacheKey) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(cacheKey ?? req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(cacheKey ?? req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await cache.match(BASE + 'index.html')) ?? Response.error();
    return Response.error();
  }
}

let tileCount = -1;
async function tileCacheFirst(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    if (tileCount < 0) tileCount = (await cache.keys()).length; else tileCount++;
    if (tileCount > TILE_LIMIT) {
      const keys = await cache.keys();
      for (const k of keys.slice(0, keys.length - TILE_LIMIT)) await cache.delete(k);
      tileCount = TILE_LIMIT;
    }
  }
  return res;
}

async function photoCacheFirst(req) {
  const cache = await caches.open(PHOTOS);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - PHOTO_LIMIT))) await cache.delete(k);
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/admin') || url.pathname.startsWith('/admin') || url.pathname === '/api/analytics') return;
    if (url.pathname === '/api/public/bundle') return e.respondWith(networkFirst(req, '/api/public/bundle'));
    if (req.mode === 'navigate') return e.respondWith(networkFirst(req, BASE + 'index.html'));
    if (url.pathname.startsWith(BASE + 'photos/') || url.pathname.startsWith(BASE + 'gift-photos/')) return e.respondWith(photoCacheFirst(req).catch(() => Response.error()));
    return e.respondWith(networkFirst(req));
  }
  if (url.hostname === 'cyberjapandata.gsi.go.jp') return e.respondWith(tileCacheFirst(req).catch(() => Response.error()));
});
