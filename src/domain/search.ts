import type { FoodCategory, MenuItem, MenuMark, Place, Tri } from './types.ts';
import { evaluateHours, isOpenish, type HoursResult } from './hours.ts';
import { haversineM } from './geo.ts';

/** 表記揺れ吸収: NFKC（全半角）→小文字→カタカナをひらがな→空白・記号除去 */
export function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・･、。,.!！?？「」『』（）()［］\[\]\-–—~〜]/g, '');
}

/** 料理カテゴリーの初期値（管理画面で追加・編集可）。synonyms は日本語・英語の検索辞書。 */
export const DEFAULT_FOOD_CATEGORIES: FoodCategory[] = [
  { id: 'meat', label: 'お肉・焼肉', label_en: 'Meat & BBQ', icon: '🥩', group: 'meal', synonyms: ['肉', 'にく', '焼肉', 'やきにく', 'ジンギスカン', 'じんぎす', '牛', '豚', 'ホルモン', 'サガリ', 'カルビ', 'meat', 'bbq', 'yakiniku', 'jingisukan', 'lamb', 'beef', 'pork'] },
  { id: 'steak', label: 'ステーキ', label_en: 'Steak', icon: '🍖', group: 'meal', synonyms: ['ステーキ', 'すてーき', 'steak', '十勝牛'] },
  { id: 'hamburg', label: 'ハンバーグ', label_en: 'Hamburg steak', icon: '🍔', group: 'meal', synonyms: ['ハンバーグ', 'はんばーぐ', 'ハンバーガー', 'バーガー', 'hamburg', 'burger', 'hamburger'] },
  { id: 'ramen', label: 'ラーメン', label_en: 'Ramen', icon: '🍜', group: 'meal', synonyms: ['ラーメン', 'らーめん', '拉麺', 'らぁめん', '中華そば', 'ramen', 'noodle'] },
  { id: 'soba', label: 'そば', label_en: 'Soba', icon: '🥢', group: 'meal', synonyms: ['そば', '蕎麦', 'ソバ', '十割', '二八', '手打ち', 'soba', 'buckwheat'] },
  { id: 'udon', label: 'うどん', label_en: 'Udon', icon: '🍲', group: 'meal', synonyms: ['うどん', '饂飩', 'udon'] },
  { id: 'curry', label: 'カレー', label_en: 'Curry', icon: '🍛', group: 'meal', synonyms: ['カレー', 'かれー', '焼きカレー', 'curry'] },
  { id: 'teishoku', label: '定食', label_en: 'Set meals', icon: '🍱', group: 'meal', synonyms: ['定食', 'ていしょく', 'ランチ', 'とんかつ', 'トンカツ', '生姜焼き', 'set meal', 'teishoku', 'lunch'] },
  { id: 'don', label: '丼', label_en: 'Rice bowls', icon: '🍚', group: 'meal', synonyms: ['丼', 'どんぶり', '豚丼', 'ぶたどん', 'カツ丼', 'かき揚げ丼', 'donburi', 'rice bowl', 'butadon'] },
  { id: 'western', label: '洋食', label_en: 'Western', icon: '🍝', group: 'meal', synonyms: ['洋食', 'パスタ', 'スパゲッティ', 'ピザ', 'ピッツァ', 'イタリアン', 'western', 'pasta', 'pizza', 'italian'] },
  { id: 'washoku', label: '和食', label_en: 'Japanese', icon: '🍣', group: 'meal', synonyms: ['和食', 'わしょく', '天ぷら', 'てんぷら', '天麩羅', 'japanese', 'tempura'] },
  { id: 'sushi', label: '寿司', label_en: 'Sushi', icon: '🍣', group: 'meal', synonyms: ['寿司', 'すし', '鮨', 'スシ', '握り', 'ちらし', 'sushi'] },
  { id: 'yakitori', label: '焼き鳥', label_en: 'Yakitori', icon: '🍢', group: 'meal', synonyms: ['焼き鳥', '焼鳥', 'やきとり', '唐揚げ', 'からあげ', 'ザンギ', 'yakitori', 'chicken', 'karaage'] },
  { id: 'fish', label: '魚料理', label_en: 'Fish', icon: '🐟', group: 'meal', synonyms: ['魚', 'さかな', 'やまべ', 'ヤマメ', 'トラウト', 'オショロコマ', '岩魚', 'イワナ', 'サーモン', 'fish', 'trout'] },
  { id: 'gibier', label: 'ジビエ', label_en: 'Game meat', icon: '🦌', group: 'meal', synonyms: ['ジビエ', '鹿肉', 'しかにく', 'エゾシカ', '鹿ジン', 'gibier', 'venison', 'deer'] },
  { id: 'izakaya', label: '居酒屋・バー', label_en: 'Izakaya & bars', icon: '🍶', group: 'style', synonyms: ['居酒屋', 'いざかや', '飲み', 'お酒', 'バー', 'スナック', 'izakaya', 'bar', 'drink'] },
  { id: 'softcream', label: 'ソフトクリーム', label_en: 'Soft serve', icon: '🍦', group: 'sweets', synonyms: ['ソフトクリーム', 'ソフト', 'そふと', 'ソフトクリ', 'アイス', 'soft serve', 'softcream', 'ice cream'] },
  { id: 'gelato', label: 'ジェラート', label_en: 'Gelato', icon: '🍨', group: 'sweets', synonyms: ['ジェラート', 'gelato'] },
  { id: 'bread', label: 'パン', label_en: 'Bakery', icon: '🥐', group: 'sweets', synonyms: ['パン', 'ぱん', 'ベーカリー', '食パン', 'bread', 'bakery'] },
  { id: 'cake', label: 'ケーキ・スイーツ', label_en: 'Cakes & sweets', icon: '🍰', group: 'sweets', synonyms: ['ケーキ', 'スイーツ', '洋菓子', 'パフェ', 'プリン', 'フレンチトースト', 'チーズケーキ', 'cake', 'sweets', 'dessert', 'parfait', 'pudding'] },
  { id: 'cafe', label: 'カフェ', label_en: 'Cafe', icon: '☕', group: 'drink', synonyms: ['カフェ', '喫茶', 'きっさ', 'cafe', 'café', 'coffee shop'] },
  { id: 'coffee', label: 'コーヒー', label_en: 'Coffee', icon: '☕', group: 'drink', synonyms: ['コーヒー', '珈琲', 'こーひー', 'coffee'] },
  { id: 'dairy', label: '乳製品', label_en: 'Dairy', icon: '🧀', group: 'sweets', synonyms: ['乳製品', 'チーズ', 'ちーず', '牛乳', 'ミルク', 'ヨーグルト', 'のむヨーグルト', 'モッツァレラ', 'dairy', 'cheese', 'milk', 'yogurt'] },
  { id: 'takeout', label: 'テイクアウト', label_en: 'Takeout', icon: '🥡', group: 'style', synonyms: ['テイクアウト', 'テークアウト', '持ち帰り', 'おみやげ', '弁当', 'takeout', 'take out', 'to go'] },
];

