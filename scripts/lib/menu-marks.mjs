// メニュー品目の「主な食材・注意」（目安）を品名と料理カテゴリーから付ける。
// 品名から確かに分かるものだけ（含む側だけを示し、「含まない」は示さない）。アレルギー表示ではない。
// 店舗の確認用紙（build-shop-check）で確認してもらい、違いは menus.json の marks（上書き）で直す。
const R = {
  pork: /豚|ぶた|ポーク|とんかつ|ロースカツ|ヒレカツ|カツ丼|かつ丼|カツカレー|カツスパ|かつスパ|チャーシュー|生姜焼き|しょうが焼き|とんこつ/,
  beef: /牛(?!乳)|ビーフ/,
  chicken: /鶏|鳥|チキン|かしわ|親子|から揚げ|唐揚げ|からあげ|つくね|砂ぎも|ひぞう|ひな皮|ささみ|ザンギ/,
  lamb: /ラム肉|ジンギスカン|ジンギス/,
  venison: /鹿肉|鹿ジン/,
  seafood: /えび|エビ|海老|シーフード|たらこ|すじこ|しゃけ|鮭|サーモン|やまべ|山女|オショロコマ|おしょろこま|岩魚|ペスカトーレ|刺身|かつを|寿司|握り|ちらし|魚/,
  alcohol: /ビール|酒|焼酎|ワイン|ハイボール|サワー|ハートランド/,
  spicy: /激辛|ピリ辛|辛味噌|辛つくね|ペペロンチーノ/,
};
export function marksOf(it, placeId) {
  const n = it.name;
  const out = [];
  for (const [k, re] of Object.entries(R)) if (re.test(n)) out.push(k);
  // 「豚肉ジンギスカン」「鹿肉ジンギスカン」は羊ではない
  if (/豚肉ジンギスカン|鹿肉ジンギスカン|鹿ジン/.test(n)) out.splice(out.indexOf('lamb'), out.includes('lamb') ? 1 : 0);
  if (/ノンアルコール/.test(n)) out.splice(out.indexOf('alcohol'), out.includes('alcohol') ? 1 : 0);
  // 鳥せいの焼き物（品名に鶏と書かない串など）は鶏肉
  if (placeId === 'torisei-shikaoi' && /焼き物/.test(it.section ?? '') && !out.includes('chicken')) out.push('chicken');
  if ((it.food ?? []).includes('soba') || /そば|蕎麦/.test(n)) out.push('soba');
  return [...new Set(out)];
}
