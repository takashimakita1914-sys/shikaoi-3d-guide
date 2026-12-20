// 店舗確認の記入表（CSV）を作る。店舗確認前（下書き）のメニューを1行1品で並べ、確認結果を書き込めるようにする。
// 使い方：node scripts/menu-confirm-sheet.mjs [出力フォルダ] [--only=id,id]
//   → <出力>/メニュー確認記入表_全店.csv と 店舗ごとの CSV。Excel・Googleスプレッドシートで開ける（UTF-8 BOM付き）。
// 記入後は scripts/menu-confirm-apply.mjs で data/curation/menus.json に反映する。出力は公開しない（dist-check/ は Git 管理外）。
import fs from 'node:fs';
import path from 'node:path';
import { readMenus } from './lib/menus-json.mjs';
import { marksOf } from './lib/menu-marks.mjs';
import { toCsv } from './lib/csv.mjs';
import { MARK_JA, HEADER, EXTRA_ROWS } from './lib/menu-confirm.mjs';

const OUT = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? 'dist-check/confirm';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const bundle = JSON.parse(fs.readFileSync('data/seed/bundle.json', 'utf8'));
const nameOf = (id) => bundle.places.find((p) => p.id === id)?.name ?? id;
const menus = readMenus().places;
const shops = Object.entries(menus).filter(([id, m]) => m.status === 'draft' && (!ONLY || ONLY.includes(id)));
if (!shops.length) { console.log('店舗確認前のメニューはありません'); process.exit(0); }

fs.mkdirSync(OUT, { recursive: true });
const all = [HEADER];
for (const [id, m] of shops) {
  const rows = m.items.map((it) => [id, nameOf(id), it.id, it.section ?? '', it.name, it.price_yen ?? '', '', '', '', '', marksOf(it, id).map((k) => MARK_JA[k]).join('・') || 'なし', '', '']);
  for (let i = 0; i < EXTRA_ROWS; i++) rows.push([id, nameOf(id), '', '', '', '', '', '', '', '', '', '', '']);
  all.push(...rows);
  fs.writeFileSync(path.join(OUT, `メニュー確認記入表_${nameOf(id).replace(/[\\/:*?"<>|\s]/g, '')}.csv`), toCsv([HEADER, ...rows]));
}
fs.writeFileSync(path.join(OUT, 'メニュー確認記入表_全店.csv'), toCsv(all));
console.log(`${shops.length}店・${all.length - 1}行 → ${OUT}`);
console.log('記入のしかた：掲載は ○ か ×。価格は確認した金額（数字だけ）。税は「税込」「税別」。品名・食材マークは直す場合だけ記入（マークは 豚肉・牛肉・鶏肉・羊肉・鹿肉・魚介・お酒・辛い・そば粉 を「・」区切り、無ければ「なし」）。追加の品は品目IDを空けて、区分・品名・価格を記入。');
