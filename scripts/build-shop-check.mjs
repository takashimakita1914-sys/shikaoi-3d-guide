// 店舗に渡す「メニュー確認のお願い」（印刷用）を作る。
// 対象：店舗確認前の下書きメニュー（menus.json の status:'draft'）がある店と、メニュー未登録の飲食店のうち指定した店。
// 下書きの価格（掲載写真の転記）は確認用にだけ載せる：出力先は Git 管理外（既定 dist-check/）で、公開サイトには置かない。
// 使い方：node scripts/build-shop-check.mjs [出力フォルダ]
//   → <出力>/index.html（全店まとめ、店ごとに改ページ）と <出力>/<施設ID>.html。PDF は Playwright で印刷（--pdf）。
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? 'dist-check';
const PDF = process.argv.includes('--pdf');
const MENUS = JSON.parse(fs.readFileSync('data/curation/menus.json', 'utf8')).places;
const bundle = JSON.parse(fs.readFileSync('public/data/bundle.json', 'utf8'));
const P = new Map(bundle.places.map((p) => [p.id, p]));
/** 下書きはないが、メニューを一から書いてもらう店（空欄の用紙） */
const BLANK = ['calcal-machinaka'];
const TODAY = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MARK_JA = { pork: '豚肉', beef: '牛肉', chicken: '鶏肉', lamb: '羊肉', venison: '鹿肉', seafood: '魚介', alcohol: 'お酒', spicy: '辛い', soba: 'そば粉' };
const marksJa = (m) => (m?.marks?.length ? m.marks.map((k) => MARK_JA[k]).join('・') : '');
const yen = (n, from) => (n == null ? '（判読できず）' : `${n.toLocaleString()}円${from ? '〜' : ''}`);

function sheet(id) {
  const p = P.get(id);
  if (!p) throw new Error(`施設がない: ${id}`);
  const mm = MENUS[id];
  const draft = mm?.status === 'draft' ? mm : null;
  const pub = new Map(p.menu.map((m) => [m.id.slice(id.length + 2), m]));
  // 確認する品目：下書き（写真の価格つき）＋ 残している既存の紹介品目（価格なし）
  const rows = [
    ...(draft?.keep ?? []).map((k) => ({ section: '紹介（観光協会の掲載より）', name: pub.get(k)?.name ?? k, en: pub.get(k)?.name_en, mk: marksJa(pub.get(k)), price: '—' })),
    ...(draft?.items ?? []).map((it) => ({ section: it.section, name: it.name, en: pub.get(it.id)?.name_en, mk: marksJa(pub.get(it.id)), price: yen(it.price_yen, it.price_from), tax: it.tax })),
  ];
  let lastSec = null;
  const body = rows.map((r) => {
    const head = r.section !== lastSec ? `<tr class="sec"><th colspan="4">${esc(r.section)}</th></tr>` : '';
    lastSec = r.section;
    return `${head}<tr><td class="ck">□</td><td class="nm">${esc(r.name)}${r.en ? `<span class="en">${esc(r.en)}</span>` : ''}${r.mk ? `<span class="mk">食材マーク：${esc(r.mk)}</span>` : ''}</td><td class="pr">${esc(r.price)}</td><td class="fix"></td></tr>`;
  }).join('\n');
  const blankRows = Array.from({ length: draft ? 6 : 18 }, () => '<tr class="blank"><td class="ck">□</td><td class="nm"></td><td class="pr"></td><td class="fix"></td></tr>').join('');
  const src = draft ? `${esc(draft.source_label)}をもとに作成` : 'メニューが未登録です';
  return `
<section class="sheet" id="${esc(id)}">
  <header>
    <p class="kicker">SHIKAOI 3D GUIDE（道の駅しかおい 観光案内）</p>
    <h1>メニュー確認のお願い<span class="shop">${esc(p.name)} 様</span></h1>
    <p class="lead">道の駅しかおいの観光案内（タッチパネル・スマートフォン、日本語・英語・中国語・韓国語）で、お店のメニューをご紹介します。<br>
    下の一覧は <b>${src}</b>した下書きです。<b>価格は、お店にご確認いただくまで案内には表示しません。</b></p>
    <ol class="how">
      <li>正しい品は <b>□ に ✓</b> を付けてください。</li>
      <li>品名・価格が違うときは、右の「直すところ」に正しい内容を書いてください。</li>
      <li>今は出していない品は、品名に <b>線を引いて</b> ください。</li>
      <li>載っていない品・おすすめの品は、最後の空欄に書き足してください。</li>
      <li>「食材マーク」（豚肉・そば粉・お酒など。外国の方向けの目安）が違うとき・足りないときも、右に書いてください。</li>
    </ol>
  </header>
  <table class="info">
    <tr><th>営業時間・定休日</th><td>${esc(p.hours?.text ?? '（未登録）')}</td><td class="fix"></td></tr>
    <tr><th>電話</th><td>${esc(p.phone ?? '（未登録）')}</td><td class="fix"></td></tr>
    <tr><th>住所</th><td>${esc(p.address ?? '（未登録）')}</td><td class="fix"></td></tr>
  </table>
  <table class="menu">
    <thead><tr><th class="ck">✓</th><th>品名（下は英語の訳）</th><th class="pr">価格（写真より）</th><th class="fix">直すところ</th></tr></thead>
    <tbody>
${body}
      <tr class="sec"><th colspan="4">書き足し（載っていない品・おすすめ）</th></tr>
      ${blankRows}
    </tbody>
  </table>
  <table class="sign">
    <tr><th>価格の表示</th><td>□ 確認した価格を案内に表示してよい　□ 価格は表示しない</td></tr>
    <tr><th>税の扱い</th><td>□ 税込　□ 税別</td></tr>
    <tr><th>ご確認日</th><td>　　　　年　　月　　日</td></tr>
    <tr><th>ご確認者</th><td></td></tr>
  </table>
  <footer>作成 ${TODAY}　／　英語などの訳は案内側で用意し、注文時は日本語の品名をお店の方に見せるよう案内しています。</footer>
</section>`;
}