export interface SearchFilters {
  openNow?: boolean;
  meal?: 'breakfast' | 'lunch' | 'dinner' | 'cafe' | null;
  budgetMax?: number | null;
  maxKm?: number | null;
  attrs?: string[]; // parking, takeout, kids, solo, wheelchair, card, foreign_menu, vegetarian, local_ingredients
  /** 避けたい食材（品名からの目安のマークで判定）。meat は肉類すべて */
  avoid?: AvoidKey[];
}

export type AvoidKey = 'pork' | 'alcohol' | 'meat' | 'beef' | 'seafood';
export const AVOID_KEYS: AvoidKey[] = ['pork', 'alcohol', 'meat', 'beef', 'seafood'];
const AVOID_MARKS: Record<AvoidKey, MenuMark[]> = {
  pork: ['pork'], alcohol: ['alcohol'], beef: ['beef'], seafood: ['seafood'],
  meat: ['pork', 'beef', 'chicken', 'lamb', 'venison'],
};
/** 避けたい食材のマークを含まない品目か（マークは目安なので、表示側で必ず注意を添える） */
export const avoidOk = (m: { marks?: MenuMark[] }, avoid: AvoidKey[]) => {
  const bad = new Set(avoid.flatMap((a) => AVOID_MARKS[a]));
  return !(m.marks ?? []).some((x) => bad.has(x));
};

