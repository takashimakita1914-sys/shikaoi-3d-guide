// SHIKAOI 3D GUIDE ドメイン型（Web・サーバー共通）
// 方針: 未確認の属性は null（unknown）で表し false と区別する。価格は税込円の整数。
// 位置は WGS84 [lng, lat]。時刻判定は Asia/Tokyo。

export type PublicationStatus = 'draft' | 'review' | 'published' | 'archived';
export type Tri = true | false | null; // null = 未確認

export type Area = 'town' | 'urimaku' | 'rural' | 'shikaribetsu';

export type PlaceKind =
  | 'eat' | 'see' | 'play' | 'stay' | 'onsen' | 'shop' | 'roadside_station' | 'camp' | 'event_venue' | 'info' | 'service';

export interface SourceRef {
  id: string;            // 例: shikaoi-net:18
  url: string;
  publisher: string;     // 例: 鹿追町観光協会
  retrieved_at: string;  // YYYY-MM-DD
}

/** 時刻は "HH:MM"。close が open 以下なら翌日へ跨ぐ（深夜営業）。 */
export interface TimeRange { open: string; close: string; lastOrder?: string }

export interface WeeklyRule extends TimeRange {
  days: number[];                       // 0=日 … 6=土
  season?: { from: string; to: string }; // "MM-DD"（年跨ぎ可）
  label?: string;                       // 例: ランチ
}

export interface ClosedRule {
  weekday: number;           // 0=日 … 6=土
  nth?: number[];            // 第n週のみ（例: [2] = 第2火曜）
  holidayShift?: 'open_next_day_closed'; // 祝日なら営業し翌日休み
}

export interface SpecialDay {
  from: string; to: string;  // YYYY-MM-DD（両端含む）
  closed?: boolean;
  ranges?: TimeRange[];
  reason: string;
  kind?: 'temporary' | 'seasonal' | 'renovation' | 'event';
}

export interface HoursSpec {
  rules: WeeklyRule[];
  closed: ClosedRule[];
  holidaysClosed?: boolean;      // 祝日休み
  holidaysOpenRule?: TimeRange[]; // 祝日のみ営業する場合など
  irregular?: boolean;           // 不定休あり（営業表示を断定しない）
  seasonalOpen?: { from: string; to: string }; // この期間外は季節休業
  special: SpecialDay[];
  text: string;                  // 出典の原文（表示用）
  note?: string;                 // 補足（例: 麺がなくなり次第終了）
}

export type MenuMark = 'pork' | 'beef' | 'chicken' | 'lamb' | 'venison' | 'seafood' | 'alcohol' | 'spicy' | 'soba';

export interface MenuItem {
  id: string;
  name: string;
  food: string[];          // food category ids
  price_yen: number | null; // 未確認は null
  price_checked_at?: string | null;
  draft?: boolean;           // 店舗確認前の下書き（掲載写真などから作成）。価格は公開しない
  marks?: MenuMark[];        // 主な食材・注意（目安。含むものだけ示す。アレルギー表示ではない）
  meal?: ('breakfast' | 'lunch' | 'dinner' | 'cafe')[];
  note?: string;
  section?: string;          // メニュー内の区分（例：定食・麺類・ドリンク）
  description?: string;      // 短い説明（出典の記載に基づく）
  photo?: string | null;     // 料理写真（public 配下の相対パス。許諾済みのもの）
  photo_large?: string | null;
  photo_w?: number | null;
  photo_h?: number | null;
  name_en?: string;
  description_en?: string;
  note_en?: string;
  section_en?: string;
  /** 繁体字・簡体字・韓国語の訳 */
  i18n?: I18nText<'name' | 'description' | 'note' | 'section'>;
  /** 訳の確認状況。draft＝店舗・ネイティブ確認前（画面で明示し、日本語を併記） */
  tr_status?: 'draft' | 'reviewed';
  source_url?: string | null; // 価格・品名の出典
  tax?: 'included' | 'excluded' | null;
  price_from?: boolean;      // 「〜」（最低価格）
}

/** 日本語・英語以外の訳（繁体字・簡体字・韓国語） */
export type ExtraLocale = 'zh-Hant' | 'zh-Hans' | 'ko';
export type I18nText<K extends string> = Partial<Record<ExtraLocale, Partial<Record<K, string>>>>;

export interface Place {
  id: string;
  name: string;
  kana?: string;
  name_en?: string;
  kinds: PlaceKind[];
  area: Area;
  lng: number; lat: number;
  location_role: 'center' | 'entrance' | 'parking';
  location_accuracy: 'source_pin' | 'field_verified' | 'estimated';
  address: string | null;
  phone: string | null;
  url: string | null;
  summary: string;
  summary_en?: string;
  food: string[];
  menu: MenuItem[];
  tags: string[];          // 例: local_ingredients, horse, lake
  hours: HoursSpec | null; // null = 営業時間情報なし（要確認）
  attributes: Record<string, Tri>; // parking, takeout, kids, wheelchair, card, foreign_menu, vegetarian, solo
  furusato_listed: boolean;
  stay_minutes?: number;
  fees?: { label: string; yen: number }[] | null;
  walk_only?: boolean;     // 車で到達できない（徒歩のみ）
  notice?: string | null;  // 重要なお知らせ（休館など）
  hidden?: boolean;  // 案内画面に表示しない（発注者の選択。データは残し、管理画面からは見える）
  media: MediaRef[];
  i18n?: I18nText<'name' | 'summary'>;
  source: SourceRef;
  verified_at: string;      // 出典で確認した日
  field_verified_at: string | null; // 現地確認日
  publication_status: PublicationStatus;
  version: number;
  updated_at?: string;
}

