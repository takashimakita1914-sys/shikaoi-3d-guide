// 店舗確認の記入表（CSV）を data/curation/menus.json に反映する。
// 使い方：node scripts/menu-confirm-apply.mjs <記入表.csv> --date=YYYY-MM-DD [--write]
//   --write がなければ確認だけ（変更内容を表示し、ファイルは変えない）。
// 記入表の全品に ○/× が入っている店だけを「店舗確認済み（status: confirmed）」にし、価格を確認日つきで公開する。
// 品名を直した品は古い訳を使わず、訳し直すまで日本語で表示する（retranslate）。
import fs from 'node:fs';
import { readMenus, writeMenus } from './lib/menus-json.mjs';
import { parseCsv } from './lib/csv.mjs';
import { readConfirmRows } from './lib/menu-confirm.mjs';

const file = process.argv.find((a, i) => i >= 2 && !a.startsWith('--'));
const date = process.argv.find((a) => a.startsWith('--date='))?.slice(7);
const WRITE = process.argv.includes('--write');
if (!file || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('使い方：node scripts/menu-confirm-apply.mjs <記入表.csv> --date=YYYY-MM-DD [--write]');
  process.exit(2);
}
const d = readMenus();
const { shops, errors } = readConfirmRows(parseCsv(fs.readFileSync(file, 'utf8')));
const log = [];
for (const [shop, { rows }] of shops) {
  const m = d.places[shop];
  if (!m) { errors.push(`店舗IDがメニューデータにありません：${shop}`); continue; }
  if (m.status !== 'draft') { errors.push(`${shop}：店舗確認前（下書き）のメニューではありません（status: ${m.status ?? '公式'}）`); continue; }
  const byId = new Map(m.items.map((it) => [it.id, it]));
  const listed = new Set(rows.filter((r) => r.itemId).map((r) => r.itemId));
  const unknown = [...listed].filter((id) => !byId.has(id));
  if (unknown.length) errors.push(`${shop}：品目IDが見つかりません（${unknown.join('、')}）`);
  const missing = m.items.filter((it) => !listed.has(it.id)).map((it) => it.name);
  if (missing.length) errors.push(`${shop}：記入表にない品があります（${missing.slice(0, 5).join('、')}${missing.length > 5 ? ' ほか' : ''}）。全品に ○/× を記入してください`);
  const items = [];
  let n = 0;
  for (const r of rows) {
    if (!r.keep) { log.push(`${shop}  削除  ${byId.get(r.itemId)?.name}`); continue; }
    if (r.itemId) {
      const it = { ...byId.get(r.itemId) };
      if (!it.id) continue;
      if (r.rename && r.rename !== it.name) { log.push(`${shop}  品名  ${it.name} → ${r.rename}`); it.name = r.rename; it.retranslate = true; }
      it.price_yen = r.price;
      if (r.tax) it.tax = r.tax; else delete it.tax;
      if (r.marks) it.marks = r.marks;
      delete it.price_note;
      items.push(it);
      if (r.price == null) log.push(`${shop}  注意  ${it.name} は価格が空欄（「お店でお尋ねください」と表示）`);
    } else {
      while (byId.has(`c${String(++n).padStart(3, '0')}`));
      const it = { id: `c${String(n).padStart(3, '0')}`, section: r.section || undefined, name: r.rename, price_yen: r.price, food: [] };
      if (!it.section) delete it.section;
      if (r.tax) it.tax = r.tax;
      if (r.marks) it.marks = r.marks;
      items.push(it);
      log.push(`${shop}  追加  ${r.rename}（料理の分類 food は未設定。必要なら追記）`);
    }
  }
  const { status: _s, ...rest } = m;
  d.places[shop] = { status: 'confirmed', checked_at: date, confirmed_via: '店舗確認（メニュー確認のお願い）', ...Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'items')), items };
  log.push(`${shop}  確認済みにする（${items.length}品、確認日 ${date}）`);
}
if (errors.length) { console.error('反映できません：\n- ' + errors.join('\n- ')); process.exit(1); }
console.log(log.join('\n') || '変更なし');
if (WRITE) { writeMenus(d); console.log('\nmenus.json に反映しました。node scripts/build-seed.mjs でデータを作り直してください。'); }
else console.log('\n（確認のみ。反映するには --write を付けて実行）');