export interface SearchInput {
  q?: string;
  food?: string[];
  kinds?: string[];
  filters?: SearchFilters;
  origin?: { lng: number; lat: number } | null;
  now: Date;
  sort?: 'recommended' | 'distance';
}

export interface SearchHit {
  place: Place;
  score: number;
  matchedMenu: (Pick<MenuItem, 'name' | 'name_en' | 'i18n' | 'marks'> & { price_yen: number | null; food: string[] })[];
  matchedFood: string[];
  hours: HoursResult;
  straightM: number | null;
  unknownAttrs: string[];
}

export interface SearchResult {
  hits: SearchHit[];
  matchedCategories: string[];
  excludedUnknown: number; // 未確認のため除外した件数
  relaxations: { key: string; label: string; count: number }[];
  sortBasis: string;
}

/** クエリから料理カテゴリーを推定する（同義語辞書） */
export function categoriesForQuery(q: string, cats: FoodCategory[]): string[] {
  const nq = normalize(q);
  if (!nq) return [];
  const out = new Set<string>();
  for (const c of cats) {
    for (const s of [c.label, c.label_en, ...Object.values(c.label_i18n ?? {}), ...c.synonyms]) {
      const ns = normalize(s);
      if (!ns) continue;
      if (nq === ns || (ns.length >= 2 && nq.includes(ns)) || (nq.length >= 2 && ns.startsWith(nq))) out.add(c.id);
    }
  }
  return [...out];
}

const MEAL_WINDOWS: Record<string, [number, number]> = { breakfast: [6 * 60, 10 * 60], lunch: [11 * 60, 14 * 60], dinner: [17 * 60, 21 * 60], cafe: [14 * 60, 17 * 60] };

function attrValue(p: Place, key: string): Tri {
  if (key === 'local_ingredients') return p.tags.includes('local_ingredients') ? true : null;
  if (key === 'takeout' && p.food.includes('takeout')) return true;
  const v = p.attributes[key];
  return v === undefined ? null : v;
}

function servesMeal(p: Place, meal: string): Tri {
  const m = p.menu.filter((i) => i.meal?.includes(meal as never));
  if (m.length) return true;
  const rules = p.hours?.rules ?? [];
  if (!rules.length) return null;
  const [a, b] = MEAL_WINDOWS[meal];
  return rules.some((r) => {
    const o = parseInt(r.open) * 60 + Number(r.open.split(':')[1]);
    let c = parseInt(r.close) * 60 + Number(r.close.split(':')[1]);
    if (c <= o) c += 1440;
    return o < b && c > a;
  });
}

function textScore(p: Place, nq: string, cats: Set<string>, terms: string[]): { score: number; menu: SearchHit['matchedMenu']; food: string[] } {
  let score = 0;
  const menu: SearchHit['matchedMenu'] = [];
  const food = p.food.filter((f) => cats.has(f));
  score += food.length * 10;
  for (const m of p.menu) {
    const hitCat = m.food.some((f) => cats.has(f));
    const hitText = nq.length > 0 && normalize(m.name).includes(nq);
    if (hitCat || hitText) {
      menu.push({ name: m.name, name_en: m.name_en, i18n: m.i18n, price_yen: m.price_yen, food: m.food, marks: m.marks });
      score += hitText ? 12 : 6;
    }
  }
  if (nq) {
    if (normalize(p.name).includes(nq) || (p.kana && normalize(p.kana).includes(nq))) score += 30;
    const ns = normalize(p.summary);
    if (terms.some((t) => ns.includes(t))) score += 4;
    if (p.tags.some((t) => normalize(t).includes(nq))) score += 3;
  }
  return { score, menu, food };
}

