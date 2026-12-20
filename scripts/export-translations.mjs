// 訳文のネイティブ確認用に、公開中の訳を表（CSV）に書き出す。
// 使い方：node scripts/export-translations.mjs [出力フォルダ]
//   → <出力>/訳の確認_画面文言.csv・_施設.csv・_メニュー.csv・_コース.csv・_料理の分類.csv・_全部.csv（UTF-8 BOM付き、Excel 可）
// 「修正」列に、直した訳を書いてもらう。訳が空の欄は未訳（日本語または英語で表示中）。出力は公開しない。
import fs from 'node:fs';
import path from 'node:path';
import { DICTS } from '../src/app/i18n.ts';
import { MARKS } from '../src/domain/marks.ts';
import { toCsv } from './lib/csv.mjs';

const OUT = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? 'dist-check/translations';
const b = JSON.parse(fs.readFileSync('public/data/bundle.json', 'utf8'));
const HEAD = ['種別', 'キー', '日本語', 'English', '繁體中文', '简体中文', '한국어', '状態', '修正（言語：直した訳）', 'メモ'];
const L = ['zh-Hant', 'zh-Hans', 'ko'];
const sheets = {};
const add = (sheet, kind, key, ja, en, extra, status) => {
  if (!ja) return;
  (sheets[sheet] ??= []).push([kind, key, ja, en ?? '', ...L.map((l) => extra?.[l] ?? ''), status ?? (en && L.every((l) => extra?.[l]) ? '下書き（未確認）' : '未訳あり'), '', '']);
};

for (const k of Object.keys(DICTS.ja)) add('画面文言', '画面', k, DICTS.ja[k], DICTS.en[k], Object.fromEntries(L.map((l) => [l, DICTS[l][k]])), DICTS.en[k] === DICTS.ja[k] ? '同じ表記' : undefined);
for (const [k, m] of Object.entries(MARKS)) add('画面文言', '食材マーク', k, m.label[0], m.label[1], { 'zh-Hant': m.label[2], 'zh-Hans': m.label[3], ko: m.label[4] });
for (const c of b.food_categories) add('料理の分類', '料理の分類', c.id, c.label, c.label_en, c.label_i18n);
const places = b.places.filter((p) => !p.hidden);
for (const p of places) {
  add('施設', '施設名', p.id, p.name, p.name_en, Object.fromEntries(L.map((l) => [l, p.i18n?.[l]?.name])));
  add('施設', '施設の紹介', p.id, p.summary, p.summary_en, Object.fromEntries(L.map((l) => [l, p.i18n?.[l]?.summary])));
}
const sections = new Map();
for (const p of places) for (const m of p.menu) {
  const st = m.draft ? '下書き（店舗確認前）' : undefined;
  add('メニュー', '品名', m.id, m.name, m.name_en, Object.fromEntries(L.map((l) => [l, m.i18n?.[l]?.name])), m.name_en ? st : '未訳あり');
  if (m.description) add('メニュー', '説明', m.id, m.description, m.description_en, Object.fromEntries(L.map((l) => [l, m.i18n?.[l]?.description])));
  if (m.note) add('メニュー', '注記', m.id, m.note, m.note_en, Object.fromEntries(L.map((l) => [l, m.i18n?.[l]?.note])));
  if (m.section && !sections.has(m.section)) sections.set(m.section, m);
}
for (const [s, m] of sections) add('メニュー', '区分', s, s, m.section_en, Object.fromEntries(L.map((l) => [l, m.i18n?.[l]?.section])));
const T5 = (t) => ({ en: t[1], 'zh-Hant': t[2], 'zh-Hans': t[3], ko: t[4] });
for (const c of b.courses ?? []) {
  add('コース', 'コース名', c.id, c.title[0], c.title[1], T5(c.title));
  add('コース', 'コースの説明', c.id, c.summary[0], c.summary[1], T5(c.summary));
  c.stops.forEach((s, i) => s.note && add('コース', '立ち寄りの注記', `${c.id}#${i + 1}`, s.note[0], s.note[1], T5(s.note)));
}

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [name, rows] of Object.entries(sheets)) { fs.writeFileSync(path.join(OUT, `訳の確認_${name}.csv`), toCsv([HEAD, ...rows])); total += rows.length; }
fs.writeFileSync(path.join(OUT, '訳の確認_全部.csv'), toCsv([HEAD, ...Object.values(sheets).flat()]));
const missing = Object.values(sheets).flat().filter((r) => r[7] === '未訳あり').length;
console.log(`${total}件（未訳あり ${missing}件）→ ${OUT}`);
for (const [name, rows] of Object.entries(sheets)) console.log(`  ${name}：${rows.length}件`);
