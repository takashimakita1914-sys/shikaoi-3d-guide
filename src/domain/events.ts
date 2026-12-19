import type { EventEdition, EventInfo, EventStatus } from './types.ts';
import { jstParts } from './hours.ts';

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  scheduled: '開催予定', tbd: '日程未定', upcoming: '近日開催', ongoing: '開催中', ended: '終了',
  postponed: '延期', cancelled: '中止', changed: '内容変更あり',
};

export const UPCOMING_DAYS = 30;

/** 運営者による中止・延期・変更を最優先し、次に日付で判定する */
export function editionStatus(ed: EventEdition, now: Date): EventStatus {
  if (ed.status_override === 'cancelled') return 'cancelled';
  if (ed.status_override === 'postponed') return 'postponed';
  if (!ed.start_date) return 'tbd';
  const { date } = jstParts(now);
  const end = ed.end_date ?? ed.start_date;
  if (date > end) return 'ended';
  if (date >= ed.start_date) return ed.status_override === 'changed' ? 'changed' : 'ongoing';
  const days = (Date.parse(ed.start_date) - Date.parse(date)) / 86400000;
  if (ed.status_override === 'changed') return 'changed';
  return days <= UPCOMING_DAYS ? 'upcoming' : 'scheduled';
}

/** 表示対象の開催回：開催中 > 今後 > 直近の終了回 */
export function currentEdition(ev: EventInfo, now: Date): { edition: EventEdition | null; status: EventStatus | null } {
  const eds = ev.editions.filter((e) => e.publication_status === 'published');
  if (!eds.length) return { edition: null, status: null };
  const withStatus = eds.map((e) => ({ e, s: editionStatus(e, now) }));
  const pick =
    withStatus.find((x) => x.s === 'ongoing' || x.s === 'changed') ??
    withStatus.filter((x) => x.s !== 'ended').sort((a, b) => a.e.year - b.e.year)[0] ??
    withStatus.sort((a, b) => b.e.year - a.e.year)[0];
  return { edition: pick.e, status: pick.s };
}

/** 入場・来訪を促してよいか（福原山荘の公開期間外・コタンの中止時などは false） */
export function mayInviteVisit(ev: EventInfo, now: Date): boolean {
  const { status } = currentEdition(ev, now);
  return status === 'ongoing' || status === 'changed';
}

export function seasonOf(now: Date): 'spring' | 'summer' | 'autumn' | 'winter' {
  const m = Number(jstParts(now).date.slice(5, 7));
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
