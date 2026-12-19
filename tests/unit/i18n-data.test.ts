import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DICTS, LOCALES, isLocale, pick } from '../../src/app/i18n.ts';
import { buildShareUrl, parseShareHash } from '../../src/domain/share.ts';
import { categoriesForQuery, DEFAULT_FOOD_CATEGORIES } from '../../src/domain/search.ts';
import type { PublicBundle } from '../../src/domain/types.ts';

const pub = JSON.parse(readFileSync('public/data/bundle.json', 'utf8')) as PublicBundle;
const seed = JSON.parse(readFileSync('data/seed/bundle.json', 'utf8')) as PublicBundle;

describe('多言語辞書', () => {
  it('5言語すべてに全キーがある（空は英語にフォールバック）', () => {
    expect(LOCALES.map((l) => l.id)).toEqual(['ja', 'en', 'zh-Hant', 'zh-Hans', 'ko']);
    for (const l of LOCALES) for (const [k, v] of Object.entries(DICTS[l.id])) {
      if (k === 'translatedNote' || k === 'giftsJaOnly' || k === 'jaOnlyDetails' || k === 'yearSuffix') continue;
      expect(v, `${l.id}.${k}`).not.toBe('');
    }
    expect(DICTS.ko.goHere).toBe('여기로 가기');
    expect(DICTS['zh-Hant'].menu).toBe('菜單');
    expect(DICTS['zh-Hans'].menu).toBe('菜单');
  });
  it('訳がない構造化ラベルは英語、英語もなければ日本語', () => {
    expect(pick('ko', 'そば', 'Soba', { ko: '소바' })).toBe('소바');
    expect(pick('zh-Hant', 'そば', 'Soba', {})).toBe('Soba');
    expect(pick('zh-Hans', 'そば', undefined)).toBe('そば');
    expect(isLocale('fr')).toBe(false);
  });
  it('QR の言語指定は5言語を保持し、不正値は捨てる', () => {
    const url = buildShareUrl('https://guide.example.jp/', { to: 'osakaya', mode: 'car', lang: 'ko' });
    expect(parseShareHash(new URL(url).hash)?.lang).toBe('ko');
    expect(parseShareHash('#/go?to=osakaya&lang=xx')?.lang).toBeUndefined();
  });
  it('料理検索は追加言語のラベルでもヒットする', () => {
    const cats = pub.food_categories?.length ? pub.food_categories : DEFAULT_FOOD_CATEGORIES;
    const soba = cats.find((c) => c.id === 'soba')!;
    expect(soba.label_i18n?.ko).toBeTruthy();
    expect(categoriesForQuery(soba.label_i18n!.ko!, cats)).toContain('soba');
  });
});

describe('公開データ：写真・メニュー・返礼品', () => {
  it('公開写真はすべて許諾済みで、出典URLとクレジットがある', () => {
    const media = pub.places.flatMap((p) => p.media);
    expect(media.length).toBeGreaterThan(100);
    for (const m of media) {
      expect(['approved', 'licensed_open']).toContain(m.rights);
      expect(m.credit).toMatch(/鹿追町観光協会|国土地理院/);
      expect(m.url).toMatch(/^photos\//);
    }
  });
  it('店舗公式サイト由来のメニューは出典URLを持ち、価格があれば確認日もある', () => {
    const items = pub.places.flatMap((p) => p.menu.filter((m) => m.source_url));
    expect(items.length).toBeGreaterThan(30);
    for (const m of items) if (m.price_yen != null) expect(m.price_checked_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('返礼品は承認されるまで公開データに含めない（監修待ち・下書き）', () => {
    const approved = JSON.parse(readFileSync('data/curation/gifts.json', 'utf8')).approved === true;
    expect(seed.gifts.length).toBeGreaterThan(0);
    if (!approved) expect(pub.gifts).toHaveLength(0);
    for (const g of pub.gifts) {
      expect(g.supervision).not.toBe('pending');
      expect(g.links[0]?.url).toMatch(/^https:\/\/shikaoi-furusato\.jp\/gift\//);
      for (const l of g.links.slice(1)) expect(l.url).toMatch(/^https:\/\/www\.furusato-tax\.jp\/product\/detail\/01634\/\d+$/);
      expect(g.media[0]?.credit).toBe('写真：鹿追町ふるさと納税サイト');
      expect(g.media[0]?.source_url).toMatch(/^https:\/\/shikaoi-furusato\.jp\//);
    }
    // 個人情報・内部の原価情報を持ち込まない
    const raw = JSON.stringify(seed.gifts);
    expect(raw).not.toMatch(/原価|仕入|手数料|送料内訳/);
  });
});
