import { createContext, useContext } from 'react';
import type { PublicBundle, Place } from '../domain/types.ts';
import type { Dict, Locale } from '../app/i18n.ts';
import type { SearchFilters } from '../domain/search.ts';
import type { RouteResult, Mode } from '../domain/route.ts';
import type { MapHandle } from '../map/MapView.tsx';

export interface SearchState { q: string; food: string[]; filters: SearchFilters; sort: 'recommended' | 'distance' }
export const EMPTY_SEARCH: SearchState = { q: '', food: [], filters: {}, sort: 'recommended' };

export interface RouteState { placeId: string; mode: Mode; result: RouteResult | null; loading: boolean; playing: boolean }

export interface AppCtx {
  bundle: PublicBundle;
  placeById: Map<string, Place>;
  /** 非表示のものも含む公開中の全施設（管理用の画面で使う） */
  allPlaceById: Map<string, Place>;
  /** 表示・非表示：データの設定に、この端末での切り替えを重ねたもの */
  isHidden(id: string): boolean;
  /** この端末での表示切り替え（null でデータの設定に戻す） */
  setShown(id: string, shown: boolean | null): void;
  visOverride: Record<string, boolean>;
  locale: Locale;
  T: Dict;
  now: Date;
  mode: 'kiosk' | 'mobile' | 'web';
  origin: { lng: number; lat: number; label: string; kind: 'kiosk' | 'gps' | 'manual' };
  online: boolean;
  syncedAt: string;
  dataFrom: string;
  path: string;
  query: URLSearchParams;
  go(path: string, opts?: { replace?: boolean }): void;
  back(): void;
  search: SearchState;
  setSearch(s: SearchState | ((s: SearchState) => SearchState)): void;
  highlight(ids: string[] | null): void;
  select(id: string | null, fly?: boolean): void;
  selectedId: string | null;
  map: React.RefObject<MapHandle | null>;
  mapOk: boolean;
  route: RouteState | null;
  setRoute(r: RouteState | null): void;
  showQr(url: string, title: string, note?: string): void;
  /** 行きたい所リスト（案内端末では待機に戻ると消える） */
  saved: string[];
  toggleSaved(id: string): void;
  clearSaved(): void;
  name(p: Place): string;
  summary(p: Place): string;
  /** 構造化ラベルの言語選択（ja / en / 追加言語の訳。訳がなければ英語） */
  L(ja: string, en?: string, extra?: Partial<Record<Locale, string>>): string;
  /** 日付・数値書式用の BCP47 タグ */
  intl: string;
}

export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
