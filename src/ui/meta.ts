import type { Place, PlaceKind } from '../domain/types.ts';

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
  route: svg('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>'),
  qr: svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3"/>'),
  home: svg('<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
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
