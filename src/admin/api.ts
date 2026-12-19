// 管理API クライアント。CSRFトークンはメモリのみに保持（localStorage には保存しない）
export interface AdminUser { id: number; username: string; display_name: string; role: string; place_ids: string[]; disabled: number; must_change_password: number; last_login_at: string | null }
export interface Item<T = any> { data: T; version: number; updated_at: string; deleted_at: string | null; publication_status: string; pending?: number }

let csrf = '';
export const setCsrf = (t: string) => { csrf = t; };

export class ApiError extends Error {
  status: number; body: any;
  constructor(status: number, msg: string, body: any) { super(msg); this.status = status; this.body = body; }
}

export async function api<T = any>(method: string, path: string, body?: unknown, raw?: string): Promise<T> {
  const r = await fetch('/api/admin/' + path, {
    method,
    credentials: 'same-origin',
    headers: { 'x-csrf-token': csrf, ...(raw != null ? { 'content-type': 'text/csv' } : body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await r.text();
  let j: any = null;
  try { j = text ? JSON.parse(text) : null; } catch { j = text; }
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event('admin:unauthorized'));
    throw new ApiError(r.status, (j && j.error) || `エラー (${r.status})`, j);
  }
  return j as T;
}

export const ROLE_LABEL: Record<string, string> = {
  admin: 'システム管理者', staff: '町職員', association: '観光協会', editor: '編集者（要承認）', business: '事業者（担当施設のみ・要承認）', viewer: '閲覧のみ',
};
export const STATUS_LABEL: Record<string, string> = { draft: '下書き', review: '確認待ち', published: '公開中', archived: '非公開（保管）' };
export const canPublish = (u: AdminUser) => ['admin', 'staff', 'association'].includes(u.role);
export const canEditEntity = (u: AdminUser, e: string) => ({
  admin: ['places', 'events', 'gifts', 'signage', 'alerts', 'restrictions', 'settings', 'users', 'import'],
  staff: ['places', 'events', 'gifts', 'signage', 'alerts', 'restrictions', 'settings', 'import'],
  association: ['places', 'events', 'signage', 'alerts'],
  editor: ['places', 'events', 'signage', 'gifts'],
  business: ['places'],
  viewer: [],
} as Record<string, string[]>)[u.role]?.includes(e) ?? false;

/** ISO(+09:00) ⇔ datetime-local の変換（端末のタイムゾーンに依存しない） */
export function isoToLocal(iso?: string | null): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Date(t + 9 * 3600e3).toISOString().slice(0, 16);
}
export const localToIso = (v: string) => (v ? `${v}:00+09:00` : null);
export const fmtJst = (iso?: string | null) => (iso ? isoToLocal(iso).replace('T', ' ') : '—');
export const todayJst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
