#!/usr/bin/env node
// 鹿追町観光協会サイト（https://www.shikaoi.net/）の施設詳細ページHTMLから
// 公開されている基本情報（名称・座標・住所・電話・営業時間記述・公式URL）を抽出する。
//
// 使い方: node scripts/import-shikaoi-net.mjs <取得済みHTMLディレクトリ> [取得日YYYY-MM-DD]
//   <dir>/detail/<id>.html と <dir>/cat/<n>.html を読む（HTMLはリポジトリに保存しない）。
// 出力: data/import/shikaoi-net-extract.json （出典URL・取得日つき。公開前に人の確認が必要）
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const retrievedAt = process.argv[3] ?? new Date().toISOString().slice(0, 10);
if (!dir) {
  console.error('usage: import-shikaoi-net.mjs <html-dir> [retrieved-date]');
  process.exit(2);
}

const CATEGORY_PAGES = {
  1: 'play', 2: 'see', 3: 'stay', 4: 'eat', 5: 'shop', 6: 'roadside_station',
  7: 'camp', 8: 'onsen', 9: 'event', 10: 'transport',
};

const decode = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

function toText(html) {
  let b = html.replace(/<!--[\s\S]*?-->/g, '');
  b = b.replace(/<(script|style|header|footer|nav|noscript)[^>]*>[\s\S]*?<\/\1>/g, '');
  b = b.replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|dt|dd|th|td)>/g, '\n');
  b = decode(b.replace(/<[^>]+>/g, ''));
  return b.replace(/[ \t\u3000]+/g, ' ').split('\n').map((l) => l.trim()).filter(Boolean);
}

const categoriesById = {};
const catDir = path.join(dir, 'cat');
if (fs.existsSync(catDir)) {
  for (const [n, key] of Object.entries(CATEGORY_PAGES)) {
    const f = path.join(catDir, `${n}.html`);
    if (!fs.existsSync(f)) continue;
    const ids = new Set([...fs.readFileSync(f, 'utf8').matchAll(/\/detail\/(\d+)/g)].map((m) => m[1]));
    for (const id of ids) (categoriesById[id] ??= []).push(key);
  }
}

const out = [];
const detailDir = path.join(dir, 'detail');
for (const file of fs.readdirSync(detailDir).sort((a, b) => parseInt(a) - parseInt(b))) {
  const id = path.basename(file, '.html');
  const html = fs.readFileSync(path.join(detailDir, file), 'utf8');
  const title = decode((html.match(/<title>([\s\S]*?)<\/title>/) ?? [, ''])[1]).replace(/^.*』\s*/, '').trim();
  const lat = parseFloat((html.match(/myCenterLat\s*=\s*([\d.]+)/) ?? [])[1]);
  const lng = parseFloat((html.match(/myCenterLng\s*=\s*([\d.]+)/) ?? [])[1]);
  const lines = toText(html);
  const pick = (re) => lines.filter((l) => re.test(l));
  const address = (pick(/^住所\s*[:：]/)[0] ?? '').replace(/^住所\s*[:：]\s*/, '') || null;
  const phones = pick(/^電話\s*[:：]/).map((l) => l.replace(/^電話\s*[:：]\s*/, ''));
  const links = [...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1])
    .filter((u) => !/shikaoi\.net|google|jsdelivr|googleapis|gstatic|cdnjs|cloudflare|fontawesome|youtube\.com\/user\/shikaoimovie|town\.shikaoi\.lg\.jp\/furusato/.test(u));
  const sns = links.filter((u) => /facebook|instagram|twitter|x\.com|bit\.ly/.test(u));
  const official = links.find((u) => !/facebook|instagram|twitter|x\.com|bit\.ly/.test(u)) ?? null;
  // 営業時間・定休日・料金などの記述行（構造化は人が確認して行う）
  const infoLines = pick(/営業|開館|休館|定休|休業|時間|料金|入館|入場|期間|LO|L\.O|ラストオーダー|月曜|火曜|水曜|木曜|金曜|土曜|日曜|祝日|冬期|夏期|通年|\d{1,2}[:：]\d{2}/)
    .filter((l) => l.length < 200);
  out.push({
    source_id: `shikaoi-net:${id}`,
    source_url: `https://www.shikaoi.net/detail/${id}`,
    retrieved_at: retrievedAt,
    name: title,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    address,
    phones,
    official_url: official,
    sns,
    site_categories: categoriesById[id] ?? [],
    furusato_listed: /ふるさと納税出品/.test(html),
    // 紹介文・営業情報の本文は著作物のため保存しない（行数のみ）。確認は source_url の原ページで行う。
    info_line_count: new Set(infoLines).size,
  });
}

const dest = path.resolve('data/import/shikaoi-net-extract.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify({ source: 'https://www.shikaoi.net/', publisher: '鹿追町観光協会', retrieved_at: retrievedAt, count: out.length, items: out }, null, 1));
const noCoord = out.filter((o) => o.lat == null).map((o) => o.source_id);
console.log(`extracted ${out.length} items -> ${dest}; missing coordinates: ${noCoord.join(', ') || 'none'}`);
