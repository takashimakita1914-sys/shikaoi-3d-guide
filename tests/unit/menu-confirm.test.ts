import { describe, expect, it } from 'vitest';
import { readConfirmRows, HEADER } from '../../scripts/lib/menu-confirm.mjs';
import { parseCsv, toCsv } from '../../scripts/lib/csv.mjs';
import { serializeMenus } from '../../scripts/lib/menus-json.mjs';
import fs from 'node:fs';

const row = (o: Record<string, string>) => HEADER.map((h) => o[h] ?? '');

describe('店舗確認の記入表', () => {
  it('CSV は Excel 向け（BOM付き）で、カンマや改行を含んでも読み戻せる', () => {
    const rows = [HEADER, row({ 店舗ID: 'soba-kato', 品目ID: 'd001', '品名（現在）': 'かけ, "大"\n盛' })];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it('○/×・価格（全角や円記号つき）・税・食材マークを読み取る', () => {
    const { shops, errors } = readConfirmRows([HEADER,
      row({ 店舗ID: 's', 品目ID: 'd001', '掲載（○/×）': '○', '確認した価格（円）': '￥１，２００', '税（税込/税別）': '税込', 食材マークの修正: '豚肉・お酒' }),
      row({ 店舗ID: 's', 品目ID: 'd002', '掲載（○/×）': '×' }),
      row({ 店舗ID: 's', 区分: '麺', 品名の修正: '新しいそば', '確認した価格（円）': '900' }),
    ]);
    expect(errors).toEqual([]);
    const r = shops.get('s')!.rows;
    expect(r[0]).toMatchObject({ keep: true, price: 1200, tax: 'included', marks: ['pork', 'alcohol'] });
    expect(r[1].keep).toBe(false);
    expect(r[2]).toMatchObject({ itemId: null, rename: '新しいそば', price: 900, section: '麺' });
  });
  it('○/× の記入漏れ・読めない価格は反映しない（エラー）', () => {
    const { errors } = readConfirmRows([HEADER,
      row({ 店舗ID: 's', 品目ID: 'd001', '掲載（○/×）': '' }),
      row({ 店舗ID: 's', 品目ID: 'd002', '掲載（○/×）': '○', '確認した価格（円）': '時価' }),
    ]);
    expect(errors.length).toBe(2);
  });
  it('menus.json を元の書式のまま書き戻せる', () => {
    const raw = fs.readFileSync('data/curation/menus.json', 'utf8');
    expect(serializeMenus(JSON.parse(raw))).toBe(raw);
  });
});

describe('情報の点検', async () => {
  const { placeIssues } = await import('../../src/domain/freshness.ts');
  const bundle = JSON.parse(fs.readFileSync('data/seed/bundle.json', 'utf8'));
  it('店舗確認前のメニューがある店を「メニュー店舗確認前」として挙げる', () => {
    const p = bundle.places.find((x: { id: string }) => x.id === 'soba-kato');
    const r = placeIssues(p, new Date('2026-12-22T12:00:00+09:00'));
    expect(r.issues.map((i) => i.key)).toContain('menu_draft');
  });
  it('確認日が鮮度の目安より古ければ「確認日が古い」', () => {
    const p = { ...bundle.places[0], verified_at: '2025-01-01' };
    expect(placeIssues(p, new Date('2026-12-22T12:00:00+09:00'), 180).issues.map((i) => i.key)).toContain('stale');
  });
});
