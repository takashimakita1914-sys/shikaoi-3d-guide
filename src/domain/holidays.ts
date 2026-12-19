// 日本の国民の祝日（2020年以降の祝日法に基づく計算）。春分・秋分は近似式（1980–2099年有効）。
// 政府発表で変更があった場合は extraHolidays で上書きできる。

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

function nthMonday(y: number, m: number, n: number): number {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const firstMonday = 1 + ((8 - first) % 7);
  return firstMonday + (n - 1) * 7;
}

const cache = new Map<number, Map<string, string>>();
export const extraHolidays: Record<string, string> = {};

export function holidaysOf(y: number): Map<string, string> {
  const hit = cache.get(y);
  if (hit) return hit;
  const base = new Map<string, string>();
  const add = (m: number, d: number, name: string) => base.set(ymd(y, m, d), name);
  add(1, 1, '元日');
  add(1, nthMonday(y, 1, 2), '成人の日');
  add(2, 11, '建国記念の日');
  add(2, 23, '天皇誕生日');
  const k = y - 1980;
  add(3, Math.floor(20.8431 + 0.242194 * k - Math.floor(k / 4)), '春分の日');
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  add(7, nthMonday(y, 7, 3), '海の日');
  add(8, 11, '山の日');
  add(9, nthMonday(y, 9, 3), '敬老の日');
  add(9, Math.floor(23.2488 + 0.242194 * k - Math.floor(k / 4)), '秋分の日');
  add(10, nthMonday(y, 10, 2), 'スポーツの日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  const result = new Map(base);
  // 国民の休日（祝日に挟まれた平日）
  for (const key of base.keys()) {
    const t = Date.parse(key + 'T00:00:00Z');
    const next = new Date(t + 86400000).toISOString().slice(0, 10);
    const after = new Date(t + 2 * 86400000).toISOString().slice(0, 10);
    if (!base.has(next) && base.has(after) && new Date(t + 86400000).getUTCDay() !== 0) result.set(next, '国民の休日');
  }
  // 振替休日（日曜の祝日 → 次の祝日でない日）
  for (const key of [...result.keys()].sort()) {
    const t = Date.parse(key + 'T00:00:00Z');
    if (new Date(t).getUTCDay() !== 0) continue;
    let d = t + 86400000;
    while (result.has(new Date(d).toISOString().slice(0, 10))) d += 86400000;
    result.set(new Date(d).toISOString().slice(0, 10), '振替休日');
  }
  for (const [k2, v] of Object.entries(extraHolidays)) if (k2.startsWith(String(y))) result.set(k2, v);
  cache.set(y, result);
  return result;
}

export function holidayName(date: string): string | null {
  return holidaysOf(Number(date.slice(0, 4))).get(date) ?? null;
}
export const isHoliday = (date: string) => holidayName(date) !== null;
