import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectLocale } from '../../src/app/i18n.ts';
import { buildMenuUrl } from '../../src/domain/share.ts';
import { menuText } from '../../src/ui/common.tsx';
import type { PublicBundle } from '../../src/domain/types.ts';

const pub = JSON.parse(readFileSync('public/data/bundle.json', 'utf8')) as PublicBundle;
const items = pub.places.flatMap((p) => p.menu);

describe('メニューの多言語訳', () => {
  it('公開メニューのすべての品目に英・繁・簡・韓の品名があり、下書きであることを持つ', () => {
    expect(items.length).toBeGreaterThan(90);
    for (const m of items) {
      expect(m.name_en, m.id).toBeTruthy();
      for (const l of ['zh-Hant', 'zh-Hans', 'ko'] as const) expect(m.i18n?.[l]?.name, `${m.id} ${l}`).toBeTruthy();
      expect(m.tr_status).toBe('draft');
      if (m.section) expect(m.i18n?.ko?.section, `${m.id} section`).toBeTruthy();
    }
  });

  it('表示言語の品名を返し、日本語では原文のまま', () => {
    const m = items.find((x) => x.id === 'osakaya--nikomi-jingis')!;
    expect(menuText(m, 'ja')).toMatchObject({ name: '煮込みジンギスカン', tr: false });
    expect(menuText(m, 'ko').name).toContain('징기스칸');
    expect(menuText(m, 'en').tr).toBe(true);
    // 訳がない品目は日本語にフォールバック
    expect(menuText({ name: 'テスト' }, 'ko')).toMatchObject({ name: 'テスト', tr: false });
  });

  it('端末の言語設定から表示言語を選ぶ（対応外は英語）', () => {
    expect(detectLocale(['ko-KR'])).toBe('ko');
    expect(detectLocale(['zh-TW'])).toBe('zh-Hant');
    expect(detectLocale(['zh-HK'])).toBe('zh-Hant');
    expect(detectLocale(['zh-CN'])).toBe('zh-Hans');
    expect(detectLocale(['ja-JP', 'en'])).toBe('ja');
    expect(detectLocale(['fr-FR', 'de'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });

  it('メニューURLは施設IDと言語のみを持ち、不正なIDは作らない', () => {
    const u = buildMenuUrl('https://example.jp/guide', 'osakaya', 'ko');
    expect(u).toBe('https://example.jp/guide/#/m/osakaya?lang=ko&src=qr');
    expect(() => buildMenuUrl('https://example.jp/', '<script>')).toThrow();
  });
});

describe('店舗確認前のメニュー（下書き）', () => {
  it('下書きの品目は価格・価格確認日・出典URLを公開しない', () => {
    for (const m of items.filter((x) => x.draft)) {
      expect(m.price_yen, m.id).toBeNull();
      expect(m.price_checked_at ?? null, m.id).toBeNull();
      expect(m.source_url ?? null, m.id).toBeNull();
    }
  });
  it('menus.json の status は draft か未設定のどちらか', () => {
    const src = JSON.parse(readFileSync('data/curation/menus.json', 'utf8')) as { places: Record<string, { status?: string }> };
    for (const [id, mm] of Object.entries(src.places)) expect([undefined, 'draft'], id).toContain(mm.status);
  });
});

describe('主な食材・注意のマーク（目安）', () => {
  const find = (place: string, name: string) => pub.places.find((p) => p.id === place)!.menu.find((m) => m.name === name)!;
  it('品名から分かるものに付く', () => {
    expect(find('hayakawa', '豚丼').marks).toContain('pork');
    expect(find('hayakawa', '鹿肉ジンギスカン').marks).toEqual(['venison']);
    expect(find('osakaya', 'ジンギスカン').marks).toContain('lamb');
    expect(find('soba-kato', 'かしわ').marks).toEqual(expect.arrayContaining(['chicken', 'soba']));
    expect(find('osakaya', '生ビール（中）').marks).toContain('alcohol');
  });
  it('紛らわしい品名には付けない', () => {
    expect(find('country-home-fukei', '牛乳').marks ?? []).not.toContain('beef');
    expect(find('osakaya', 'ノンアルコールビール').marks ?? []).not.toContain('alcohol');
    expect(find('cafe-mubanchi', '辛口ジンジャーエール').marks ?? []).not.toContain('spicy');
  });
});
