import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import type { Store } from './db.ts';

export type Role = 'admin' | 'staff' | 'association' | 'editor' | 'business' | 'viewer';
export const ROLES: Role[] = ['admin', 'staff', 'association', 'editor', 'business', 'viewer'];
export interface User { id: number; username: string; display_name: string; role: Role; place_ids: string[]; disabled: number; must_change_password: number; last_login_at: string | null }

const SESSION_TTL_MS = 8 * 3600e3;     // 最長8時間
const SESSION_IDLE_MS = 30 * 60e3;     // 無操作30分で失効
export const COOKIE = 'sg_admin';

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  const h = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${h.toString('base64')}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [alg, n, salt, hash] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const want = Buffer.from(hash, 'base64');
  const got = scryptSync(pw, Buffer.from(salt, 'base64'), want.length, { N: Number(n), r: 8, p: 1 });
  return timingSafeEqual(want, got);
}
export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string' || pw.length < 12) return 'パスワードは12文字以上にしてください';
  if (pw.length > 200) return 'パスワードが長すぎます';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return '英字と数字を含めてください';
  return null;
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** 権限表：エンティティ×操作 */
const EDIT: Record<Role, string[]> = {
  admin: ['places', 'events', 'gifts', 'signage', 'alerts', 'restrictions', 'food_categories', 'settings', 'users', 'import'],
  staff: ['places', 'events', 'gifts', 'signage', 'alerts', 'restrictions', 'food_categories', 'settings', 'import'],
  association: ['places', 'events', 'signage', 'alerts', 'food_categories'],
  editor: ['places', 'events', 'signage', 'gifts'],
  business: ['places'],
  viewer: [],
};
/** 公開（published）へ変更できるロール。editor/business は review までしか設定できない */
const PUBLISH: Role[] = ['admin', 'staff', 'association'];

export function canEdit(u: User, entity: string, ownerPlaceId?: string | null): boolean {
  if (!EDIT[u.role].includes(entity)) return false;
  if (u.role === 'business') return !!ownerPlaceId && u.place_ids.includes(ownerPlaceId);
  return true;
}
export const canPublish = (u: User) => PUBLISH.includes(u.role);
export const canRead = (u: User) => !u.disabled;

export class Auth {
  private store: Store;
  constructor(store: Store) { this.store = store; }
  private fails = new Map<string, { n: number; until: number; first: number }>();

  /** ログイン試行制限：同一キー（IP+ユーザー名）で15分に5回失敗で15分ロック */
  limited(key: string): number {
    const f = this.fails.get(key);
    if (f && f.until > Date.now()) return Math.ceil((f.until - Date.now()) / 1000);
    return 0;
  }
  private fail(key: string) {
    const now = Date.now();
    const f = this.fails.get(key);
    const cur = f && now - f.first < 15 * 60e3 ? f : { n: 0, until: 0, first: now };
    cur.n++;
    if (cur.n >= 5) cur.until = now + 15 * 60e3;
    this.fails.set(key, cur);
  }

  login(username: string, password: string, key: string): { sid: string; csrf: string; user: User } | { error: string; retryAfter?: number } {
    const wait = this.limited(key);
    if (wait) return { error: 'ログイン試行が多すぎます。しばらく待ってから再試行してください', retryAfter: wait };
    const row = this.store.db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).slice(0, 64)) as (User & { password_hash: string }) | undefined;
    // ユーザーが存在しなくても同じ計算量にする
    const ok = row ? verifyPassword(String(password), row.password_hash) : (verifyPassword(String(password), hashPassword('x'.repeat(12))), false);
    if (!row || !ok || row.disabled) { this.fail(key); this.store.audit(null, 'login_failed', 'users', String(username).slice(0, 64), null, null); return { error: 'ユーザー名またはパスワードが違います' }; }
    this.fails.delete(key);
    const sid = randomBytes(32).toString('base64url');
    const csrf = randomBytes(24).toString('base64url');
    const now = Date.now();
    this.store.db.prepare('DELETE FROM sessions WHERE expires_at < ? OR last_seen < ?').run(now, now - SESSION_IDLE_MS);
    this.store.db.prepare('INSERT INTO sessions (id_hash, user_id, csrf, created_at, last_seen, expires_at) VALUES (?,?,?,?,?,?)').run(sha(sid), row.id, csrf, now, now, now + SESSION_TTL_MS);
    this.store.db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
    this.store.audit({ id: row.id, username: row.username }, 'login', 'users', String(row.id), null, null);
    return { sid, csrf, user: this.publicUser(row) };
  }

  session(sid: string | undefined): { user: User; csrf: string } | null {
    if (!sid) return null;
    const now = Date.now();
    const s = this.store.db.prepare('SELECT * FROM sessions WHERE id_hash = ?').get(sha(sid)) as { user_id: number; csrf: string; last_seen: number; expires_at: number } | undefined;
    if (!s || s.expires_at < now || s.last_seen < now - SESSION_IDLE_MS) { if (s) this.logout(sid); return null; }
    const u = this.store.db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id) as (User & { password_hash: string }) | undefined;
    if (!u || u.disabled) return null;
    if (now - s.last_seen > 30e3) this.store.db.prepare('UPDATE sessions SET last_seen = ? WHERE id_hash = ?').run(now, sha(sid));
    return { user: this.publicUser(u), csrf: s.csrf };
  }
  logout(sid: string) { this.store.db.prepare('DELETE FROM sessions WHERE id_hash = ?').run(sha(sid)); }
  logoutUser(userId: number) { this.store.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId); }

  publicUser(r: User & { password_hash?: string; place_ids: string[] | string }): User {
    return { id: r.id, username: r.username, display_name: r.display_name, role: r.role, place_ids: typeof r.place_ids === 'string' ? JSON.parse(r.place_ids) : r.place_ids, disabled: r.disabled, must_change_password: r.must_change_password, last_login_at: r.last_login_at };
  }
  listUsers(): User[] { return (this.store.db.prepare('SELECT * FROM users ORDER BY id').all() as unknown as User[]).map((u) => this.publicUser(u)); }

  createUser(u: { username: string; display_name: string; role: Role; place_ids?: string[]; password: string }) {
    this.store.db.prepare('INSERT INTO users (username, display_name, password_hash, role, place_ids) VALUES (?,?,?,?,?)')
      .run(u.username, u.display_name, hashPassword(u.password), u.role, JSON.stringify(u.place_ids ?? []));
    return this.publicUser(this.store.db.prepare('SELECT * FROM users WHERE username = ?').get(u.username) as unknown as User);
  }
  setPassword(userId: number, pw: string, mustChange: boolean) {
    this.store.db.prepare('UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?').run(hashPassword(pw), mustChange ? 1 : 0, userId);
  }
  checkPassword(userId: number, pw: string): boolean {
    const r = this.store.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string } | undefined;
    return !!r && verifyPassword(pw, r.password_hash);
  }
}
