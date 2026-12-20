#!/usr/bin/env node
// 抽出データ（data/import）とキュレーション（data/curation）を結合し、検証して初期データを生成する。
// 出力: data/seed/bundle.json（DB初期投入・オフライン用スナップショットの元）
import fs from 'node:fs';
import path from 'node:path';
import { CURATION, EXCLUDE, EXTRA_PLACES } from '../data/curation/places.curation.mjs';
import { EVENTS, GIFTS, SIGNAGE, ALERTS, RESTRICTIONS, KIOSK } from '../data/curation/content.curation.mjs';
import { COURSES } from '../data/curation/courses.curation.mjs';
import { FAQ } from '../data/curation/faq.curation.mjs';
import { toPublicBundle } from '../src/domain/publish.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../src/domain/search.ts';
import { marksOf } from './lib/menu-marks.mjs';
import { ITEM_TR as ITEM_TR_BASE, SECTION_TR as SECTION_TR_BASE, MENU_TR_META } from '../data/curation/menu-translations.mjs';
import { ITEM_TR_2026, SECTION_TR_2026 } from '../data/curation/menu-translations-2026.mjs';
const ITEM_TR = { ...ITEM_TR_BASE, ...ITEM_TR_2026 };
const SECTION_TR = { ...SECTION_TR_BASE, ...SECTION_TR_2026 };