const CSS = `
@page { size: A4; margin: 12mm 11mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic", "WenQuanYi Zen Hei", sans-serif; color: #1d2a22; font-size: 10.5pt; line-height: 1.45; }
.sheet { page-break-after: always; padding: 0; }
.sheet:last-child { page-break-after: auto; }
.kicker { margin: 0; font-size: 8.5pt; letter-spacing: .08em; color: #4b6b55; font-weight: 700; }
h1 { margin: 2px 0 6px; font-size: 17pt; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border-bottom: 2px solid #1F4F3A; padding-bottom: 4px; }
h1 .shop { font-size: 15pt; }
.lead { margin: 4px 0; font-size: 9.5pt; }
.how { margin: 4px 0 8px 1.2em; padding: 0; font-size: 9.5pt; columns: 2; column-gap: 18px; }
table { width: 100%; border-collapse: collapse; margin: 6px 0; }
th, td { border: 1px solid #b9c2bb; padding: 3px 6px; vertical-align: top; }
.info th { width: 26%; background: #eef3ef; text-align: left; font-size: 9.5pt; }
.info td { font-size: 9.5pt; }
.info td.fix { width: 34%; }
.menu thead th { background: #1F4F3A; color: #fff; font-size: 9pt; text-align: left; }
.menu tr { page-break-inside: avoid; }
.menu tr.sec th { background: #eef3ef; text-align: left; font-size: 9.5pt; }
.ck { width: 7mm; text-align: center; font-size: 12pt; }
.nm { width: auto; }
.nm .en { display: block; font-size: 7.5pt; color: #5d6b62; }
.nm .mk { display: block; font-size: 7.5pt; color: #8A4B12; }
.pr { width: 27mm; text-align: right; white-space: nowrap; }
.fix { width: 52mm; }
tr.blank td { height: 8.5mm; }
.sign th { width: 26%; background: #eef3ef; text-align: left; font-size: 9.5pt; }
.sign td { height: 8mm; }
footer { margin-top: 4px; font-size: 7.5pt; color: #5d6b62; }
`;

const page = (title, inner) => `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${inner}</body></html>`;

const ids = [...Object.entries(MENUS).filter(([, v]) => v.status === 'draft').map(([k]) => k), ...BLANK]
  .filter((id) => P.has(id) && !P.get(id).hidden)
  .sort((a, b) => P.get(a).name.localeCompare(P.get(b).name, 'ja'));
fs.mkdirSync(OUT, { recursive: true });
for (const id of ids) fs.writeFileSync(path.join(OUT, `${id}.html`), page(`メニュー確認のお願い｜${P.get(id).name}`, sheet(id)));
fs.writeFileSync(path.join(OUT, 'index.html'), page('メニュー確認のお願い（全店）', ids.map(sheet).join('\n')));
console.log(`${ids.length}店：${ids.map((id) => P.get(id).name).join('、')} → ${OUT}`);

if (PDF) {
  const { chromium } = await import('playwright');
  const b = await chromium.launch();
  const pg = await b.newPage();
  for (const f of ['index', ...ids]) {
    await pg.goto('file://' + path.resolve(OUT, `${f}.html`));
    const name = f === 'index' ? 'メニュー確認_全店.pdf' : `メニュー確認_${P.get(f).name.replace(/[\\/:*?"<>|\s]/g, '')}.pdf`;
    await pg.pdf({ path: path.join(OUT, name), format: 'A4', printBackground: true, preferCSSPageSize: true });
  }
  await b.close();
  console.log('PDF を出力しました');
}
