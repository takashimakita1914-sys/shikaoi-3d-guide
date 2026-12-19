import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { toPublicBundle } from '../src/domain/publish.ts';
import type { KioskSettings } from '../src/domain/types.ts';
import type { Store, Actor } from './db.ts';
import { Auth, COOKIE, ROLES, canEdit, canPublish, passwordProblem, type User, type Role } from './auth.ts';
import { ENTITIES, validate, csvSafe, parseCsv, BOUNDS, type Entity } from './validate.ts';

export interface AppOptions { staticDir?: string | null; secureCookie?: boolean; now?: () => Date }

class HttpError extends Error {
  status: number; extra?: Record<string, unknown>;
  constructor(status: number, msg: string, extra?: Record<string, unknown>) { super(msg); this.status = status; this.extra = extra; }
}

const CSP = "default-src 'self'; img-src 'self' data: blob: https://cyberjapandata.gsi.go.jp; connect-src 'self' https://cyberjapandata.gsi.go.jp; worker-src 'self' blob:; child-src blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
const SEC_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

const ANALYTICS_TYPES = new Set(['session_start', 'search', 'category_search', 'search_zero', 'place_view', 'event_view', 'route_generated', 'qr_shown', 'qr_access', 'nav_handoff', 'gift_link', 'language', 'error', 'signage_touch', 'idle_reset', 'menu_view', 'menu_show_staff']);
const clip = (v: unknown, n = 64) => (v == null ? null : String(v).replace(/[\u0000-\u001f]/g, '').slice(0, n));

function cookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
async function body(req: IncomingMessage, limit = 2 * 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const c of req) { n += (c as Buffer).length; if (n > limit) throw new HttpError(413, 'リクエストが大きすぎます'); chunks.push(c as Buffer); }
  return Buffer.concat(chunks).toString('utf8');
}
async function json(req: IncomingMessage, limit?: number): Promise<Record<string, unknown>> {
  const t = await body(req, limit);
  try { const v = JSON.parse(t || '{}'); if (typeof v !== 'object' || v === null || Array.isArray(v)) throw 0; return v; } catch { throw new HttpError(400, 'JSONが不正です'); }
}
function send(res: ServerResponse, status: number, data: unknown, headers: Record<string, string> = {}) {
  const b = typeof data === 'string' ? data : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': typeof data === 'string' && headers['Content-Type'] ? headers['Content-Type'] : 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...headers });
  res.end(b);
}
const clientKey = (req: IncomingMessage) => (req.socket.remoteAddress ?? 'unknown');

/** 地点CSVの列（施設の基本情報のみ。営業時間・メニューの構造化データは管理画面で編集） */
const PLACE_CSV_COLS = ['id', 'name', 'kana', 'name_en', 'address', 'phone', 'url', 'summary', 'summary_en', 'lat', 'lng', 'publication_status', 'verified_at', 'version'] as const;
const MENU_CSV_COLS = ['place_id', 'id', 'name', 'food', 'meal', 'price_yen', 'price_checked_at', 'note'] as const;

