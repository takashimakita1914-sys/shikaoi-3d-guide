// サーバー側入力検証（クライアントの検証に依存しない）
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MMDD = /^\d{2}-\d{2}$/;
const STATUS = ['draft', 'review', 'published', 'archived'];
export const BOUNDS = { w: 142.6, e: 143.5, s: 42.9, n: 43.5 }; // 鹿追町と周辺

export type Entity = 'places' | 'events' | 'gifts' | 'signage' | 'alerts' | 'restrictions' | 'food_categories';
export const ENTITIES: Entity[] = ['places', 'events', 'gifts', 'signage', 'alerts', 'restrictions', 'food_categories'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 2000) => typeof v === 'string' && v.length <= max;
const optStr = (v: unknown, max = 2000) => v == null || str(v, max);
const url = (v: unknown) => v == null || v === '' || (typeof v === 'string' && /^https:\/\/[^\s<>"']+$|^http:\/\/[^\s<>"']+$/.test(v) && v.length < 1000);
const iso = (v: unknown) => v == null || v === '' || (typeof v === 'string' && !Number.isNaN(Date.parse(v)));

function hoursErrors(h: unknown, e: string[]) {
  if (h == null) return;
  if (!isObj(h)) { e.push('hours: 形式が不正です'); return; }
  if (!Array.isArray(h.rules)) e.push('hours.rules: 配列が必要です');
  for (const r of (h.rules as Obj[]) ?? []) {
    if (!TIME.test(String(r.open)) || !TIME.test(String(r.close))) e.push(`hours.rules: 時刻は HH:MM（${r.open}-${r.close}）`);
    if (!Array.isArray(r.days) || !(r.days as unknown[]).every((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)) e.push('hours.rules.days: 0〜6 の配列');
    if (r.season && (!isObj(r.season) || !MMDD.test(String((r.season as Obj).from)) || !MMDD.test(String((r.season as Obj).to)))) e.push('hours.rules.season: MM-DD');
  }
  for (const c of (h.closed as Obj[]) ?? []) if (!Number.isInteger(c.weekday) || (c.weekday as number) < 0 || (c.weekday as number) > 6) e.push('hours.closed.weekday: 0〜6');
  for (const s of (h.special as Obj[]) ?? []) {
    if (!DATE.test(String(s.from)) || !DATE.test(String(s.to)) || String(s.from) > String(s.to)) e.push(`hours.special: 期間が不正（${s.from}〜${s.to}）`);
    if (!str(s.reason, 300)) e.push('hours.special.reason: 理由が必要です');
  }
  if (!str(h.text ?? '', 2000)) e.push('hours.text: 2000文字以内');
}

export function validate(entity: Entity, id: string, d: unknown): string[] {
  const e: string[] = [];
  if (!ID.test(id)) e.push('id: 英小文字・数字・ハイフン（64文字以内）');
  if (!isObj(d)) return ['data: オブジェクトが必要です'];
  if (d.id !== id) e.push('id: URLとデータのIDが一致しません');
  if (entity !== 'food_categories' && !STATUS.includes(String(d.publication_status))) e.push('publication_status: draft/review/published/archived');
  switch (entity) {
    case 'places': {
      if (!str(d.name, 120) || !(d.name as string).trim()) e.push('name: 必須（120文字以内）');
      const lat = Number(d.lat), lng = Number(d.lng);
      if (!(lng > BOUNDS.w && lng < BOUNDS.e && lat > BOUNDS.s && lat < BOUNDS.n)) e.push('lat/lng: 鹿追町周辺の範囲外です');
      if (!Array.isArray(d.kinds) || !(d.kinds as unknown[]).length) e.push('kinds: 1つ以上必要です');
      if (!optStr(d.summary, 1000)) e.push('summary: 1000文字以内');
      if (!optStr(d.address, 300) || !optStr(d.phone, 40)) e.push('address/phone: 長すぎます');
      if (d.phone && !/^[0-9+\-() ]{6,20}$/.test(String(d.phone))) e.push('phone: 数字とハイフンのみ');
      if (!url(d.url)) e.push('url: http(s) のURL');
      if (!Array.isArray(d.menu)) e.push('menu: 配列が必要です');
      for (const m of (d.menu as Obj[]) ?? []) {
        if (!str(m.name, 120) || !(m.name as string).trim()) e.push('menu.name: 必須');
        if (m.price_yen != null && (!Number.isInteger(m.price_yen) || (m.price_yen as number) < 0 || (m.price_yen as number) > 1_000_000)) e.push(`menu.price_yen: 円の整数（${m.name}）`);
        if (m.price_yen != null && !m.price_checked_at) e.push(`menu.price_checked_at: 価格には確認日が必要です（${m.name}）`);
      }
      hoursErrors(d.hours, e);
      if (!isObj(d.source) || !str((d.source as Obj).url, 1000) || !(d.source as Obj).url) e.push('source.url: 出典URLが必要です');
      if (d.attributes != null && (!isObj(d.attributes) || !Object.values(d.attributes).every((v) => v === true || v === false || v === null))) e.push('attributes: true/false/null（未確認）のみ');
      break;
    }
    case 'events': {
      if (!str(d.name, 120)) e.push('name: 必須');
      if (!Array.isArray(d.editions)) e.push('editions: 配列が必要です');
      for (const x of (d.editions as Obj[]) ?? []) {
        if (!Number.isInteger(x.year)) e.push('editions.year: 整数');
        if (x.start_date != null && !DATE.test(String(x.start_date))) e.push('editions.start_date: YYYY-MM-DD');
        if (x.end_date != null && !DATE.test(String(x.end_date))) e.push('editions.end_date: YYYY-MM-DD');
        if (x.start_date && x.end_date && String(x.start_date) > String(x.end_date)) e.push('editions: 終了日が開始日より前です');
        if (x.status_override != null && !['postponed', 'cancelled', 'changed'].includes(String(x.status_override))) e.push('editions.status_override');
        if (x.start_date && x.year !== Number(String(x.start_date).slice(0, 4)) && !(String(x.start_date).slice(5, 7) <= '03')) e.push('editions: 開催年と開始日の年が一致しません（過年度日程の流用に注意）');
      }
      break;
    }
    case 'gifts': {
      if (!str(d.name, 200)) e.push('name: 必須');
      if (d.amount_yen != null && (!Number.isInteger(d.amount_yen) || (d.amount_yen as number) <= 0)) e.push('amount_yen: 円の整数');
      if (![true, false, null].includes(d.accepting as boolean)) e.push('accepting: true/false/null');
      if (!['not_required', 'pending', 'approved'].includes(String(d.supervision))) e.push('supervision');
      if (!iso(d.release_at) || !iso(d.accept_from) || !iso(d.accept_to)) e.push('日時の形式が不正です');
      for (const l of (d.links as Obj[]) ?? []) if (!url(l.url) || !l.url) e.push('links.url: URLが必要です');
      if (d.publication_status === 'published' && d.supervision === 'pending') e.push('監修前の返礼品は公開できません');
      break;
    }
    case 'signage': {
      if (!str(d.title, 80)) e.push('title: 必須（80文字以内）');
      if (!str(d.body ?? '', 300)) e.push('body: 300文字以内');
      if (!['furusato', 'tourism', 'gourmet', 'event', 'alert'].includes(String(d.kind))) e.push('kind');
      if (!(Number(d.seconds) >= 5 && Number(d.seconds) <= 60)) e.push('seconds: 5〜60秒');
      if (!(Number(d.weight) >= 0 && Number(d.weight) <= 100)) e.push('weight: 0〜100');
      if (!url(d.qr_url)) e.push('qr_url: URL');
      if (d.target != null && d.target !== '' && !/^#\/[a-z0-9/\-]*$/.test(String(d.target))) e.push('target: #/place/xxx の形式');
      if (!iso(d.start_at) || !iso(d.end_at)) e.push('開始/終了日時の形式');
      break;
    }
    case 'alerts': {
      if (!str(d.title, 120)) e.push('title: 必須');
      if (!['info', 'warning', 'critical'].includes(String(d.level))) e.push('level');
      if (!iso(d.start_at) || !d.start_at || !iso(d.end_at)) e.push('start_at: 必須（日時）');
      if (!url(d.source_url)) e.push('source_url: URL');
      break;
    }
    case 'restrictions': {
      if (!str(d.name, 120)) e.push('name: 必須');
      if (!Array.isArray(d.geometry) || !(d.geometry as unknown[]).length) e.push('geometry: 区間の座標が必要です');
      for (const c of (d.geometry as unknown[][]) ?? []) {
        const [lng, lat] = c as number[];
        if (!(lng > BOUNDS.w && lng < BOUNDS.e && lat > BOUNDS.s && lat < BOUNDS.n)) e.push('geometry: 範囲外の座標');
      }
      if (!(Number(d.buffer_m) >= 5 && Number(d.buffer_m) <= 2000)) e.push('buffer_m: 5〜2000');
      if (!Array.isArray(d.modes) || !(d.modes as string[]).every((m) => ['car', 'walk', 'bike'].includes(m))) e.push('modes');
      if (!iso(d.start_at) || !iso(d.end_at)) e.push('期間の形式');
      if (typeof d.verified !== 'boolean') e.push('verified: true/false');
      break;
    }
    case 'food_categories': {
      if (!str(d.label, 40) || !str(d.label_en, 60)) e.push('label/label_en: 必須');
      if (!Array.isArray(d.synonyms)) e.push('synonyms: 配列');
      break;
    }
  }
  return e;
}

/** CSV/XLSX の数式注入対策：= + - @ タブ CR で始まるセルはエスケープ */
export function csvSafe(v: unknown): string {
  let s = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}