const extract = JSON.parse(fs.readFileSync('data/import/shikaoi-net-extract.json', 'utf8'));
// 観光協会サイトの写真（scripts/import-photos.py で取得。使用許諾済み）
const PHOTOS = fs.existsSync('data/import/photos.json') ? JSON.parse(fs.readFileSync('data/import/photos.json', 'utf8')) : { places: {} };
// 多言語訳（繁体字・簡体字・韓国語）
const TR = JSON.parse(fs.readFileSync('data/curation/translations.json', 'utf8'));
const LOCS = ['zh-Hant', 'zh-Hans', 'ko'];
// 店舗公式サイトのメニュー（品名・価格・出典・確認日）
const MENUS = JSON.parse(fs.readFileSync('data/curation/menus.json', 'utf8')).places;
const MENU_PHOTOS = JSON.parse(fs.readFileSync('data/curation/menu-photos.json', 'utf8'));
const withPhoto = (pid, items) => items.map((it) => {
  const n = MENU_PHOTOS[pid]?.[it.id.slice(pid.length + 2)];
  const ph = n ? PHOTOS.places[pid]?.[n - 1] : null;
  if (n && !ph) errors.push(`メニュー写真が見つからない ${it.id} #${n}`);
  // 横長のバナー画像（比 2.2 以上）は元画像の上下が切り取られているため、料理写真には使わない
  if (ph && ph.w && ph.h && ph.w / ph.h >= 2.2) return it;
  return ph ? { ...it, photo: ph.thumb, photo_large: ph.file, photo_w: ph.w, photo_h: ph.h } : it;
});
// メニューの多言語訳（下書き）。[en, zh-Hant, zh-Hans, ko]
const usedTr = new Set();
const withTr = (items) => items.map((it) => {
  const t = ITEM_TR[it.id];
  const st = it.section ? SECTION_TR[it.section] : null;
  if (it.section && !st) warn.push(`区分の訳なし ${it.section}`);
  // 店舗確認で品名が変わった品は、古い訳を使わない（訳し直すまで日本語で表示）
  if (it.retranslate) { if (t) usedTr.add(it.id); warn.push(`品名が変わったため訳し直しが必要 ${it.id}`); return it; }
  if (!t) { warn.push(`メニューの訳なし ${it.id}`); return it; }
  usedTr.add(it.id);
  const out = { ...it, name_en: t.name[0], tr_status: MENU_TR_META.status };
  if (t.description) out.description_en = t.description[0];
  if (t.note) out.note_en = t.note[0];
  if (st) out.section_en = st[0];
  out.i18n = Object.fromEntries(LOCS.map((l, i) => [l, Object.fromEntries([
    ['name', t.name[i + 1]], ['description', t.description?.[i + 1]], ['note', t.note?.[i + 1]], ['section', st?.[i + 1]],
  ].filter(([, v]) => v))]));
  return out;
});
// 主な食材・注意（目安）。menus.json の品目に marks があればそれを正とする（店舗確認で直したもの）
const withMarks = (id, items) => items.map((it) => ({ ...it, marks: it.marks ?? marksOf(it, id) }));
const menuOf = (id, base) => withMarks(id, withTr(withPhoto(id, menuRaw(id, base))));
const menuRaw = (id, base) => {
  const mm = MENUS[id];
  if (!mm) return base;
  // status 'draft'：店舗確認前の下書き（Googleマップ掲載写真などから作成）。価格・出典URLは公開せず、確認が済んだら status を外す
  // keep：出典（観光協会）由来の既存品目のうち残すもの（写真付きの紹介など）
  if (mm.status === 'draft') return [
    ...base.filter((b) => (mm.keep ?? []).includes(b.id.slice(id.length + 2))),
    ...mm.items.map(({ price_yen: _p, tax: _t, price_note: _n, ...it }) => ({ meal: undefined, ...it, id: `${id}--${it.id}`, price_yen: null, price_checked_at: null, draft: true })),
  ];
  // status 'confirmed'：店舗に確認済み（scripts/menu-confirm-apply.mjs で反映）。価格は確認日つきで公開。出典URLはない（店舗確認）
  if (mm.status === 'confirmed') return [
    ...base.filter((b) => (mm.keep ?? []).includes(b.id.slice(id.length + 2))),
    ...mm.items.map((it) => ({ meal: undefined, ...it, id: `${id}--${it.id}`, price_checked_at: it.price_yen != null ? mm.checked_at : null, source_url: null })),
  ];
  return mm.items.map((it) => ({ meal: undefined, ...it, id: `${id}--${it.id}`, price_checked_at: it.price_yen != null ? mm.checked_at : null, source_url: mm.source_url }));
};
const i18nOf = (entry) => entry ? Object.fromEntries(LOCS.filter((l) => entry[l]).map((l) => [l, entry[l]])) : undefined;
const mediaOf = (id, name) => (PHOTOS.places[id] ?? []).map((ph, i) => ({
  id: `${id}--photo${i + 1}`, url: ph.file, thumb: ph.thumb, alt: `${name}の写真${i + 1}`,
  credit: PHOTOS.credit ?? '写真：鹿追町観光協会', rights: PHOTOS.rights ?? 'pending', source_url: ph.source_url, w: ph.w, h: ph.h,
}));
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
    // c.pos：出典の地図ピンが建物からずれている施設の位置補正 [経度, 緯度]（根拠は curation の pos_note）
    area: areaOf(c.pos?.[1] ?? it.lat, c.pos?.[0] ?? it.lng),
    lng: c.pos?.[0] ?? it.lng, lat: c.pos?.[1] ?? it.lat,
    location_role: 'center',
    location_accuracy: c.location_accuracy ?? (c.pos ? 'estimated' : 'source_pin'),
    address: it.address && !/徒歩|協会$/.test(it.address) ? it.address : null,
    phone,
    url: it.official_url,
    summary: c.summary,
    summary_en: c.summary_en,
    food: [...new Set([...(c.food ?? []), ...(MENUS[c.id]?.items ?? []).flatMap((x) => x.food)])],
    menu: menuOf(c.id, (c.menu ?? []).map((m) => ({ ...m, id: `${c.id}--${m.id}`, price_checked_at: null }))),
    tags: c.tags ?? [],
    hours: c.hours ? { special: [], closed: [], ...c.hours } : null,
    attributes: {},
    fees: c.fees ?? null,
    walk_only: c.walk_only ?? false,
    furusato_listed: it.furusato_listed,
    stay_minutes: c.stay_minutes,
    notice: c.notice ?? null,
    hidden: c.hidden ?? false,
    media: mediaOf(c.id, it.name),
    i18n: i18nOf(TR.places[c.id]),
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
  places.push({ food: [], menu: [], attributes: {}, furusato_listed: false, media: mediaOf(e.id, e.name), i18n: i18nOf(TR.places[e.id]), fees: null, walk_only: false, notice: null, publication_status: 'published', version: 1, verified_at: e.source.retrieved_at, field_verified_at: null, ...e, area: areaOf(e.lat, e.lng) });
}
for (const ev of EVENTS) { const t = i18nOf(TR.events[ev.id]); if (t) ev.i18n = t; }
for (const sg of SIGNAGE) { const t = i18nOf(TR.signage[sg.id]); if (t) sg.i18n = t; }
// おすすめ返礼品（data/curation/gifts.json：鹿追町ふるさと納税サイトの特集ページから作成。approved でなければ下書き＝非公開）
const GIFT_SRC = JSON.parse(fs.readFileSync('data/curation/gifts.json', 'utf8'));
const CHOICE = (id) => `https://www.furusato-tax.jp/product/detail/01634/${id}`;
for (const g of GIFT_SRC.gifts) {
  const ph = g.photo;
  for (const f of [ph.file, ph.thumb]) if (!fs.existsSync(`public/${f}`)) throw new Error(`gift photo missing: ${f}`);
  GIFTS.push({
    id: g.id, name: g.name, provider_place_id: g.provider_place_id, provider_name: g.provider_name, category: g.category,
    description: g.description ?? '', amount_yen: g.amount_yen ?? null, contents: null, accepting: true, featured: true,
    supervision: GIFT_SRC.approved ? 'approved' : 'pending',
    links: [{ portal: 'town', url: g.page_url }, ...(g.choice_id ? [{ portal: 'choice', url: CHOICE(g.choice_id) }] : [])],
    media: [{ id: `${g.id}--photo`, url: ph.file, thumb: ph.thumb, alt: g.name, credit: GIFT_SRC.photo_credit, rights: GIFT_SRC.approved ? 'approved' : 'pending', source_url: ph.source_url, w: ph.w, h: ph.h }],
    source: { id: 'shikaoi-furusato', url: g.page_url, publisher: GIFT_SRC.source.publisher, retrieved_at: GIFT_SRC.source.retrieved_at },
    publication_status: GIFT_SRC.approved ? 'published' : 'draft',
  });
}
const FOOD_CATEGORIES = DEFAULT_FOOD_CATEGORIES.map((f) => (TR.food_categories[f.id] ? { ...f, label_i18n: TR.food_categories[f.id] } : f));
{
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
for (const c of COURSES) for (const st of c.stops) if (!ids.has(st.place_id)) errors.push(`コースの立寄り先不明 ${c.id}: ${st.place_id}`);
for (const s of SIGNAGE) { const m = s.target?.match(/^#\/place\/(.+)$/); if (m && !ids.has(m[1])) errors.push(`サイネージ遷移先不明 ${s.id}`); }

// 店舗確認で掲載をやめた品の訳は残っていても誤りではない（警告のみ）
const confirmedShop = (k) => MENUS[k.split('--')[0]]?.status === 'confirmed';
for (const k of Object.keys(ITEM_TR)) if (!usedTr.has(k)) (confirmedShop(k) ? warn : errors).push(`メニュー訳の品目が存在しない ${k}`);
if (errors.length) { console.error('検証エラー:\n' + errors.join('\n')); process.exit(1); }

const bundle = {
  generated_at: new Date().toISOString(),
  data_version: 1,
  places, events: EVENTS, gifts: GIFTS, food_categories: FOOD_CATEGORIES, signage: SIGNAGE, courses: COURSES, faq: FAQ, alerts: ALERTS, restrictions: RESTRICTIONS, kiosk: KIOSK,
  sources: [
    { id: 'shikaoi-net', url: 'https://www.shikaoi.net/', publisher: '鹿追町観光協会', retrieved_at: extract.retrieved_at },
    { id: 'gsi', url: 'https://maps.gsi.go.jp/development/ichiran.html', publisher: '国土地理院', retrieved_at: '2026-12-19' },
  ],
};
fs.mkdirSync('data/seed', { recursive: true });
fs.writeFileSync('data/seed/bundle.json', JSON.stringify(bundle, null, 1));
fs.mkdirSync('public/data', { recursive: true });
// 静的スナップショット（API停止時のフォールバック）。公開フィルタを必ず通す。
fs.writeFileSync('public/data/bundle.json', JSON.stringify(toPublicBundle(bundle, new Date())));
const pub = places.filter((p) => p.publication_status === 'published');
const eat = pub.filter((p) => p.kinds.includes('eat'));
console.log(`places ${places.length} (published ${pub.length}, eat ${eat.length}, with hours ${pub.filter((p) => p.hours).length}, with menu ${pub.filter((p) => p.menu.length).length}); events ${EVENTS.length}; signage ${SIGNAGE.length}`);
if (warn.length) console.log('注意:\n' + warn.join('\n'));
