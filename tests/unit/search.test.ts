import { describe, expect, it } from 'vitest';
import { categoriesForQuery, normalize, searchPlaces, DEFAULT_FOOD_CATEGORIES } from '../../src/domain/search.ts';
import bundle from '../../data/seed/bundle.json';
import type { Place } from '../../src/domain/types.ts';

const places = bundle.places as unknown as Place[];
const now = new Date('2026-12-22T12:00:00+09:00'); // 火曜昼
const origin = { lng: 142.988863, lat: 43.098977 };

describe('表記揺れ・同義語', () => {
  it('ひらがな・カタカナ・全半角を同一視', () => {
    expect(normalize('ソフトクリーム')).toBe(normalize('そふとくりーむ'));
    expect(normalize('ｿﾌﾄｸﾘｰﾑ')).toBe(normalize('ソフトクリーム'));
    expect(normalize('ＲＡＭＥＮ')).toBe('ramen');
  });
  it('ソフト＝ソフトクリーム、蕎麦＝そば、英語も', () => {
    expect(categoriesForQuery('ソフト', DEFAULT_FOOD_CATEGORIES)).toContain('softcream');
    expect(categoriesForQuery('蕎麦', DEFAULT_FOOD_CATEGORIES)).toContain('soba');
    expect(categoriesForQuery('soba', DEFAULT_FOOD_CATEGORIES)).toContain('soba');
    expect(categoriesForQuery('ジンギスカン', DEFAULT_FOOD_CATEGORIES)).toContain('meat');
    expect(categoriesForQuery('豚丼', DEFAULT_FOOD_CATEGORIES)).toContain('don');
  });
});

describe('料理検索（実データ）', () => {
  it('ソフトクリームで実在店舗とメニューが出る', () => {
    const r = searchPlaces(places, { food: ['softcream'], now, origin });
    const ids = r.hits.map((h) => h.place.id);
    expect(ids).toContain('country-home-fukei');
    expect(ids).toContain('michinoeki-urimaku');
    const fukei = r.hits.find((h) => h.place.id === 'country-home-fukei')!;
    expect(fukei.matchedMenu[0].name).toContain('ソフトクリーム');
    expect(fukei.straightM).toBeGreaterThan(5000);
  });
  it('そばの検索は蕎麦表記でも同じ結果', () => {
    const a = searchPlaces(places, { q: 'そば', now }).hits.map((h) => h.place.id).sort();
    const b = searchPlaces(places, { q: '蕎麦', now }).hits.map((h) => h.place.id).sort();
    expect(a).toEqual(b);
    expect(a).toEqual(expect.arrayContaining(['soba-kato', 'tokachi-shikaoi-soba']));
  });
  it('店名でも検索できる', () => {
    expect(searchPlaces(places, { q: 'おおさかや', now }).hits[0].place.id).toBe('osakaya');
  });
  it('未公開データは検索結果に出ない', () => {
    const r = searchPlaces(places, { q: '村瀬', now });
    expect(r.hits.find((h) => h.place.id === 'murase-farm')).toBeUndefined();
  });
  it('予算条件：価格未確認の店は「対応」とみなさず0件→条件緩和を提案', () => {
    const r = searchPlaces(places, { food: ['soba'], filters: { budgetMax: 1000 }, now });
    expect(r.hits).toHaveLength(0);
    expect(r.excludedUnknown).toBeGreaterThan(0);
    expect(r.relaxations.find((x) => x.key === 'budget')!.count).toBeGreaterThan(0);
  });
  it('未確認の属性（駐車場）は対応扱いにしない', () => {
    const r = searchPlaces(places, { food: ['ramen'], filters: { attrs: ['parking'] }, now });
    expect(r.hits).toHaveLength(0);
  });
  it('営業中フィルタ：火曜昼に定休の店（焼肉まるよし）は除外', () => {
    const r = searchPlaces(places, { food: ['meat'], filters: { openNow: true }, now });
    expect(r.hits.find((h) => h.place.id === 'yakiniku-maruyoshi')).toBeUndefined();
    for (const h of r.hits) expect(['open', 'closing_soon']).toContain(h.hours.status);
  });
  it('並び順は営業中優先で、その基準を返す', () => {
    const r = searchPlaces(places, { food: ['meat'], now, origin });
    expect(r.sortBasis).toContain('営業中');
    const firstClosed = r.hits.findIndex((h) => !['open', 'closing_soon'].includes(h.hours.status));
    const lastOpen = r.hits.map((h) => ['open', 'closing_soon'].includes(h.hours.status)).lastIndexOf(true);
    if (firstClosed >= 0 && lastOpen >= 0) expect(lastOpen).toBeLessThan(firstClosed);
  });
});

describe('食材で選ぶ（目安）', () => {
  const NOW = new Date('2026-12-22T12:30:00+09:00');
  it('豚肉なし：丼の店でも豚肉マークのない品だけを示し、豚丼は出さない', () => {
    const r = searchPlaces(places, { food: ['don'], now: NOW });
    const r2 = searchPlaces(places, { food: ['don'], now: NOW, filters: { avoid: ['pork'] } });
    expect(r.hits.length).toBeGreaterThan(0);
    for (const h of r2.hits) for (const m of h.matchedMenu) expect(m.marks ?? []).not.toContain('pork');
    expect(r2.hits.length).toBeLessThan(r.hits.length);
  });
  it('肉なし：肉類のマークがある品は除き、メニューのない店は未確認として除外', () => {
    const r = searchPlaces(places, { kinds: ['eat'], now: NOW, filters: { avoid: ['meat'] } });
    expect(r.hits.length).toBeGreaterThan(0);
    for (const h of r.hits) {
      expect(h.place.menu.length).toBeGreaterThan(0);
      for (const m of h.matchedMenu) expect((m.marks ?? []).some((x) => ['pork', 'beef', 'chicken', 'lamb', 'venison'].includes(x))).toBe(false);
    }
  });
});
