#!/usr/bin/env node
// 抽出データ（data/import）とキュレーション（data/curation）を結合し、検証して初期データを生成する。
// 出力: data/seed/bundle.json（DB初期投入・オフライン用スナップショットの元）
import fs from 'node:fs';
import path from 'node:path';
import { CURATION, EXCLUDE, EXTRA_PLACES } from '../data/curation/places.curation.mjs';
import { EVENTS, GIFTS, SIGNAGE, ALERTS, RESTRICTIONS, KIOSK } from '../data/curation/content.curation.mjs';
import { toPublicBundle } from '../src/domain/publish.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../src/domain/search.ts';

const extract = JSON.parse(fs.readFileSync('data/import/shikaoi-net-extract.json', 'utf8'));
const errors = [];
const warn = [];

function areaOf(lat, lng) {
  if (lat > 43.22) return 'shikaribetsu';
  if (lat > 43.15 && lng > 142.995) return 'urimaku';
  if (lat < 43.112 && lng < 143.0) return 'town';
  return 'rural';
}

const places = [];
for (const it of extract.items) {
  const sid = it.source_id.split(':')[1];
  if (EXCLUDE[sid]) continue;
  const c = CURATION[sid];
  if (!c) { errors.push(`未キュレーション: ${it.source_id} ${it.name}`); continue; }
  const phone = (it.phones[0] ?? '').replace(/[\u200e\s]/g, '').replace(/[‐－−ー]/g, '-').replace(/[（(].*$/, '') || null;
  const p = {
    id: c.id,
    name: it.name.replace(/\s+/g, ' ').replace(/　/g, ' ').trim(),
    kana: c.kana,
    name_en: c.name_en,
    kinds: c.kinds,
    area: areaOf(it.lat, it.lng),
    lng: it.lng, lat: it.lat,
    location_role: 'center',
    location_accuracy: c.location_accuracy ?? 'source_pin',
    address: it.address && !/徒歩|協会$/.test(it.address) ? it.address : null,
    phone,
    url: it.official_url,
    summary: c.summary,
    summary_en: c.summary_en,
    food: c.food ?? [],
    menu: (c.menu ?? []).map((m) => ({ ...m, id: `${c.id}--${m.id}`, price_checked_at: null })),
    tags: c.tags ?? [],
    hours: c.hours ? { special: [], closed: [], ...c.hours } : null,
    attributes: {},
    fees: c.fees ?? null,
    walk_only: c.walk_only ?? false,
    furusato_listed: it.furusato_listed,
    stay_minutes: c.stay_minutes,
    notice: c.notice ?? null,
    media: [],
    source: { id: it.source_id, url: it.source_url, publisher: '鹿追町観光協会', retrieved_at: it.retrieved_at },
    verified_at: it.retrieved_at,
    field_verified_at: null,
    publication_status: c.publication_status ?? 'published',
    version: 1,
  };
  if (c.hours?.text && (it.info_line_count ?? it.info_lines?.length ?? 0) === 0 && !/休館|期間/.test(c.hours.text)) warn.push(`${p.id}: 営業時間テキストが抽出行に見当たらない（要再確認）`);
  places.push(p);
}
for (const e of EXTRA_PLACES) {
  places.push({ food: [], menu: [], attributes: {}, furusato_listed: false, media: [], fees: null, walk_only: false, notice: null, publication_status: 'published', version: 1, verified_at: e.source.retrieved_at, field_verified_at: null, ...e, area: areaOf(e.lat, e.lng) });
}

// ---- 検証 ----
const ids = new Set();
const BOUNDS = { w: 142.8, e: 143.3, s: 43.0, n: 43.45 }; // 鹿追町周辺
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
for (const p of places) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.id)) errors.push(`不正なID ${p.id}`);
  if (ids.has(p.id)) errors.push(`ID重複 ${p.id}`);
  ids.add(p.id);
  if (!(p.lng > BOUNDS.w && p.lng < BOUNDS.e && p.lat > BOUNDS.s && p.lat < BOUNDS.n)) errors.push(`座標範囲外 ${p.id} ${p.lat},${p.lng}`);
  if (!p.source?.url) errors.push(`出典なし ${p.id}`);
  for (const r of p.hours?.rules ?? []) {
    if (!TIME.test(r.open) || !TIME.test(r.close)) errors.push(`時刻形式 ${p.id} ${r.open}-${r.close}`);
    if (!r.days.length) errors.push(`曜日なし ${p.id}`);
  }
  for (const m of p.menu) {
    if (m.price_yen != null && (!Number.isInteger(m.price_yen) || m.price_yen < 0)) errors.push(`価格不正 ${m.id}`);
  }
}
for (const ev of EVENTS) if (ev.place_id && !ids.has(ev.place_id)) errors.push(`イベントの施設ID不明 ${ev.id} -> ${ev.place_id}`);
for (const s of SIGNAGE) { const m = s.target?.match(/^#\/place\/(.+)$/); if (m && !ids.has(m[1])) errors.push(`サイネージ遷移先不明 ${s.id}`); }

if (errors.length) { console.error('検証エラー:\n' + errors.join('\n')); process.exit(1); }

const bundle = {
  generated_at: new Date().toISOString(),
  data_version: 1,
  places, events: EVENTS, gifts: GIFTS, signage: SIGNAGE, alerts: ALERTS, restrictions: RESTRICTIONS, kiosk: KIOSK,
  sources: [
    { id: 'shikaoi-net', url: 'https://www.shikaoi.net/', publisher: '鹿追町観光協会', retrieved_at: extract.retrieved_at },
    { id: 'gsi', url: 'https://maps.gsi.go.jp/development/ichiran.html', publisher: '国土地理院', retrieved_at: '2026-12-19' },
  ],
};
fs.mkdirSync('data/seed', { recursive: true });
fs.writeFileSync('data/seed/bundle.json', JSON.stringify(bundle, null, 1));
fs.mkdirSync('public/data', { recursive: true });
// 静的スナップショット（API停止時のフォールバック）。公開フィルタを必ず通す。
fs.writeFileSync('public/data/bundle.json', JSON.stringify(toPublicBundle({ ...bundle, food_categories: DEFAULT_FOOD_CATEGORIES }, new Date())));
const pub = places.filter((p) => p.publication_status === 'published');
const eat = pub.filter((p) => p.kinds.includes('eat'));
console.log(`places ${places.length} (published ${pub.length}, eat ${eat.length}, with hours ${pub.filter((p) => p.hours).length}, with menu ${pub.filter((p) => p.menu.length).length}); events ${EVENTS.length}; signage ${SIGNAGE.length}`);
if (warn.length) console.log('注意:\n' + warn.join('\n'));
