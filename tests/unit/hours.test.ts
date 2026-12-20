import { describe, expect, it } from 'vitest';
import { evaluateHours, rangesForDate } from '../../src/domain/hours.ts';
import { holidaysOf, isHoliday } from '../../src/domain/holidays.ts';
import type { HoursSpec } from '../../src/domain/types.ts';

const jst = (s: string) => new Date(s + '+09:00');
const base = (p: Partial<HoursSpec>): HoursSpec => ({ text: '', rules: [], closed: [], special: [], ...p });
const ALL = [0, 1, 2, 3, 4, 5, 6];

describe('祝日', () => {
  it('2027年の主要祝日と振替休日', () => {
    const h = holidaysOf(2027);
    expect(h.get('2027-01-11')).toBe('成人の日');
    expect(h.get('2027-03-21')).toBe('春分の日');
    expect(h.get('2027-03-22')).toBe('振替休日'); // 春分の日が日曜
    expect(h.get('2027-09-23')).toBe('秋分の日');
    expect(isHoliday('2027-05-04')).toBe(true);
    expect(isHoliday('2027-05-06')).toBe(false);
  });
  it('2026年の国民の休日（敬老の日と秋分の日に挟まれた日）', () => {
    expect(holidaysOf(2026).get('2026-09-22')).toBe('国民の休日');
  });
});