export function searchPlaces(places: Place[], input: SearchInput, cats: FoodCategory[] = DEFAULT_FOOD_CATEGORIES): SearchResult {
  const q = input.q?.trim() ?? '';
  const nq = normalize(q);
  const qCats = categoriesForQuery(q, cats);
  const selected = new Set([...(input.food ?? []), ...qCats]);
  const f = input.filters ?? {};
  // 同義語展開（例: 蕎麦 → そば）：クエリが料理カテゴリーに一致した場合はその同義語も本文検索に使う
  const terms = [...new Set([nq, ...cats.filter((c) => qCats.includes(c.id)).flatMap((c) => [c.label, ...c.synonyms].map(normalize))])].filter((t) => t.length >= 2 || (t === nq && t.length > 0));
  const pool = places.filter((p) => p.publication_status === 'published' && (!input.kinds?.length || p.kinds.some((k) => input.kinds!.includes(k))));

  type Cand = SearchHit & { fails: string[] };
  const cands: Cand[] = [];
  for (const p of pool) {
    const t = textScore(p, nq, selected, terms);
    const needsMatch = selected.size > 0 || nq.length > 0;
    if (needsMatch && t.score === 0) continue;
    const hours = evaluateHours(p.hours, input.now);
    const straightM = input.origin ? haversineM(input.origin, p) : null;
    const fails: string[] = [];
    const unknownAttrs: string[] = [];
    if (f.openNow && !isOpenish(hours.status)) fails.push('openNow');
    if (f.meal) {
      const v = servesMeal(p, f.meal);
      if (v !== true) { fails.push('meal'); if (v === null) unknownAttrs.push('meal'); }
    }
    if (f.budgetMax != null) {
      const prices = (t.menu.length ? t.menu : p.menu).map((m) => m.price_yen).filter((x): x is number => x != null);
      if (!prices.length) { fails.push('budget'); unknownAttrs.push('budget'); }
      else if (Math.min(...prices) > f.budgetMax) fails.push('budget');
    }
    if (f.maxKm != null && straightM != null && straightM > f.maxKm * 1000) fails.push('distance');
    for (const a of f.attrs ?? []) {
      const v = attrValue(p, a);
      if (v !== true) { fails.push('attr:' + a); if (v === null) unknownAttrs.push(a); }
    }
    let matchedMenu = t.menu;
    if (f.avoid?.length) {
      // 料理を選んでいればその料理の中で、選んでいなければメニュー全体から、避けたい食材のない品を探す
      const pool = t.menu.length ? t.menu : p.menu.map((m) => ({ name: m.name, name_en: m.name_en, i18n: m.i18n, price_yen: m.price_yen, food: m.food, marks: m.marks }));
      const ok = pool.filter((m) => avoidOk(m, f.avoid!));
      if (!p.menu.length) { fails.push('avoid'); unknownAttrs.push('avoid'); }
      else if (!ok.length) fails.push('avoid');
      else matchedMenu = ok.slice(0, t.menu.length ? ok.length : 4);
    }
    cands.push({ place: p, score: t.score, matchedMenu, matchedFood: t.food, hours, straightM, unknownAttrs, fails });
  }

  const hits = cands.filter((c) => c.fails.length === 0);
  const excludedUnknown = cands.filter((c) => c.fails.length > 0 && c.unknownAttrs.length > 0).length;
  const openRank = (h: HoursResult) => (isOpenish(h.status) ? 0 : h.status === 'opening_soon' ? 1 : h.status === 'unknown' || h.status === 'closed_now' ? 2 : 3);
  const sortBasis = input.sort === 'distance' ? '直線距離が近い順' : '営業中を優先 → 料理・メニューの一致度 → 直線距離';
  hits.sort((a, b) =>
    input.sort === 'distance'
      ? (a.straightM ?? 1e12) - (b.straightM ?? 1e12)
      : openRank(a.hours) - openRank(b.hours) || b.score - a.score || (a.straightM ?? 0) - (b.straightM ?? 0),
  );

  // 0件時の条件緩和提案：各条件を外した場合の件数
  const relaxations: SearchResult['relaxations'] = [];
  if (hits.length === 0 && cands.length > 0) {
    const keys = new Set(cands.flatMap((c) => c.fails));
    const LABEL: Record<string, string> = { openNow: '「営業中」を外す', meal: '食事の時間帯を外す', budget: '予算を外す', distance: '距離を外す', avoid: '食材の条件を外す' };
    for (const k of keys) {
      const count = cands.filter((c) => c.fails.every((x) => x === k)).length;
      relaxations.push({ key: k, label: LABEL[k] ?? `「${k.replace('attr:', '')}」を外す`, count });
    }
    relaxations.push({ key: 'all', label: 'すべての絞り込みを外す', count: cands.length });
    relaxations.sort((a, b) => b.count - a.count);
  }
  return { hits: hits.map(({ fails: _f, ...h }) => h), matchedCategories: [...selected], excludedUnknown, relaxations, sortBasis };
}
