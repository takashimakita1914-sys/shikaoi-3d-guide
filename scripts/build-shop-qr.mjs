// 店舗に貼る「多言語メニュー」QR（印刷用）を作る。A4 1枚に同じカードを4枚（切り分けて使う）。
// QR はスマホ用メニュー（#/m/<施設ID>）を開く。言語はスマホの設定から自動で選ばれる。個人情報・鍵は含めない。
// 使い方：PAGES_URL=https://…/shikaoi-3d-guide/ node scripts/build-shop-qr.mjs [出力フォルダ] [--pdf] [--only=id,id]
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';

const OUT = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? 'dist-check/qr';
const PDF = process.argv.includes('--pdf');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const BASE = (process.env.PAGES_URL ?? '').replace(/\/+$/, '') + '/';
if (!/^https:\/\//.test(BASE)) throw new Error('PAGES_URL（公開URL、https）を指定してください');
const bundle = JSON.parse(fs.readFileSync('public/data/bundle.json', 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const places = bundle.places
  .filter((p) => p.publication_status === 'published' && !p.hidden && p.kinds.includes('eat') && p.menu.length > 0)
  .filter((p) => !ONLY || ONLY.includes(p.id))
  .sort((a, b) => a.name.localeCompare(b.name, 'ja'));

async function card(p) {
  const url = `${BASE}#/m/${p.id}?src=sticker`;
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#14261c', light: '#ffffff' } });
  return `<div class="card">
    <p class="langs">Menu in your language<br><span>多語言菜單｜多语言菜单｜다국어 메뉴</span></p>
    <div class="qr">${svg}</div>
    <p class="how">Scan with your phone camera<br><span>用手機相機掃描｜用手机相机扫描｜휴대폰 카메라로 스캔</span></p>
    <p class="shop">${esc(p.name)}</p>
    <p class="ja">スマホで多言語のメニューが見られます</p>
    <p class="brand">SHIKAOI 3D GUIDE</p>
  </div>`;
}

const CSS = `
@page { size: A4; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic", "IPAGothic", "WenQuanYi Zen Hei", sans-serif; color: #14261c; }
.page { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 0; width: 194mm; height: 281mm; page-break-after: always; }
.page:last-child { page-break-after: auto; }
.card { border: 0.3mm dashed #9aa79e; padding: 7mm 6mm 5mm; display: flex; flex-direction: column; align-items: center; text-align: center; }
.langs { margin: 0; font-size: 15pt; font-weight: 800; line-height: 1.25; }
.langs span, .how span { display: block; font-size: 9pt; font-weight: 600; color: #3d5546; margin-top: 1mm; }
.qr { width: 58mm; height: 58mm; margin: 4mm 0 3mm; }
.qr svg { width: 100%; height: 100%; }
.how { margin: 0; font-size: 10pt; font-weight: 700; }
.shop { margin: 4mm 0 0; font-size: 14pt; font-weight: 800; }
.ja { margin: 1mm 0 0; font-size: 9pt; color: #3d5546; }
.brand { margin: auto 0 0; font-size: 7pt; letter-spacing: .12em; color: #6b7a70; font-weight: 700; }
`;
const html = (title, pages) => `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${pages}</body></html>`;

fs.mkdirSync(OUT, { recursive: true });
const pages = [];
for (const p of places) {
  const c = await card(p);
  const page = `<section class="page">${c}${c}${c}${c}</section>`;
  pages.push(page);
  fs.writeFileSync(path.join(OUT, `${p.id}.html`), html(`多言語メニューQR｜${p.name}`, page));
}
fs.writeFileSync(path.join(OUT, 'index.html'), html('多言語メニューQR（全店）', pages.join('\n')));
console.log(`${places.length}店 → ${OUT}`);

if (PDF) {
  const { chromium } = await import('playwright');
  const b = await chromium.launch();
  const pg = await b.newPage();
  for (const f of ['index', ...places.map((p) => p.id)]) {
    await pg.goto('file://' + path.resolve(OUT, `${f}.html`));
    const name = f === 'index' ? 'メニューQR_全店.pdf' : `メニューQR_${places.find((p) => p.id === f).name.replace(/[\\/:*?"<>|\s]/g, '')}.pdf`;
    await pg.pdf({ path: path.join(OUT, name), format: 'A4', printBackground: true, preferCSSPageSize: true });
  }
  await b.close();
  console.log('PDF を出力しました');
}
