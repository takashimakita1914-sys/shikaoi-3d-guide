import type { Place } from './types.ts';

export type IssueKey = 'stale' | 'no_hours' | 'menu_draft' | 'no_menu' | 'no_price' | 'no_photo' | 'no_tr' | 'position';
export const ISSUE_LABEL: Record<IssueKey, string> = {
  stale: '確認日が古い',
  no_hours: '営業時間なし',
  menu_draft: 'メニュー店舗確認前',
  no_menu: 'メニューなし',
  no_price: '価格未確認',
  no_photo: '写真なし',
  no_tr: '訳なし',
  position: '位置が推定',
};
export interface PlaceIssues { place: Place; issues: { key: IssueKey; detail: string }[]; ageDays: number | null }

/** 情報の古さ・未確認の項目を施設ごとに洗い出す（職員の点検用） */
export function placeIssues(p: Place, now: Date, freshnessDays = 180): PlaceIssues {
  const issues: PlaceIssues['issues'] = [];
  const t = Date.parse(p.verified_at);
  const ageDays = Number.isFinite(t) ? Math.floor((now.getTime() - t) / 86400_000) : null;
  if (ageDays == null || ageDays > freshnessDays) issues.push({ key: 'stale', detail: ageDays == null ? '確認日なし' : `${p.verified_at.slice(0, 10)}（${ageDays}日前）` });
  const eat = p.kinds.includes('eat');
  const hasHours = !!p.hours && (p.hours.rules.length > 0 || !!p.hours.seasonalOpen);
  if (!hasHours && (eat || p.kinds.some((k) => ['shop', 'see', 'play', 'onsen'].includes(k)))) issues.push({ key: 'no_hours', detail: p.hours?.text ?? '' });
  if (eat) {
    if (!p.menu.length) issues.push({ key: 'no_menu', detail: '' });
    const drafts = p.menu.filter((m) => m.draft).length;
    if (drafts) issues.push({ key: 'menu_draft', detail: `${drafts}品` });
    const noPrice = p.menu.filter((m) => !m.draft && m.price_yen == null).length;
    if (noPrice) issues.push({ key: 'no_price', detail: `${noPrice}品` });
    const noTr = p.menu.filter((m) => !m.name_en && !m.i18n?.ko?.name).length;
    if (noTr) issues.push({ key: 'no_tr', detail: `${noTr}品` });
  }
  if (!p.media.length) issues.push({ key: 'no_photo', detail: '' });
  if (p.location_accuracy === 'estimated') issues.push({ key: 'position', detail: '' });
  return { place: p, issues, ageDays };
}
