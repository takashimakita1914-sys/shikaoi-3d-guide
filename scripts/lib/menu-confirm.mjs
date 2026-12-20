// 店舗確認の記入表の列と、記入内容の読み取り
export const MARK_JA = { pork: '豚肉', beef: '牛肉', chicken: '鶏肉', lamb: '羊肉', venison: '鹿肉', seafood: '魚介', alcohol: 'お酒', spicy: '辛い', soba: 'そば粉' };
export const HEADER = ['店舗ID', '店舗名', '品目ID', '区分', '品名（現在）', '写真の価格（参考・非公開）', '掲載（○/×）', '確認した価格（円）', '税（税込/税別）', '品名の修正', '食材マーク（現在・目安）', '食材マークの修正', 'メモ'];
export const EXTRA_ROWS = 3; // 追加の品を書くための空き行（店ごと）
const COL = Object.fromEntries(HEADER.map((h, i) => [h, i]));

const yes = (v) => /^(○|〇|◯|o|O|yes|y|はい|掲載)$/.test(v.trim());
const no = (v) => /^(×|✕|x|X|no|n|いいえ|削除|なし)$/.test(v.trim());

/** 記入表の行を店舗ごとに読み取る。問題は errors に入れる（1件でもあれば反映しない） */
export function readConfirmRows(rows) {
  const errors = [];
  const [head, ...body] = rows;
  const miss = HEADER.filter((h, i) => head?.[i]?.trim() !== h);
  if (miss.length) return { shops: new Map(), errors: [`見出しが記入表と違います：${miss.join('、')}`] };
  const shops = new Map();
  body.forEach((r, i) => {
    const line = i + 2;
    const g = (h) => (r[COL[h]] ?? '').trim();
    const shop = g('店舗ID');
    if (!shop) return;
    const entry = shops.get(shop) ?? { rows: [] };
    shops.set(shop, entry);
    const itemId = g('品目ID');
    const keep = g('掲載（○/×）');
    const priceRaw = g('確認した価格（円）').replace(/[¥￥,，円\s]/g, '').replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
    const price = priceRaw === '' ? null : Number(priceRaw);
    if (priceRaw !== '' && !(Number.isInteger(price) && price >= 0 && price < 1e6)) errors.push(`${line}行目：価格が数字ではありません（${g('確認した価格（円）')}）`);
    const taxRaw = g('税（税込/税別）');
    const tax = taxRaw === '' ? null : /込/.test(taxRaw) ? 'included' : /別|抜/.test(taxRaw) ? 'excluded' : undefined;
    if (tax === undefined) errors.push(`${line}行目：税は「税込」か「税別」で記入してください（${taxRaw}）`);
    const marksRaw = g('食材マークの修正');
    let marks;
    if (marksRaw) {
      if (/^なし$/.test(marksRaw)) marks = [];
      else {
        const rev = Object.fromEntries(Object.entries(MARK_JA).map(([k, v]) => [v, k]));
        const parts = marksRaw.split(/[・,、\s]+/).filter(Boolean);
        const bad = parts.filter((x) => !rev[x]);
        if (bad.length) errors.push(`${line}行目：食材マークが読めません（${bad.join('、')}）`);
        marks = parts.map((x) => rev[x]).filter(Boolean);
      }
    }
    const rename = g('品名の修正');
    if (itemId) {
      if (!yes(keep) && !no(keep)) errors.push(`${line}行目：掲載に ○ か × を記入してください（${g('品名（現在）')}）`);
      entry.rows.push({ line, itemId, keep: yes(keep), price, tax, rename, marks, memo: g('メモ') });
    } else if (rename || g('品名（現在）') || priceRaw) {
      const name = rename || g('品名（現在）');
      if (!name) errors.push(`${line}行目：追加の品に品名がありません`);
      entry.rows.push({ line, itemId: null, keep: true, price, tax, rename: name, section: g('区分'), marks, memo: g('メモ') });
    }
  });
  return { shops, errors };
}