export interface MediaRef {
  id: string;
  url: string;
  alt: string;
  credit: string;
  rights: 'approved' | 'pending' | 'licensed_open';
  thumb?: string;       // 一覧用の小さい画像
  source_url?: string;  // 取得元（出典）
  w?: number; h?: number;
}

export type EventStatus = 'scheduled' | 'tbd' | 'upcoming' | 'ongoing' | 'ended' | 'postponed' | 'cancelled' | 'changed';

export interface EventEdition {
  id: string;
  event_id: string;
  year: number;
  start_date: string | null;  // YYYY-MM-DD, null = 日程未定
  end_date: string | null;
  open_time?: string | null;
  close_time?: string | null;
  status_override: 'postponed' | 'cancelled' | 'changed' | null; // 運営者発表を最優先
  status_note?: string | null;
  typical_period: string;     // 例年の目安（確定日程ではない）
  details: string[];          // 当年実施内容（確認済みのみ）
  safety: string[];
  source: SourceRef | null;
  verified_at: string | null;
  publication_status: PublicationStatus;
}

export interface EventInfo {
  id: string;
  name: string;
  name_en?: string;
  place_id: string | null;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  summary: string;
  feature?: 'fukuhara' | 'kotan' | null;
  /** 会場ページの写真がこの行事そのものを写している場合のみ true（例：コタン会場、桜並木） */
  venue_photos?: boolean;
  official_url?: string | null;
  contact?: string | null;
  editions: EventEdition[];
  i18n?: I18nText<'name' | 'summary'>;
  publication_status: PublicationStatus;
}

export interface GiftPortalLink { portal: 'choice' | 'rakuten' | 'satofull' | 'furunavi' | 'town'; url: string }

export interface ReturnGift {
  id: string;
  ref_no?: string;           // 町の整理番号（例：SKB002）
  name: string;
  category?: 'meat' | 'dairy' | 'sweets' | 'vegetable' | 'experience' | 'other';
  featured?: boolean;        // おすすめとして表示
  provider_place_id: string | null;
  provider_name: string;
  description: string;
  amount_yen: number | null;
  contents: string | null;
  accepting: Tri;
  accept_from?: string | null;
  accept_to?: string | null;
  release_at?: string | null;       // 情報解禁日時（ISO）
  supervision: 'not_required' | 'pending' | 'approved';
  links: GiftPortalLink[];
  media: MediaRef[];
  source: SourceRef | null;
  publication_status: PublicationStatus;
}

export interface SignageItem {
  id: string;
  kind: 'furusato' | 'tourism' | 'gourmet' | 'event' | 'alert';
  title: string;
  body: string;
  target: string | null;     // 遷移先（#/place/xxx 等）
  qr_url: string | null;
  seconds: number;
  weight: number;            // 同一 kind 内の相対重み
  start_at?: string | null;
  end_at?: string | null;
  weekdays?: number[] | null;
  priority: number;          // 大きいほど優先
  requires_fresh?: boolean;  // オフライン時は非表示
  visual: 'aerial' | 'map' | 'image';
  focus?: [number, number] | null; // 地図演出の中心
  image_url?: string | null;
  i18n?: I18nText<'title' | 'body'>;
  publication_status: PublicationStatus;
}

export interface Alert {
  id: string;
  level: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  source_url: string | null;
  start_at: string;
  end_at: string | null;
  publication_status: PublicationStatus;
}

export interface RoadRestriction {
  id: string;
  name: string;
  geometry: [number, number][]; // 対象区間のライン
  buffer_m: number;
  modes: ('car' | 'walk' | 'bike')[];
  direction: 'both' | 'forward' | 'backward';
  start_at: string | null;
  end_at: string | null;
  reason: string;
  source_url: string | null;
  verified: boolean;  // 位置・期間が公式情報で確認済みか（false は判定不能扱い）
  publication_status: PublicationStatus;
}

export interface KioskSettings {
  location_name: string;
  origin: { lng: number; lat: number; accuracy: 'source_pin' | 'field_verified'; note: string };
  idle_seconds: number;
  idle_warning_seconds: number;
  default_locale: 'ja' | 'en';
  signage_mix: Record<SignageItem['kind'], number>; // 時間比率（%）
  public_base_url: string; // QRに載せる公開URL
  freshness_days: number;  // 情報鮮度の閾値
}

export interface FoodCategory { id: string; label: string; label_en: string; label_i18n?: Partial<Record<ExtraLocale, string>>; icon: string; synonyms: string[]; group: 'meal' | 'sweets' | 'drink' | 'style' }

/** モデルコース。文言は [ja, en, zh-Hant, zh-Hans, ko] */
export type Text5 = [string, string, string, string, string];
export interface Course {
  id: string;
  status: 'review' | 'published' | 'archived'; // review＝確認前（プレビュー時だけ表示）
  mode: 'car' | 'walk' | 'bike';
  tags?: ('short' | 'rainy' | 'family' | 'winter')[];
  months?: number[]; // おすすめの月（省略＝通年）
  title: Text5;
  summary: Text5;
  stops: { place_id: string; stay_min: number; note?: Text5 }[];
}

export interface FaqSource { url: string; label: string; checked_at: string }
export interface Faq {
  id: string;
  icon: string;
  q: Text5;
  a: Text5;
  source: FaqSource;
  entries: { name: string; address?: string; tel?: string; hours?: string; source?: FaqSource }[];
  links?: { label: Text5; url: string }[];
}

export interface PublicBundle {
  generated_at: string;
  data_version: number;
  places: Place[];
  food_categories: FoodCategory[];
  events: EventInfo[];
  gifts: ReturnGift[];
  signage: SignageItem[];
  courses?: Course[];
  faq?: Faq[];
  alerts: Alert[];
  restrictions: RoadRestriction[];
  kiosk: KioskSettings;
  sources: SourceRef[];
}
