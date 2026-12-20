import type { Mode } from './route.ts';
import { isLocale, type Locale } from '../app/i18n.ts';

export interface ShareParams { to: string; mode?: Mode; course?: string | null; lang?: Locale }

const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MODES: Mode[] = ['car', 'walk', 'bike'];

/** スマホ引継ぎ用URL。施設ID・移動手段・言語のみ。個人情報・トークンは含めない。 */
export function buildShareUrl(baseUrl: string, p: ShareParams): string {
  if (!ID_RE.test(p.to)) throw new Error('invalid place id');
  const u = new URL(baseUrl.replace(/\/+$/, '') + '/');
  u.hash = '';
  const q = new URLSearchParams({ to: p.to });
  if (p.mode && MODES.includes(p.mode)) q.set('mode', p.mode);
  if (p.course && ID_RE.test(p.course)) q.set('course', p.course);
  if (p.lang && isLocale(p.lang)) q.set('lang', p.lang);
  q.set('src', 'qr');
  return `${u.toString()}#/go?${q.toString()}`;
}

/** スマホ用メニューURL。施設ID・言語のみ（個人情報・トークンは含めない） */
export function buildMenuUrl(baseUrl: string, placeId: string, lang?: Locale): string {
  if (!ID_RE.test(placeId)) throw new Error('invalid place id');
  const u = new URL(baseUrl.replace(/\/+$/, '') + '/');
  u.hash = '';
  const q = new URLSearchParams();
  if (lang && isLocale(lang)) q.set('lang', lang);
  q.set('src', 'qr');
  return `${u.toString()}#/m/${placeId}?${q.toString()}`;
}

export const isPlaceId = (v: string | undefined): v is string => !!v && ID_RE.test(v);

/** 共有URL（hash 部分）を検証つきで復元 */
export function parseShareHash(hash: string): ShareParams | null {
  const m = hash.match(/^#\/go\?(.*)$/);
  if (!m) return null;
  const q = new URLSearchParams(m[1]);
  const to = q.get('to') ?? '';
  if (!ID_RE.test(to)) return null;
  const mode = q.get('mode') as Mode | null;
  const lang = q.get('lang');
  const course = q.get('course');
  return {
    to,
    mode: mode && MODES.includes(mode) ? mode : undefined,
    course: course && ID_RE.test(course) ? course : null,
    lang: isLocale(lang) ? lang : undefined,
  };
}

const GMODE: Record<Mode, string> = { car: 'driving', walk: 'walking', bike: 'bicycling' };
const AMODE: Record<Mode, string> = { car: 'd', walk: 'w', bike: 'd' };

/** コース用：経由地つきの Google マップ経路（外部地図で再計算される） */
export function googleMapsCourseUrl(stops: { lat: number; lng: number }[], mode: Mode, origin?: { lat: number; lng: number } | null): string {
  const last = stops[stops.length - 1];
  const q = new URLSearchParams({ api: '1', destination: `${last.lat},${last.lng}`, travelmode: GMODE[mode] });
  if (origin) q.set('origin', `${origin.lat},${origin.lng}`);
  if (stops.length > 1) q.set('waypoints', stops.slice(0, -1).map((s) => `${s.lat},${s.lng}`).join('|'));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

export function googleMapsDirUrl(dest: { lat: number; lng: number }, mode: Mode, origin?: { lat: number; lng: number } | null): string {
  const q = new URLSearchParams({ api: '1', destination: `${dest.lat},${dest.lng}`, travelmode: GMODE[mode] });
  if (origin) q.set('origin', `${origin.lat},${origin.lng}`);
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

export function appleMapsDirUrl(dest: { lat: number; lng: number }, mode: Mode, name?: string): string {
  const q = new URLSearchParams({ daddr: `${dest.lat},${dest.lng}`, dirflg: AMODE[mode] });
  if (name) q.set('q', name);
  return `https://maps.apple.com/?${q.toString()}`;
}

/** 行きたい所リストの上限（QRが読み取りやすい長さに抑える） */
export const LIST_MAX = 10;

/** 行きたい所リストのURL。施設IDの並びと言語のみ（個人情報・トークンは含めない） */
export function buildListUrl(baseUrl: string, ids: string[], lang?: Locale): string {
  const ok = ids.filter((id) => ID_RE.test(id)).slice(0, LIST_MAX);
  if (!ok.length) throw new Error('empty list');
  const u = new URL(baseUrl.replace(/\/+$/, '') + '/');
  u.hash = '';
  const q = new URLSearchParams();
  if (lang && isLocale(lang)) q.set('lang', lang);
  q.set('src', 'qr');
  return `${u.toString()}#/l/${ok.join(',')}?${q.toString()}`;
}

/** #/l/<id>,<id> を検証つきで復元（不正なIDは捨てる） */
export function parseListIds(seg: string | undefined): string[] {
  return [...new Set((seg ?? '').split(',').filter((id) => ID_RE.test(id)))].slice(0, LIST_MAX);
}