export function createApp(store: Store, auth: Auth, opts: AppOptions = {}) {
  const now = opts.now ?? (() => new Date());
  const staticRoot = opts.staticDir ? resolve(opts.staticDir) : null;
  const analyticsBucket = new Map<string, { t: number; n: number }>();

  const actorOf = (u: User): Actor => ({ id: u.id, username: u.username });

  function requireUser(req: IncomingMessage): { user: User; csrf: string; sid: string } {
    const sid = cookies(req)[COOKIE];
    const s = auth.session(sid);
    if (!s || !sid) throw new HttpError(401, 'ログインが必要です');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      // CSRF：SameSite=Strict に加えて、セッション固有トークンのヘッダーと Origin を検査
      const tok = req.headers['x-csrf-token'];
      if (tok !== s.csrf) throw new HttpError(403, 'CSRFトークンが不正です');
      const origin = req.headers.origin;
      if (origin && req.headers.host && new URL(origin).host !== req.headers.host) throw new HttpError(403, '不正なオリジンです');
    }
    return { ...s, sid };
  }
  const needRole = (u: User, roles: Role[]) => { if (!roles.includes(u.role)) throw new HttpError(403, 'この操作の権限がありません'); };
  const asEntity = (s: string): Entity => { if (!ENTITIES.includes(s as Entity)) throw new HttpError(404, '不明なデータ種別です'); return s as Entity; };

  function rowOut(r: { data: string; version: number; updated_at: string; deleted_at: string | null; publication_status: string; owner_place_id: string | null }) {
    return { data: JSON.parse(r.data), version: r.version, updated_at: r.updated_at, deleted_at: r.deleted_at, publication_status: r.publication_status };
  }

  /** 保存の共通処理（検証・権限・公開権限・楽観排他・事業者の変更提案） */
  function save(u: User, entity: Entity, id: string, data: Record<string, unknown>, version: number | null): { status: number; out: unknown } {
    const cur = store.get(entity, id);
    const owner = entity === 'places' ? id : entity === 'gifts' ? (data.provider_place_id as string) ?? null : null;
    if (!canEdit(u, entity, owner)) throw new HttpError(403, 'このデータを編集する権限がありません');
    if (cur && entity === 'gifts' && u.role === 'business' && !canEdit(u, entity, cur.owner_place_id)) throw new HttpError(403, 'このデータを編集する権限がありません');
    if (u.role === 'business' && !cur) throw new HttpError(403, '事業者アカウントは新規登録できません。観光協会へ依頼してください');
    const errors = validate(entity, id, data);
    if (errors.length) throw new HttpError(422, '入力内容を確認してください', { errors });
    if (!canPublish(u)) {
      // 公開中データの変更、または公開への変更は承認待ちの提案として保存する
      if ((cur && !cur.deleted_at && cur.publication_status === 'published') || data.publication_status === 'published') {
        if (cur && version !== cur.version) throw new HttpError(409, '他の人が先に更新しました。再読み込みしてください', { current: rowOut(cur) });
        store.db.prepare("UPDATE proposals SET status='superseded' WHERE entity=? AND entity_id=? AND status='pending' AND created_by=?").run(entity, id, u.id);
        const r = store.db.prepare('INSERT INTO proposals (entity, entity_id, base_version, data, created_by) VALUES (?,?,?,?,?)').run(entity, id, cur?.version ?? 0, JSON.stringify(data), u.id);
        store.audit(actorOf(u), 'propose', entity, id, cur?.data ?? null, JSON.stringify(data));
        return { status: 202, out: { proposal_id: Number(r.lastInsertRowid), message: '変更を承認待ちとして送信しました。承認されると公開されます。' } };
      }
    }
    const r = store.put(entity, id, data, actorOf(u), version);
    if (!r.ok) throw new HttpError(409, '他の人が先に更新しました。再読み込みしてください', { current: r.conflict.data ? rowOut(r.conflict) : null });
    return { status: 200, out: rowOut(r.row) };
  }

  function placeCsv(): string {
    const lines = [PLACE_CSV_COLS.join(',')];
    for (const r of store.list('places')) {
      const d = JSON.parse(r.data);
      lines.push(PLACE_CSV_COLS.map((c) => csvSafe(c === 'version' ? r.version : d[c])).join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
  function menuCsv(): string {
    const lines = [MENU_CSV_COLS.join(',')];
    for (const r of store.list('places')) {
      const d = JSON.parse(r.data);
      for (const m of d.menu ?? []) lines.push(MENU_CSV_COLS.map((c) => csvSafe(c === 'place_id' ? d.id : c === 'food' || c === 'meal' ? (m[c] ?? []).join(';') : m[c])).join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  /** CSV取込：プレビューで差分と誤りを返し、確定時は全件を1トランザクションで適用（1件でも失敗すれば全件ロールバック） */
  function importCsv(u: User, kind: 'places' | 'menu', text: string, commit: boolean) {
    const rows = parseCsv(text);
    if (!rows.length) throw new HttpError(422, 'CSVが空です');
    const head = rows[0].map((h) => h.trim());
    const want = kind === 'places' ? PLACE_CSV_COLS : MENU_CSV_COLS;
    const missing = want.filter((c) => c !== 'version' && !head.includes(c));
    if (missing.length) throw new HttpError(422, `列が不足しています: ${missing.join(', ')}`);
    const unq = (s: string) => (s.startsWith("'") && /^'[=+\-@]/.test(s) ? s.slice(1) : s); // 書き出し時の数式エスケープを戻す
    const recs = rows.slice(1).map((r, i) => ({ line: i + 2, v: Object.fromEntries(head.map((h, j) => [h, unq((r[j] ?? '').trim())])) }));
    const changes: { id: string; line: number; changed: string[]; errors: string[]; next?: Record<string, unknown>; version?: number }[] = [];
    if (kind === 'places') {
      for (const { line, v } of recs) {
        const cur = store.get('places', v.id);
        const errors: string[] = [];
        if (!cur || cur.deleted_at) { changes.push({ id: v.id, line, changed: [], errors: ['未登録のIDです（新規登録は管理画面から行ってください）'] }); continue; }
        if (!canEdit(u, 'places', v.id)) { changes.push({ id: v.id, line, changed: [], errors: ['編集権限がありません'] }); continue; }
        if (v.version && Number(v.version) !== cur.version) errors.push(`版が古いです（CSV ${v.version} / 現在 ${cur.version}）。最新を書き出し直してください`);
        const d = JSON.parse(cur.data);
        const next = { ...d };
        const changed: string[] = [];
        for (const c of PLACE_CSV_COLS) {
          if (c === 'id' || c === 'version' || !(c in v)) continue;
          let val: unknown = v[c] === '' ? null : v[c];
          if (c === 'lat' || c === 'lng') val = Number(v[c]);
          if (c === 'name' && val == null) val = '';
          if (JSON.stringify(val) !== JSON.stringify(d[c] ?? null)) { next[c] = val; changed.push(c); }
        }
        if (changed.includes('publication_status') && next.publication_status === 'published' && !canPublish(u)) errors.push('公開への変更権限がありません');
        errors.push(...validate('places', v.id, next));
        changes.push({ id: v.id, line, changed, errors, next, version: cur.version });
      }
    } else {
      const byPlace = new Map<string, typeof recs>();
      for (const r of recs) byPlace.set(r.v.place_id, [...(byPlace.get(r.v.place_id) ?? []), r]);
      for (const [pid, list] of byPlace) {
        const cur = store.get('places', pid);
        if (!cur || cur.deleted_at) { changes.push({ id: pid, line: list[0].line, changed: [], errors: ['未登録の施設IDです'] }); continue; }
        if (!canEdit(u, 'places', pid)) { changes.push({ id: pid, line: list[0].line, changed: [], errors: ['編集権限がありません'] }); continue; }
        const d = JSON.parse(cur.data);
        const errors: string[] = [];
        const menu = list.map(({ v, line }) => {
          const price = v.price_yen === '' ? null : Number(v.price_yen.replace(/[,円]/g, ''));
          if (price != null && !Number.isInteger(price)) errors.push(`${line}行目: 価格は円の整数で入力してください`);
          if (price != null && !v.price_checked_at) errors.push(`${line}行目: 価格を入れる場合は確認日（YYYY-MM-DD）が必要です`);
          const meal = (v.meal ?? '').split(/[;；]/).map((x) => x.trim()).filter(Boolean);
          if (meal.some((x) => !['breakfast', 'lunch', 'dinner', 'cafe'].includes(x))) errors.push(`${line}行目: meal は breakfast;lunch;dinner;cafe`);
          const item: Record<string, unknown> = { id: v.id || `${pid}--${line}`, name: v.name, food: (v.food ?? '').split(/[;；]/).map((x) => x.trim()).filter(Boolean), price_yen: price, price_checked_at: v.price_checked_at || null };
          if (meal.length) item.meal = meal;
          if (v.note) item.note = v.note;
          return item;
        });
        // 既存項目の他の属性は保持し、CSVの列だけを上書きする
        const prevById = new Map(((d.menu ?? []) as Record<string, unknown>[]).map((x) => [x.id, x]));
        const merged = menu.map((x) => { const pv = prevById.get(x.id) ?? {}; const o: Record<string, unknown> = { ...pv, ...x }; if (!x.meal) delete o.meal; if (!x.note) delete o.note; return o; });
        const canon = (arr: Record<string, unknown>[]) => JSON.stringify(arr.map((x) => [x.id, x.name, x.food ?? [], x.meal ?? [], x.price_yen ?? null, x.price_checked_at ?? null, x.note ?? null]));
        const next = { ...d, menu: merged };
        errors.push(...validate('places', pid, next));
        const changed = canon(d.menu ?? []) !== canon(merged) ? ['menu'] : [];
        changes.push({ id: pid, line: list[0].line, changed, errors, next, version: cur.version });
      }
    }
    const errorCount = changes.reduce((n, c) => n + c.errors.length, 0);
    const summary = { kind, rows: recs.length, changed: changes.filter((c) => c.changed.length).length, errors: errorCount, items: changes.map(({ next: _n, ...c }) => c) };
    if (!commit) return { preview: true, ...summary };
    if (errorCount) throw new HttpError(422, '誤りがあるため取り込みませんでした', summary);
    const proposalsOnly = !canPublish(u);
    store.tx(() => {
      for (const c of changes) {
        if (!c.changed.length || !c.next) continue;
        const cur = store.get('places', c.id)!;
        if (proposalsOnly && cur.publication_status === 'published') {
          store.db.prepare('INSERT INTO proposals (entity, entity_id, base_version, data, created_by, note) VALUES (?,?,?,?,?,?)').run('places', c.id, cur.version, JSON.stringify(c.next), u.id, 'CSV取込');
          continue;
        }
        // tx 内なので put の tx を使わず直接更新
        const version = cur.version + 1;
        const b = JSON.stringify({ ...c.next, version });
        if (cur.version !== c.version) throw new HttpError(409, `${c.id} が取込中に更新されました`);
        store.db.prepare('UPDATE content SET data=?, publication_status=?, version=?, updated_at=?, updated_by=? WHERE entity=? AND id=?').run(b, String(c.next.publication_status), version, new Date().toISOString(), u.id, 'places', c.id);
        store.audit(actorOf(u), 'import', 'places', c.id, cur.data, b);
      }
    });
    return { preview: false, ...summary };
  }

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    const p = url.pathname;
    const m = req.method ?? 'GET';

    // ---------- 公開API ----------
    if (p === '/api/health') return send(res, 200, { ok: true, time: now().toISOString() });
    if (p === '/api/public/bundle' && m === 'GET') {
      const b = toPublicBundle(store.assemble(), now());
      const text = JSON.stringify(b);
      const etag = '"' + createHash('sha1').update(text).digest('base64url') + '"';
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, ...SEC_HEADERS }); return res.end(); }
      return send(res, 200, text, { 'Content-Type': 'application/json; charset=utf-8', ETag: etag, 'Cache-Control': 'no-cache' });
    }
    if (p === '/api/analytics' && m === 'POST') {
      const k = clientKey(req), t = Date.now(), b = analyticsBucket.get(k);
      if (b && t - b.t < 60e3 && b.n > 120) return send(res, 429, { error: 'rate limited' });
      analyticsBucket.set(k, b && t - b.t < 60e3 ? { t: b.t, n: b.n + 1 } : { t, n: 1 });
      const d = await json(req, 4096).catch(() => null);
      if (!d || !ANALYTICS_TYPES.has(String(d.type))) return send(res, 204, '');
      // 個人情報・自由入力・位置は保存しない（IDとカテゴリのみ）
      const idish = (v: unknown) => { const s = clip(v); return s && /^[a-z0-9,_\-]{1,64}$/i.test(s) ? s : null; };
      store.addAnalytics({ at: now().toISOString(), type: String(d.type), place_id: idish(d.place_id ?? d.event_id ?? d.gift_id), category: idish(d.category ?? d.kind ?? d.portal ?? d.app ?? d.locale), detail: idish(d.detail ?? d.mode), device: idish(d.device), mode: d.mode === 'kiosk' ? 'kiosk' : 'web' });
      return send(res, 204, '');
    }

    if (!p.startsWith('/api/admin/')) throw new HttpError(404, 'Not found');
    const sub = p.slice('/api/admin/'.length).split('/').map(decodeURIComponent);

    // ---------- 認証 ----------
    if (sub[0] === 'login' && m === 'POST') {
      const d = await json(req, 4096);
      const r = auth.login(String(d.username ?? ''), String(d.password ?? ''), clientKey(req) + '|' + String(d.username ?? '').slice(0, 64));
      if ('error' in r) return send(res, r.retryAfter ? 429 : 401, { error: r.error }, r.retryAfter ? { 'Retry-After': String(r.retryAfter) } : {});
      const secure = opts.secureCookie || req.headers['x-forwarded-proto'] === 'https';
      return send(res, 200, { user: r.user, csrf: r.csrf }, { 'Set-Cookie': `${COOKIE}=${r.sid}; HttpOnly; SameSite=Strict; Path=/api/admin${secure ? '; Secure' : ''}` });
    }
    if (sub[0] === 'logout' && m === 'POST') {
      const sid = cookies(req)[COOKIE];
      if (sid) { const s = auth.session(sid); if (s && req.headers['x-csrf-token'] === s.csrf) auth.logout(sid); }
      return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0` });
    }
    const { user: u, csrf } = requireUser(req);
    const actor = actorOf(u);

    if (sub[0] === 'me' && m === 'GET') return send(res, 200, { user: u, csrf, roles: ROLES, bounds: BOUNDS });
    if (sub[0] === 'password' && m === 'POST') {
      const d = await json(req, 4096);
      if (!auth.checkPassword(u.id, String(d.current ?? ''))) throw new HttpError(403, '現在のパスワードが違います');
      const prob = passwordProblem(d.next); if (prob) throw new HttpError(422, prob);
      auth.setPassword(u.id, String(d.next), false);
      store.audit(actor, 'password', 'users', String(u.id), null, null);
      return send(res, 200, { ok: true });
    }
    if (u.must_change_password && !(sub[0] === 'me')) throw new HttpError(403, '初回ログインのため、パスワードを変更してください', { must_change_password: true });

    // ---------- コンテンツ ----------
    if (sub[0] === 'content') {
      const entity = asEntity(sub[1]);
      const id = sub[2];
      if (!id && m === 'GET') {
        const rows = store.list(entity, { deleted: url.searchParams.get('deleted') === '1' })
          .filter((r) => u.role !== 'business' || (r.owner_place_id && u.place_ids.includes(r.owner_place_id)));
        const pending = store.db.prepare("SELECT entity_id, COUNT(*) AS n FROM proposals WHERE entity = ? AND status = 'pending' GROUP BY entity_id").all(entity) as { entity_id: string; n: number }[];
        const pend = new Map(pending.map((x) => [x.entity_id, x.n]));
        return send(res, 200, { items: rows.map((r) => ({ ...rowOut(r), pending: pend.get(r.id) ?? 0 })) });
      }
      if (!id) throw new HttpError(405, 'Method not allowed');
      if (m === 'GET') {
        const r = store.get(entity, id);
        if (!r) throw new HttpError(404, '見つかりません');
        if (u.role === 'business' && !(r.owner_place_id && u.place_ids.includes(r.owner_place_id))) throw new HttpError(403, '閲覧権限がありません');
        return send(res, 200, rowOut(r));
      }
      if (m === 'PUT') {
        const d = await json(req);
        const data = d.data as Record<string, unknown>;
        if (!data || typeof data !== 'object') throw new HttpError(400, 'data が必要です');
        const version = d.version == null ? null : Number(d.version);
        const { version: _v, ...clean } = data;
        const r = save(u, entity, id, clean, version);
        return send(res, r.status, r.out);
      }
      if (m === 'DELETE') {
        const cur = store.get(entity, id);
        if (!cur) throw new HttpError(404, '見つかりません');
        if (!canEdit(u, entity, cur.owner_place_id) || !canPublish(u)) throw new HttpError(403, '削除の権限がありません');
        const r = store.remove(entity, id, actor, Number(url.searchParams.get('version')));
        if (r === 'conflict') throw new HttpError(409, '他の人が先に更新しました。再読み込みしてください');
        return send(res, 200, { ok: r });
      }
    }

    // ---------- 承認待ち ----------
    if (sub[0] === 'proposals') {
      if (!sub[1] && m === 'GET') {
        const mine = !canPublish(u);
        const rows = store.db.prepare(`SELECT p.*, u.username FROM proposals p LEFT JOIN users u ON u.id = p.created_by WHERE p.status = 'pending' ${mine ? 'AND p.created_by = ?' : ''} ORDER BY p.id DESC`).all(...(mine ? [u.id] : []));
        return send(res, 200, { items: (rows as { data: string }[]).map((r) => ({ ...r, data: JSON.parse(r.data) })) });
      }
      const pid = Number(sub[1]);
      if (m === 'POST' && (sub[2] === 'approve' || sub[2] === 'reject')) {
        if (!canPublish(u)) throw new HttpError(403, '承認の権限がありません');
        const pr = store.db.prepare("SELECT * FROM proposals WHERE id = ? AND status = 'pending'").get(pid) as { entity: Entity; entity_id: string; base_version: number; data: string } | undefined;
        if (!pr) throw new HttpError(404, '承認待ちの提案が見つかりません');
        if (sub[2] === 'approve') {
          const cur = store.get(pr.entity, pr.entity_id);
          if (cur && cur.version !== pr.base_version) throw new HttpError(409, '提案後にデータが更新されています。内容を確認して手動で反映してください');
          const r = store.put(pr.entity, pr.entity_id, JSON.parse(pr.data), actor, cur ? cur.version : null, 'approve');
          if (!r.ok) throw new HttpError(409, '他の人が先に更新しました');
        } else store.audit(actor, 'reject', pr.entity, pr.entity_id, null, null);
        store.db.prepare('UPDATE proposals SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?').run(sub[2] === 'approve' ? 'approved' : 'rejected', new Date().toISOString(), u.id, pid);
        return send(res, 200, { ok: true });
      }
    }

    // ---------- 監査ログ・復元 ----------
    if (sub[0] === 'audit') {
      needRole(u, ['admin', 'staff', 'association', 'editor', 'viewer']);
      if (!sub[1]) return send(res, 200, { items: store.auditList({ entity: url.searchParams.get('entity') ?? undefined, id: url.searchParams.get('id') ?? undefined, limit: Number(url.searchParams.get('limit') ?? 100) }) });
      if (sub[2] === 'restore' && m === 'POST') {
        needRole(u, ['admin', 'staff', 'association']);
        const r = store.restoreFromAudit(Number(sub[1]), actor);
        if (!r) throw new HttpError(422, 'この履歴からは復元できません');
        return send(res, 200, rowOut(r));
      }
      const e = store.auditEntry(Number(sub[1]));
      if (!e) throw new HttpError(404, '見つかりません');
      return send(res, 200, e);
    }

    // ---------- 端末設定 ----------
    if (sub[0] === 'settings' && sub[1] === 'kiosk') {
      if (m === 'GET') return send(res, 200, store.getSetting<KioskSettings>('kiosk'));
      if (m === 'PUT') {
        if (!canEdit(u, 'settings')) throw new HttpError(403, '設定変更の権限がありません');
        const d = await json(req, 16384) as unknown as KioskSettings;
        const errs: string[] = [];
        if (!(d.idle_seconds >= 30 && d.idle_seconds <= 900)) errs.push('idle_seconds: 30〜900秒');
        if (!(d.idle_warning_seconds >= 5 && d.idle_warning_seconds < d.idle_seconds)) errs.push('idle_warning_seconds: 5秒以上・待機時間未満');
        if (!/^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(String(d.public_base_url))) errs.push('public_base_url: http(s) のURL');
        const o = d.origin;
        if (!o || !(o.lng > BOUNDS.w && o.lng < BOUNDS.e && o.lat > BOUNDS.s && o.lat < BOUNDS.n)) errs.push('origin: 範囲外の座標');
        const mix = d.signage_mix ?? {};
        const sum = Object.values(mix).reduce((a: number, b) => a + Number(b), 0);
        if (Object.values(mix).some((v) => !(Number(v) >= 0)) || sum <= 0) errs.push('signage_mix: 0以上の比率');
        if (!['ja', 'en'].includes(d.default_locale)) errs.push('default_locale');
        if (errs.length) throw new HttpError(422, '入力内容を確認してください', { errors: errs });
        const clean: KioskSettings = { location_name: String(d.location_name).slice(0, 80), origin: { lng: Number(o.lng), lat: Number(o.lat), accuracy: o.accuracy === 'field_verified' ? 'field_verified' : 'source_pin', note: String(o.note ?? '').slice(0, 300) }, idle_seconds: Number(d.idle_seconds), idle_warning_seconds: Number(d.idle_warning_seconds), default_locale: d.default_locale, signage_mix: Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, Number(v)])) as KioskSettings['signage_mix'], public_base_url: String(d.public_base_url).replace(/\/+$/, ''), freshness_days: Math.max(7, Math.min(730, Number(d.freshness_days) || 180)) };
        store.setSetting('kiosk', clean, actor);
        return send(res, 200, clean);
      }
    }

    // ---------- 公開プレビュー（指定日時で公開判定） ----------
    if (sub[0] === 'preview' && m === 'GET') {
      const at = url.searchParams.get('at');
      const t = at ? new Date(at) : now();
      if (Number.isNaN(t.getTime())) throw new HttpError(400, '日時が不正です');
      const b = toPublicBundle(store.assemble(), t);
      return send(res, 200, { at: t.toISOString(), counts: { places: b.places.length, events: b.events.length, gifts: b.gifts.length, signage: b.signage.length, alerts: b.alerts.length, restrictions: b.restrictions.length }, ids: { gifts: b.gifts.map((g) => g.id), signage: b.signage.map((s) => s.id), alerts: b.alerts.map((a) => a.id) } });
    }

    // ---------- CSV ----------
    if (sub[0] === 'export' && m === 'GET') {
      const kind = sub[1];
      const text = kind === 'places.csv' ? placeCsv() : kind === 'menu.csv' ? menuCsv() : null;
      if (!text) throw new HttpError(404, '不明な書き出し形式です');
      store.audit(actor, 'export', 'places', kind, null, null);
      return send(res, 200, text, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="shikaoi-${kind}"` });
    }
    if (sub[0] === 'import' && m === 'POST') {
      if (!['admin', 'staff', 'association', 'editor', 'business'].includes(u.role)) throw new HttpError(403, '取込の権限がありません');
      const kind = sub[1] === 'places' ? 'places' : sub[1] === 'menu' ? 'menu' : null;
      if (!kind) throw new HttpError(404, '不明な取込形式です');
      const text = await body(req, 2 * 1024 * 1024);
      return send(res, 200, importCsv(u, kind, text, url.searchParams.get('commit') === '1'));
    }

    // ---------- 分析 ----------
    if (sub[0] === 'analytics' && m === 'GET') {
      needRole(u, ['admin', 'staff', 'association', 'viewer']);
      return send(res, 200, store.analyticsSummary(Math.max(1, Math.min(400, Number(url.searchParams.get('days') ?? 30)))));
    }

    // ---------- ユーザー ----------
    if (sub[0] === 'users') {
      needRole(u, ['admin']);
      if (!sub[1] && m === 'GET') return send(res, 200, { items: auth.listUsers() });
      if (!sub[1] && m === 'POST') {
        const d = await json(req, 8192);
        const username = String(d.username ?? '');
        if (!/^[a-z0-9_.-]{3,64}$/.test(username)) throw new HttpError(422, 'ユーザー名は英小文字・数字・._- で3〜64文字');
        if (!ROLES.includes(d.role as Role)) throw new HttpError(422, '権限が不正です');
        const prob = passwordProblem(d.password); if (prob) throw new HttpError(422, prob);
        try {
          const nu = auth.createUser({ username, display_name: String(d.display_name ?? username).slice(0, 80), role: d.role as Role, place_ids: Array.isArray(d.place_ids) ? d.place_ids.map(String) : [], password: String(d.password) });
          store.audit(actor, 'user_create', 'users', String(nu.id), null, JSON.stringify({ username, role: nu.role, place_ids: nu.place_ids }));
          return send(res, 201, nu);
        } catch { throw new HttpError(409, '同じユーザー名が既にあります'); }
      }
      if (sub[1] && m === 'PUT') {
        const id = Number(sub[1]);
        const d = await json(req, 8192);
        const before = auth.listUsers().find((x) => x.id === id);
        if (!before) throw new HttpError(404, '見つかりません');
        if (id === u.id && (d.role !== undefined && d.role !== 'admin' || d.disabled)) throw new HttpError(422, '自分自身の管理者権限は外せません');
        if (d.role !== undefined && !ROLES.includes(d.role as Role)) throw new HttpError(422, '権限が不正です');
        store.db.prepare('UPDATE users SET display_name = COALESCE(?, display_name), role = COALESCE(?, role), place_ids = COALESCE(?, place_ids), disabled = COALESCE(?, disabled) WHERE id = ?')
          .run(d.display_name == null ? null : String(d.display_name).slice(0, 80), (d.role as string) ?? null, Array.isArray(d.place_ids) ? JSON.stringify(d.place_ids.map(String)) : null, d.disabled == null ? null : d.disabled ? 1 : 0, id);
        if (d.password) { const prob = passwordProblem(d.password); if (prob) throw new HttpError(422, prob); auth.setPassword(id, String(d.password), true); }
        if (d.disabled || d.password || d.role !== undefined) auth.logoutUser(id);
        const after = auth.listUsers().find((x) => x.id === id);
        store.audit(actor, 'user_update', 'users', String(id), JSON.stringify(before), JSON.stringify(after));
        return send(res, 200, after);
      }
    }
    throw new HttpError(404, 'Not found');
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (!staticRoot) { res.writeHead(404, SEC_HEADERS); return res.end('Not found'); }
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';
    const file = normalize(join(staticRoot, rel));
    const inside = file.startsWith(staticRoot + sep);
    let target = inside && existsSync(file) && statSync(file).isFile() ? file : null;
    if (!target && !extname(rel)) target = join(staticRoot, 'index.html'); // SPA フォールバック
    if (!target || !existsSync(target)) { res.writeHead(404, SEC_HEADERS); return res.end('Not found'); }
    const ext = extname(target);
    const name = target.slice(staticRoot.length);
    const cache = name.startsWith(sep + 'assets' + sep) ? 'public, max-age=31536000, immutable' : name === sep + 'admin.html' ? 'no-store' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': cache, ...SEC_HEADERS, ...(name === sep + 'admin.html' ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}) });
    if (req.method === 'HEAD') return res.end();
    createReadStream(target).pipe(res);
  }

  return async function handler(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else if (req.method === 'GET' || req.method === 'HEAD') serveStatic(req, res, url);
      else send(res, 405, { error: 'Method not allowed' });
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message, ...(e.extra ?? {}) });
      console.error('[api] unexpected error', req.method, url.pathname, e instanceof Error ? e.message : e);
      send(res, 500, { error: 'サーバーエラーが発生しました' });
    }
  };
}
