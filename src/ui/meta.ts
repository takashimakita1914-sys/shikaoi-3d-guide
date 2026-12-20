import type { Place, PlaceKind } from '../domain/types.ts';
import { EVENT_STATUS_LABEL } from '../domain/events.ts';

const svg = (d: string) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const ICONS = {
  eat: svg('<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v6M3 3v6a4 4 0 0 0 4 4M17 3c-2 2-2 6 0 8v10"/>'),
  see: svg('<path d="M3 20l6-11 4 6 3-4 5 9z"/><circle cx="17" cy="6" r="2"/>'),
  play: svg('<path d="M4 19c4-1 6-5 8-9 2 4 4 8 8 9M12 10V4l4 2-4 2"/>'),
  stay: svg('<path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>'),
  onsen: svg('<path d="M4 17c0 2 3.6 4 8 4s8-2 8-4-3.6-4-8-4-8 2-8 4zM8 9c-1-1.5 1-3 0-5M12 9c-1-1.5 1-3 0-5M16 9c-1-1.5 1-3 0-5"/>'),
  shop: svg('<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>'),
  roadside_station: svg('<path d="M3 10l9-6 9 6M5 10v10h14V10M10 20v-5h4v5"/>'),
  camp: svg('<path d="M3 20L12 4l9 16zM12 4v16M8 20l4-7 4 7"/>'),
  event_venue: svg('<path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.3 9.2l6.1-.6z"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  service: svg('<path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M4 20h10M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  heartFill: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  text: svg('<path d="M4 18l4-12 4 12M5.5 14h5M14 18l3-8 3 8M15 15.5h4"/>'),
  route: svg('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>'),
  qr: svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3"/>'),
  home: svg('<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  chevron: svg('<path d="M9 5l7 7-7 7"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  sparkle: svg('<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  compass: svg('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>'),
  gift: svg('<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>'),
  calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  alert: svg('<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>'),
  play_btn: svg('<path d="M7 4l13 8-13 8z"/>'),
  stop_btn: svg('<rect x="6" y="6" width="12" height="12" rx="1"/>'),
  car: svg('<path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7 19v1M17 19v1M5 11h14"/>'),
  walk: svg('<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6-2-3 1-5 3 3 3 1M8 12l2-5"/>'),
  bike: svg('<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-8h5l3 8M10 9l2 8M14 5h2"/>'),
  pin: svg('<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
};

export const KIND_META: Record<PlaceKind, { color: string; label: string; label_en: string }> = {
  eat: { color: '#C87838', label: 'グルメ', label_en: 'Food' },
  see: { color: '#397F9B', label: '観る', label_en: 'Sights' },
  play: { color: '#72956B', label: '体験', label_en: 'Activities' },
  stay: { color: '#5B6F8F', label: '宿泊', label_en: 'Stay' },
  onsen: { color: '#B5584A', label: '温泉', label_en: 'Onsen' },
  shop: { color: '#8C6D3F', label: '買う', label_en: 'Shopping' },
  roadside_station: { color: '#173D32', label: '道の駅', label_en: 'Roadside station' },
  camp: { color: '#4E7A3E', label: 'キャンプ', label_en: 'Camping' },
  event_venue: { color: '#795A8D', label: 'イベント', label_en: 'Event' },
  info: { color: '#173D32', label: '案内所', label_en: 'Information' },
  service: { color: '#59615E', label: '便利', label_en: 'Services' },
};

export function primaryKind(p: Place): PlaceKind {
  const order: PlaceKind[] = ['info', 'roadside_station', 'event_venue', 'eat', 'onsen', 'see', 'play', 'camp', 'stay', 'shop', 'service'];
  return order.find((k) => p.kinds.includes(k)) ?? p.kinds[0];
}

export function kindMeta(p: Place) {
  const k = primaryKind(p);
  return { ...KIND_META[k], icon: ICONS[k as keyof typeof ICONS] ?? ICONS.pin, kind: k };
}

export const AREA_LABEL = { town: '鹿追市街地', urimaku: '瓜幕', rural: '農村エリア', shikaribetsu: '然別湖・然別峡' } as const;
export const AREA_LABEL_EN = { town: 'Town center', urimaku: 'Urimaku', rural: 'Farmland', shikaribetsu: 'Lake Shikaribetsu area' } as const;

export const ATTR_LABEL: Record<string, [string, string]> = {
  parking: ['駐車場', 'Parking'], takeout: ['テイクアウト', 'Takeout'], kids: ['子ども連れ', 'Kids friendly'], solo: ['一人利用', 'Solo friendly'],
  wheelchair: ['車椅子対応', 'Wheelchair access'], card: ['カード決済', 'Card payment'], foreign_menu: ['外国語メニュー', 'Foreign-language menu'], vegetarian: ['ベジタリアン', 'Vegetarian'],
};

export const TAG_LABEL: Record<string, string> = {
  local_ingredients: '地元食材', local_specialty: '鹿追名物', lake: '湖', nature: '自然', scenic: '絶景', geopark: 'ジオパーク', horse: '乗馬', fishing: '釣り',
  canoe: 'カヌー', trekking: 'トレッキング', winter: '冬の体験', spring: '春', rainy_day: '雨の日もOK', art: '芸術・文化', kids_activity: '親子で楽しむ',
  reservation_required: '要予約', dairy_farm: '牧場', pets_ok: 'ドッグラン', onsen: '温泉', onsen_day_use: '日帰り入浴', product: '特産品', craft: '工芸', sky: '空の体験',
  buffet: '食べ放題', sturgeon: 'チョウザメ', souvenir: 'お土産', local_produce: '地場野菜', walking: '散策', cycling: 'サイクリング', strawberry: 'いちご', dairy: '乳製品',
  soba_flour: 'そば粉', supermarket: 'スーパー', fuel: '給油',
};

// ---- 多言語ラベル（[繁体, 簡体, 韓国語]）。管理画面は上の日本語表を使う ----
import type { Locale } from '../app/i18n.ts';
type X3 = [string, string, string];
const XI: Partial<Record<Locale, number>> = { 'zh-Hant': 0, 'zh-Hans': 1, ko: 2 };
function sel(locale: Locale, ja: string, en: string, x?: X3): string {
  if (locale === 'ja') return ja;
  if (locale === 'en') return en;
  return x?.[XI[locale]!] || en;
}
const KIND_X: Record<PlaceKind, X3> = {
  eat: ['美食', '美食', '맛집'], see: ['景點', '景点', '볼거리'], play: ['體驗', '体验', '체험'], stay: ['住宿', '住宿', '숙박'],
  onsen: ['溫泉', '温泉', '온천'], shop: ['購物', '购物', '쇼핑'], roadside_station: ['公路休息站', '道之站', '미치노에키'], camp: ['露營', '露营', '캠핑'],
  event_venue: ['活動', '活动', '이벤트'], info: ['服務台', '服务台', '안내소'], service: ['便民設施', '便民设施', '편의 시설'],
};
const AREA_X: Record<Place['area'], X3> = {
  town: ['鹿追市區', '鹿追市区', '시카오이 시가지'], urimaku: ['瓜幕', '瓜幕', '우리마쿠'], rural: ['農村區域', '农村区域', '농촌 지역'], shikaribetsu: ['然別湖・然別峽', '然别湖・然别峡', '시카리베쓰호・시카리베쓰쿄'],
};
const ATTR_X: Record<string, X3> = {
  parking: ['停車場', '停车场', '주차장'], takeout: ['外帶', '外带', '테이크아웃'], kids: ['適合親子', '适合亲子', '아이 동반'], solo: ['適合單人', '适合单人', '1인 이용'],
  wheelchair: ['輪椅可用', '轮椅可用', '휠체어 이용'], card: ['可刷卡', '可刷卡', '카드 결제'], foreign_menu: ['外語菜單', '外语菜单', '외국어 메뉴'], vegetarian: ['素食', '素食', '채식'],
};
const TAG_X: Record<string, [string, string, string, string]> = {
  local_ingredients: ['Local ingredients', '在地食材', '当地食材', '지역 식재료'], local_specialty: ['Shikaoi specialty', '鹿追名產', '鹿追特产', '시카오이 명물'],
  lake: ['Lake', '湖', '湖', '호수'], nature: ['Nature', '自然', '自然', '자연'], scenic: ['Scenic views', '絕景', '绝景', '절경'], geopark: ['Geopark', '地質公園', '地质公园', '지오파크'],
  horse: ['Horse riding', '騎馬', '骑马', '승마'], fishing: ['Fishing', '釣魚', '钓鱼', '낚시'], canoe: ['Canoe', '獨木舟', '独木舟', '카누'], trekking: ['Trekking', '健行', '徒步', '트레킹'],
  winter: ['Winter activities', '冬季體驗', '冬季体验', '겨울 체험'], spring: ['Spring', '春', '春', '봄'], rainy_day: ['Rainy-day OK', '雨天也OK', '雨天也OK', '비 오는 날도 OK'],
  art: ['Art & culture', '藝術・文化', '艺术・文化', '예술・문화'], kids_activity: ['Family fun', '親子同樂', '亲子同乐', '가족 체험'], reservation_required: ['Reservation required', '需預約', '需预约', '예약 필수'],
  dairy_farm: ['Dairy farm', '牧場', '牧场', '목장'], pets_ok: ['Dog run', '狗狗運動場', '狗狗运动场', '애견 운동장'], onsen: ['Onsen', '溫泉', '温泉', '온천'], onsen_day_use: ['Day-use bath', '純泡湯', '纯泡汤', '당일 입욕'],
  product: ['Local products', '特產', '特产', '특산품'], craft: ['Crafts', '工藝', '工艺', '공예'], sky: ['Sky activities', '空中體驗', '空中体验', '하늘 체험'], buffet: ['All-you-can-eat', '吃到飽', '自助餐', '무한리필'],
  sturgeon: ['Sturgeon', '鱘魚', '鲟鱼', '철갑상어'], souvenir: ['Souvenirs', '伴手禮', '伴手礼', '기념품'], local_produce: ['Local vegetables', '在地蔬菜', '当地蔬菜', '지역 채소'],
  walking: ['Walking', '散步', '散步', '산책'], cycling: ['Cycling', '自行車', '骑行', '사이클링'], strawberry: ['Strawberries', '草莓', '草莓', '딸기'], dairy: ['Dairy', '乳製品', '乳制品', '유제품'],
  soba_flour: ['Buckwheat flour', '蕎麥粉', '荞麦粉', '메밀가루'], supermarket: ['Supermarket', '超市', '超市', '슈퍼마켓'], fuel: ['Fuel', '加油', '加油', '주유'],
};
export const kindLabel = (k: PlaceKind, l: Locale) => sel(l, KIND_META[k].label, KIND_META[k].label_en, KIND_X[k]);
export const areaLabel = (a: Place['area'], l: Locale) => sel(l, AREA_LABEL[a], AREA_LABEL_EN[a], AREA_X[a]);
export const attrLabel = (k: string, l: Locale) => (ATTR_LABEL[k] ? sel(l, ATTR_LABEL[k][0], ATTR_LABEL[k][1], ATTR_X[k]) : k);
export function tagLabel(k: string, l: Locale): string | undefined {
  const ja = TAG_LABEL[k]; if (!ja) return undefined;
  const x = TAG_X[k];
  return x ? sel(l, ja, x[0], [x[1], x[2], x[3]]) : ja;
}
const STATUS_X: Record<string, X3> = {
  open: ['營業中', '营业中', '영업 중'], opening_soon: ['即將營業', '即将营业', '곧 영업'], closing_soon: ['即將結束', '即将结束', '곧 종료'],
  closed_now: ['非營業時間', '非营业时间', '영업시간 외'], regular_holiday: ['公休日', '休息日', '정기 휴일'], temporary_closed: ['臨時休業', '临时休业', '임시 휴업'],
  seasonal_closed: ['季節性休業', '季节性休业', '시즌 휴업'], no_hours_today: ['今日不營業', '今日不营业', '오늘 영업 없음'], unknown: ['營業時間待確認', '营业时间待确认', '영업시간 확인 필요'],
};
export const statusLabel = (h: { status: string; label: string; label_en: string }, l: Locale) => sel(l, h.label, h.label_en, STATUS_X[h.status]);
const EV_X: Record<string, [string, string, string, string]> = {
  scheduled: ['Scheduled', '預定舉辦', '预定举办', '개최 예정'], tbd: ['Dates TBA', '日期未定', '日期未定', '일정 미정'], upcoming: ['Coming soon', '即將舉辦', '即将举办', '곧 개최'],
  ongoing: ['Now on', '舉辦中', '举办中', '개최 중'], ended: ['Ended', '已結束', '已结束', '종료'], postponed: ['Postponed', '延期', '延期', '연기'],
  cancelled: ['Cancelled', '取消', '取消', '취소'], changed: ['Changed', '內容有變更', '内容有变更', '내용 변경'],
};
export function eventStatusLabel(st: string, l: Locale): string {
  const x = EV_X[st];
  return x ? sel(l, EVENT_STATUS_LABEL[st as keyof typeof EVENT_STATUS_LABEL], x[0], [x[1], x[2], x[3]]) : st;
}
