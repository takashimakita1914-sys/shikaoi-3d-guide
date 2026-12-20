import type { HoursSpec, TimeRange, WeeklyRule } from './types.ts';
import { isHoliday } from './holidays.ts';

export type OpenStatus =
  | 'open' | 'opening_soon' | 'closing_soon' | 'closed_now' | 'regular_holiday'
  | 'temporary_closed' | 'seasonal_closed' | 'no_hours_today' | 'unknown';

export interface HoursResult {
  status: OpenStatus;
  label: string;       // 日本語表示
  label_en: string;
  todayRanges: TimeRange[];
  uncertain: boolean;  // 不定休など、表示を断定できない
  reason?: string;
  basis: string;       // 判定根拠（透明性のため）
}

const LABELS: Record<OpenStatus, [string, string]> = {
  open: ['営業中', 'Open'],
  opening_soon: ['まもなく営業', 'Opening soon'],
  closing_soon: ['まもなく終了', 'Closing soon'],
  closed_now: ['営業時間外', 'Closed now'],
  regular_holiday: ['定休日', 'Regular holiday'],
  temporary_closed: ['臨時休業', 'Temporarily closed'],
  seasonal_closed: ['季節休業', 'Closed for the season'],
  no_hours_today: ['本日営業なし', 'Not open today'],
  unknown: ['営業時間 要確認', 'Hours unconfirmed'],
};

export const OPENING_SOON_MIN = 60;
export const CLOSING_SOON_MIN = 30;

/** Date を JST の {date, minutes, weekday} に変換（日本はDSTなし） */
export function jstParts(now: Date) {
  const t = new Date(now.getTime() + 9 * 3600_000);
  const date = t.toISOString().slice(0, 10);
  return { date, minutes: t.getUTCHours() * 60 + t.getUTCMinutes(), weekday: t.getUTCDay(), day: t.getUTCDate() };
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekdayOf = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay();

export function inSeason(date: string, season?: { from: string; to: string }): boolean {
  if (!season) return true;
  const md = date.slice(5);
  return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
}

function closedByRule(spec: HoursSpec, date: string): boolean {
  const wd = weekdayOf(date);
  const nth = Math.ceil(Number(date.slice(8)) / 7);
  const hol = isHoliday(date);
  if (spec.holidaysClosed && hol) return true;
  for (const r of spec.closed) {
    if (r.weekday === wd && (!r.nth || r.nth.includes(nth))) {
      if (r.holidayShift === 'open_next_day_closed' && hol) continue;
      return true;
    }
    // 前日が祝日で振替休業となるケース
    if (r.holidayShift === 'open_next_day_closed') {
      const prev = addDays(date, -1);
      const pn = Math.ceil(Number(prev.slice(8)) / 7);
      if (weekdayOf(prev) === r.weekday && (!r.nth || r.nth.includes(pn)) && isHoliday(prev)) return true;
    }
  }
  return false;
}

function specialFor(spec: HoursSpec, date: string) {
  return spec.special.find((s) => date >= s.from && date <= s.to) ?? null;
}

/** 指定日の営業区間（定休・季節・例外を反映）。null は営業なしの理由つき */
export function rangesForDate(spec: HoursSpec, date: string): { ranges: TimeRange[]; closedAs?: OpenStatus; reason?: string } {
  const sp = specialFor(spec, date);
  if (sp) {
    if (sp.closed) return { ranges: [], closedAs: sp.kind === 'seasonal' ? 'seasonal_closed' : 'temporary_closed', reason: sp.reason };
    if (sp.ranges) return { ranges: sp.ranges, reason: sp.reason };
  }
  if (spec.seasonalOpen && !inSeason(date, spec.seasonalOpen)) return { ranges: [], closedAs: 'seasonal_closed', reason: '営業期間外' };
  if (closedByRule(spec, date)) return { ranges: [], closedAs: 'regular_holiday' };
  if (isHoliday(date) && spec.holidaysOpenRule) return { ranges: spec.holidaysOpenRule };
  const wd = weekdayOf(date);
  const rules = spec.rules.filter((r: WeeklyRule) => r.days.includes(wd) && inSeason(date, r.season));
  return rules.length ? { ranges: rules.map(({ open, close, lastOrder }) => ({ open, close, lastOrder })) } : { ranges: [], closedAs: 'no_hours_today' };
}

export function evaluateHours(spec: HoursSpec | null | undefined, now: Date): HoursResult {
  const mk = (status: OpenStatus, todayRanges: TimeRange[], basis: string, reason?: string): HoursResult => ({
    status, label: LABELS[status][0], label_en: LABELS[status][1], todayRanges,
    uncertain: !!spec?.irregular || status === 'unknown', reason, basis,
  });
  if (!spec) return mk('unknown', [], '営業時間の登録なし');
  const { date, minutes } = jstParts(now);
  if (spec.rules.length === 0 && spec.special.length === 0 && !spec.holidaysOpenRule) {
    // 営業期間だけ分かっている店：期間外は季節休業、期間内は時間が分からないので「未確認」
    if (spec.seasonalOpen && !inSeason(date, spec.seasonalOpen)) return mk('seasonal_closed', [], '営業期間の設定', '営業期間外');
    return mk('unknown', [], '営業時間の登録なし');
  }

  // 前日からの深夜跨ぎ区間
  const y = rangesForDate(spec, addDays(date, -1));
  for (const r of y.ranges) {
    const o = toMin(r.open), c = toMin(r.close);
    if (c <= o && minutes < c) {
      return mk(c - minutes <= CLOSING_SOON_MIN ? 'closing_soon' : 'open', [r], '前日からの営業区間');
    }
  }

  const today = rangesForDate(spec, date);
  if (today.closedAs) return mk(today.closedAs, [], today.closedAs === 'regular_holiday' ? '定休日の規則' : '例外日・期間の設定', today.reason);
  const sorted = [...today.ranges].sort((a, b) => toMin(a.open) - toMin(b.open));
  for (const r of sorted) {
    const o = toMin(r.open);
    let c = toMin(r.close);
    if (c <= o) c += 24 * 60;
    if (minutes >= o && minutes < c) return mk(c - minutes <= CLOSING_SOON_MIN ? 'closing_soon' : 'open', sorted, '登録された営業時間', today.reason);
    if (minutes < o && o - minutes <= OPENING_SOON_MIN) return mk('opening_soon', sorted, '登録された営業時間', today.reason);
  }
  return mk('closed_now', sorted, '登録された営業時間', today.reason);
}

export const isOpenish = (s: OpenStatus) => s === 'open' || s === 'closing_soon';

export function formatRanges(ranges: TimeRange[]): string {
  if (!ranges.length) return '—';
  return ranges.map((r) => `${r.open}–${r.close}${r.lastOrder ? `（LO ${r.lastOrder}）` : ''}`).join(' / ');
}
