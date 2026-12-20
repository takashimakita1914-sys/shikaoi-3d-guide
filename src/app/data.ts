import type { PublicBundle } from '../domain/types.ts';
import { buildGraph, type RoadGraph, type RoadGraphJson } from '../domain/route.ts';

const CACHE_KEY = 'shikaoi.bundle.v1';
/** 試用版（Claude の試用ページ）：地図なし・案内端末モード固定 */
export const STATIC_TRIAL = import.meta.env.VITE_STATIC === '1';
/** GitHub Pages 版：サーバーなし。3D地図は使えるが、管理画面・利用状況の記録はない */
export const PAGES = import.meta.env.VITE_PAGES === '1';
/** API を使わず同梱データで動く（試用版・Pages 版） */
export const NO_API = STATIC_TRIAL || PAGES;
/** QRに載せる公開URL（ビルド時に指定した場合は端末設定より優先） */
const PUBLIC_BASE_URL: string = import.meta.env.VITE_PUBLIC_BASE_URL ?? '';
const asset = (p: string) => import.meta.env.BASE_URL + p;

export interface LoadedBundle { bundle: PublicBundle; from: 'api' | 'static' | 'cache'; syncedAt: string }

/** 公開データの取得：API → 同梱スナップショット → 端末キャッシュ の順に試す */
export async function loadBundle(): Promise<LoadedBundle> {
  const tryFetch = async (url: string, ms = 6000) => {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url, { signal: ac.signal, cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()) as PublicBundle;
    } finally { clearTimeout(timer); }
  };
  if (!NO_API) try {
    const bundle = await tryFetch('/api/public/bundle');
    const syncedAt = new Date().toISOString();
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ bundle, syncedAt })); } catch { /* 容量超過は無視 */ }
    return { bundle, from: 'api', syncedAt };
  } catch { /* fallthrough */ }
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) { const c = JSON.parse(cached); return { bundle: c.bundle, from: 'cache', syncedAt: c.syncedAt }; }
  } catch { /* fallthrough */ }
  const bundle = await tryFetch(asset('data/bundle.json'), 10000);
  if (PUBLIC_BASE_URL) bundle.kiosk = { ...bundle.kiosk, public_base_url: PUBLIC_BASE_URL };
  return { bundle, from: 'static', syncedAt: bundle.generated_at };
}

let lastEtag: string | null = null;
/** 管理画面での更新を取り込むための定期確認（変更がなければ null）。失敗時も null で現在の表示を維持 */
export async function refreshBundle(): Promise<LoadedBundle | null> {
  if (NO_API) return null;
  try {
    const r = await fetch('/api/public/bundle', { cache: 'no-store', headers: lastEtag ? { 'If-None-Match': lastEtag } : {} });
    if (r.status === 304 || !r.ok) return null;
    const etag = r.headers.get('etag');
    const bundle = (await r.json()) as PublicBundle;
    const first = lastEtag === null;
    lastEtag = etag;
    const syncedAt = new Date().toISOString();
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ bundle, syncedAt })); } catch { /* noop */ }
    return first ? { bundle, from: 'api', syncedAt, firstCheck: true } as LoadedBundle & { firstCheck: true } : { bundle, from: 'api', syncedAt };
  } catch { return null; }
}

let graphPromise: Promise<RoadGraph> | null = null;
export function loadRoadGraph(): Promise<RoadGraph> {
  graphPromise ??= fetch(asset('data/roads.json')).then((r) => { if (!r.ok) throw new Error('roads ' + r.status); return r.json(); }).then((j: RoadGraphJson) => buildGraph(j));
  graphPromise.catch(() => { graphPromise = null; });
  return graphPromise;
}

export const STATS_KEY = 'shikaoi.stats';
/** 端末内の利用集計：{ 'YYYY-MM-DD': { 't:種類': 回数, 'p:種類:施設ID': 回数, 'l:言語': 回数, 'c:料理カテゴリー': 回数 } }（90日分） */
export type DayStats = Record<string, number>;
const SAFE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
function bumpLocal(type: string, data: Record<string, string | number | null | undefined>) {
  try {
    const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
    const all = JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') as Record<string, DayStats>;
    const d = (all[day] ??= {});
    const inc = (k: string) => { d[k] = (d[k] ?? 0) + 1; };
    if (!SAFE.test(type)) return;
    inc(`t:${type}`);
    if (typeof data.place_id === 'string' && SAFE.test(data.place_id)) inc(`p:${type}:${data.place_id}`);
    if (typeof data.category === 'string' && SAFE.test(data.category)) inc(`c:${data.category}`);
    if (type === 'session_start' || type === 'language' || type === 'shop_kiosk_view' || type === 'menu_view') {
      const l = typeof data.locale === 'string' ? data.locale : document.documentElement.lang;
      if (SAFE.test(l)) inc(`l:${type}:${l}`);
    }
    const days = Object.keys(all).sort();
    for (const k of days.slice(0, Math.max(0, days.length - 90))) delete all[k];
    localStorage.setItem(STATS_KEY, JSON.stringify(all));
  } catch { /* 容量超過などは無視 */ }
}

/** 匿名の利用イベント（個人情報・自由入力・位置履歴は送らない）。端末内にも回数だけを集計する */
export function track(type: string, data: Record<string, string | number | null | undefined> = {}) {
  bumpLocal(type, data);
  try {
    const body = JSON.stringify({ type, ...data, device: matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape', mode: document.documentElement.dataset.mode ?? 'web', ts: new Date().toISOString() });
    if (!NO_API && navigator.sendBeacon) navigator.sendBeacon('/api/analytics', new Blob([body], { type: 'application/json' }));
  } catch { /* 分析失敗は無視 */ }
}