describe('営業時間判定', () => {
  const lunchDinner = base({ rules: [{ open: '11:00', close: '14:00', days: ALL }, { open: '17:00', close: '21:00', days: ALL }], closed: [{ weekday: 1 }] });

  it('複数営業区間：営業中・時間外・開店間近・閉店間近', () => {
    // 2026-12-22 は火曜
    expect(evaluateHours(lunchDinner, jst('2026-12-22T12:00')).status).toBe('open');
    expect(evaluateHours(lunchDinner, jst('2026-12-22T13:45')).status).toBe('closing_soon');
    expect(evaluateHours(lunchDinner, jst('2026-12-22T15:00')).status).toBe('closed_now');
    expect(evaluateHours(lunchDinner, jst('2026-12-22T16:30')).status).toBe('opening_soon');
    expect(evaluateHours(lunchDinner, jst('2026-12-22T22:00')).status).toBe('closed_now');
  });
  it('定休日', () => {
    expect(evaluateHours(lunchDinner, jst('2026-12-21T12:00')).status).toBe('regular_holiday'); // 月曜
  });
  it('深夜跨ぎ（20:00〜1:00）', () => {
    const snack = base({ rules: [{ open: '20:00', close: '01:00', days: [1, 2, 3, 4, 5, 6] }], closed: [{ weekday: 0 }] });
    expect(evaluateHours(snack, jst('2026-12-22T23:30')).status).toBe('open');
    expect(evaluateHours(snack, jst('2026-12-23T00:45')).status).toBe('closing_soon'); // 火曜の営業の続き
    expect(evaluateHours(snack, jst('2026-12-23T02:00')).status).toBe('closed_now');
    // 日曜定休：土曜夜から日曜未明は営業、日曜夜は休み
    expect(evaluateHours(snack, jst('2026-12-27T00:20')).status).toBe('open');
    expect(evaluateHours(snack, jst('2026-12-27T21:00')).status).toBe('regular_holiday');
  });
  it('24:00閉店（17:30〜24:00）は深夜跨ぎ扱い', () => {
    const s = base({ rules: [{ open: '17:30', close: '00:00', days: ALL }] });
    expect(evaluateHours(s, jst('2026-12-22T23:50')).status).toBe('closing_soon');
    expect(evaluateHours(s, jst('2026-12-23T00:10')).status).toBe('closed_now');
  });
  it('月曜祝日の場合は翌火曜休み', () => {
    const s = base({ rules: [{ open: '09:30', close: '17:00', days: ALL }], closed: [{ weekday: 1, holidayShift: 'open_next_day_closed' }] });
    // 2027-01-11 成人の日（月）は営業、翌12日（火）は休館
    expect(evaluateHours(s, jst('2027-01-11T12:00')).status).toBe('open');
    expect(evaluateHours(s, jst('2027-01-12T12:00')).status).toBe('regular_holiday');
    expect(evaluateHours(s, jst('2027-01-18T12:00')).status).toBe('regular_holiday');
    expect(evaluateHours(s, jst('2027-01-19T12:00')).status).toBe('open');
  });
  it('第n曜日の定休（第1・第3木曜）', () => {
    const s = base({ rules: [{ open: '11:30', close: '14:00', days: ALL }], closed: [{ weekday: 4, nth: [1, 3] }] });
    expect(evaluateHours(s, jst('2027-01-07T12:00')).status).toBe('regular_holiday'); // 第1木
    expect(evaluateHours(s, jst('2027-01-14T12:00')).status).toBe('open'); // 第2木
    expect(evaluateHours(s, jst('2027-01-21T12:00')).status).toBe('regular_holiday'); // 第3木
  });
  it('季節で営業時間が変わる（4/1〜11/30 と 12/1〜3/31）', () => {
    const s = base({ rules: [
      { open: '09:30', close: '17:00', days: ALL, season: { from: '04-01', to: '11-30' } },
      { open: '10:00', close: '16:00', days: ALL, season: { from: '12-01', to: '03-31' } },
    ] });
    expect(rangesForDate(s, '2026-12-22').ranges[0].open).toBe('10:00');
    expect(rangesForDate(s, '2027-04-01').ranges[0].open).toBe('09:30');
    expect(evaluateHours(s, jst('2026-12-22T16:30')).status).toBe('closed_now');
  });
  it('例外日（臨時休業・長期休館）は通常営業より優先', () => {
    const s = base({ rules: [{ open: '09:00', close: '17:00', days: ALL }], special: [{ from: '2026-04-01', to: '2027-03-31', closed: true, kind: 'renovation', reason: '改修' }] });
    const r = evaluateHours(s, jst('2026-12-22T12:00'));
    expect(r.status).toBe('temporary_closed');
    expect(r.reason).toBe('改修');
    expect(evaluateHours(s, jst('2027-04-01T12:00')).status).toBe('open');
  });
  it('季節営業の期間外は季節休業', () => {
    const s = base({ rules: [{ open: '00:00', close: '23:59', days: ALL }], seasonalOpen: { from: '07-01', to: '09-30' } });
    expect(evaluateHours(s, jst('2026-12-22T12:00')).status).toBe('seasonal_closed');
    expect(evaluateHours(s, jst('2027-07-01T12:00')).status).toBe('open');
  });
  it('土日祝のみ営業', () => {
    const s = base({ rules: [{ open: '11:00', close: '15:00', days: [0, 6] }], holidaysOpenRule: [{ open: '11:00', close: '15:00' }] });
    expect(evaluateHours(s, jst('2026-12-22T12:00')).status).toBe('no_hours_today'); // 火
    expect(evaluateHours(s, jst('2027-01-11T12:00')).status).toBe('open'); // 祝日（月）
    expect(evaluateHours(s, jst('2026-12-26T12:00')).status).toBe('open'); // 土
  });
  it('登録なし・不定休は要確認・不確実として扱う', () => {
    expect(evaluateHours(null, jst('2026-12-22T12:00')).status).toBe('unknown');
    const s = base({ rules: [{ open: '11:00', close: '14:00', days: ALL }], irregular: true });
    const r = evaluateHours(s, jst('2026-12-22T12:00'));
    expect(r.status).toBe('open');
    expect(r.uncertain).toBe(true);
  });
});

describe('営業期間だけ分かっている店', () => {
  const spec = { text: '営業期間 12月〜4月', rules: [], closed: [], special: [], seasonalOpen: { from: '12-01', to: '04-30' } };
  it('期間外は季節休業', () => {
    expect(evaluateHours(spec, new Date('2027-07-10T03:00:00Z')).status).toBe('seasonal_closed');
  });
  it('期間内は時間が分からないので未確認（営業中と断定しない）', () => {
    expect(evaluateHours(spec, new Date('2027-01-10T03:00:00Z')).status).toBe('unknown');
  });
});
