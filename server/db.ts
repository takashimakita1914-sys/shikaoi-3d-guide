import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PublicBundle, KioskSettings } from '../src/domain/types.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../src/domain/search.ts';
import { ENTITIES, type Entity } from './validate.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export type Row = { entity: Entity; id: string; data: string; publication_status: string; owner_place_id: string | null; version: number; created_at: string; updated_at: string; updated_by: number | null; deleted_at: string | null };
export type Actor = { id: number; username: string } | null;

export class Store {
  db: DatabaseSync;
  constructor(path = process.env.DB_PATH ?? join(ROOT, 'data/runtime/shikaoi.sqlite')) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
    this.migrate();
  }

  migrate() {
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    const done = new Set((this.db.prepare('SELECT name FROM schema_migrations').all() as { name: string }[]).map((r) => r.name));
    const dir = join(ROOT, 'db/migrations');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      this.tx(() => {
        this.db.exec(readFileSync(join(dir, f), 'utf8'));
        this.db.prepare('INSERT INTO schema_migrations VALUES (?, ?)').run(f, new Date().toISOString());
      });
    }
  }

  tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  // ---- content ----
  list(entity: Entity, opts: { deleted?: boolean } = {}): Row[] {
    return this.db.prepare(`SELECT * FROM content WHERE entity = ? ${opts.deleted ? '' : 'AND deleted_at IS NULL'} ORDER BY id`).all(entity) as Row[];
  }
  get(entity: Entity, id: string): Row | undefined {
    return this.db.prepare('SELECT * FROM content WHERE entity = ? AND id = ?').get(entity, id) as Row | undefined;
  }

  /** 楽観的排他：expectedVersion が現在版と一致しなければ conflict */
  put(entity: Entity, id: string, data: Record<string, unknown>, actor: Actor, expectedVersion: number | null, action = 'update'): { ok: true; row: Row } | { ok: false; conflict: Row } {
    return this.tx(() => {
      const cur = this.get(entity, id);
      if (cur && !cur.deleted_at && expectedVersion !== cur.version) return { ok: false as const, conflict: cur };
      if (!cur && expectedVersion != null) return { ok: false as const, conflict: { version: 0 } as Row };
      const version = (cur?.version ?? 0) + 1;
      const body = JSON.stringify({ ...data, version });
      const status = String(data.publication_status ?? 'draft');
      const owner = entity === 'places' ? id : entity === 'gifts' ? (data.provider_place_id as string | null) ?? null : null;
      const now = new Date().toISOString();
      if (cur) {
        this.db.prepare('UPDATE content SET data=?, publication_status=?, owner_place_id=?, version=?, updated_at=?, updated_by=?, deleted_at=NULL WHERE entity=? AND id=?')
          .run(body, status, owner, version, now, actor?.id ?? null, entity, id);
      } else {
        this.db.prepare('INSERT INTO content (entity,id,data,publication_status,owner_place_id,version,created_at,updated_at,updated_by) VALUES (?,?,?,?,?,?,?,?,?)')
          .run(entity, id, body, status, owner, version, now, now, actor?.id ?? null);
      }
      this.audit(actor, cur ? action : 'create', entity, id, cur?.data ?? null, body);
      return { ok: true as const, row: this.get(entity, id)! };
    });
  }

  /** 論理削除（データは残し、監査ログから復元可能） */
  remove(entity: Entity, id: string, actor: Actor, expectedVersion: number): boolean | 'conflict' {
    return this.tx(() => {
      const cur = this.get(entity, id);
      if (!cur || cur.deleted_at) return false;
      if (cur.version !== expectedVersion) return 'conflict' as const;
      this.db.prepare('UPDATE content SET deleted_at=?, updated_by=? WHERE entity=? AND id=?').run(new Date().toISOString(), actor?.id ?? null, entity, id);
      this.audit(actor, 'delete', entity, id, cur.data, null);
      return true;
    });
  }

  /** 監査ログの before/after から版を復元（新しい版として保存） */
  restoreFromAudit(auditId: number, actor: Actor): Row | null {
    const a = this.db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(auditId) as { entity: Entity; entity_id: string; before: string | null; after: string | null } | undefined;
    if (!a || !ENTITIES.includes(a.entity)) return null;
    const snap = a.after ?? a.before;
    if (!snap) return null;
    const data = JSON.parse(snap);
    const cur = this.get(a.entity, a.entity_id);
    const r = this.put(a.entity, a.entity_id, data, actor, cur && !cur.deleted_at ? cur.version : null, 'restore');
    return r.ok ? r.row : null;
  }

  audit(actor: Actor, action: string, entity: string | null, entityId: string | null, before: string | null, after: string | null) {
    this.db.prepare('INSERT INTO audit_logs (user_id, username, action, entity, entity_id, before, after) VALUES (?,?,?,?,?,?,?)')
      .run(actor?.id ?? null, actor?.username ?? 'system', action, entity, entityId, before, after);
  }
  auditList(q: { entity?: string; id?: string; limit?: number }) {
    const where: string[] = [], args: (string | number)[] = [];
    if (q.entity) { where.push('entity = ?'); args.push(q.entity); }
    if (q.id) { where.push('entity_id = ?'); args.push(q.id); }
    args.push(Math.min(q.limit ?? 100, 500));
    return this.db.prepare(`SELECT id, at, username, action, entity, entity_id, before IS NOT NULL AS has_before, after IS NOT NULL AS has_after FROM audit_logs ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`).all(...args);
  }
  auditEntry(id: number) { return this.db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(id); }

  // ---- settings ----
  getSetting<T>(key: string): T | null {
    const r = this.db.prepare('SELECT data FROM settings WHERE key = ?').get(key) as { data: string } | undefined;
    return r ? (JSON.parse(r.data) as T) : null;
  }
  setSetting(key: string, data: unknown, actor: Actor) {
    const before = this.db.prepare('SELECT data FROM settings WHERE key = ?').get(key) as { data: string } | undefined;
    const body = JSON.stringify(data);
    this.db.prepare('INSERT INTO settings (key, data, updated_at, updated_by) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at, updated_by=excluded.updated_by')
      .run(key, body, new Date().toISOString(), actor?.id ?? null);
    this.audit(actor, 'settings', 'settings', key, before?.data ?? null, body);
  }

  /** DB全体を PublicBundle 形式に組み立てる（公開フィルタ前） */
  assemble(): PublicBundle {
    const all = <T>(e: Entity) => this.list(e).map((r) => JSON.parse(r.data) as T);
    const fc = all<PublicBundle['food_categories'][number]>('food_categories');
    const lastUpdate = (this.db.prepare('SELECT MAX(updated_at) AS t FROM content').get() as { t: string | null }).t;
    return {
      generated_at: lastUpdate ?? new Date().toISOString(),
      data_version: (this.db.prepare('SELECT COUNT(*) AS n FROM audit_logs').get() as { n: number }).n,
      places: all('places'),
      food_categories: fc.length ? fc : DEFAULT_FOOD_CATEGORIES,
      events: all('events'),
      gifts: all('gifts'),
      signage: all('signage'),
      alerts: all('alerts'),
      restrictions: all('restrictions'),
      kiosk: this.getSetting<KioskSettings>('kiosk')!,
      sources: this.getSetting<PublicBundle['sources']>('sources') ?? [],
      courses: this.getSetting<NonNullable<PublicBundle['courses']>>('courses') ?? [],
      faq: this.getSetting<NonNullable<PublicBundle['faq']>>('faq') ?? [],
    };
  }

  // ---- analytics ----
  addAnalytics(e: { at: string; type: string; place_id?: string | null; category?: string | null; detail?: string | null; device?: string | null; mode?: string | null }) {
    this.db.prepare('INSERT INTO analytics_events (at,type,place_id,category,detail,device,mode) VALUES (?,?,?,?,?,?,?)')
      .run(e.at, e.type, e.place_id ?? null, e.category ?? null, e.detail ?? null, e.device ?? null, e.mode ?? null);
  }
  analyticsSummary(days: number) {
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const q = (sql: string) => this.db.prepare(sql).all(since);
    return {
      since,
      by_type: q('SELECT type, COUNT(*) AS n FROM analytics_events WHERE at >= ? GROUP BY type ORDER BY n DESC'),
      top_places: q("SELECT place_id, COUNT(*) AS n FROM analytics_events WHERE at >= ? AND place_id IS NOT NULL AND type IN ('place_view','route_generated','qr_shown','qr_access') GROUP BY place_id ORDER BY n DESC LIMIT 20"),
      top_categories: q("SELECT category, COUNT(*) AS n FROM analytics_events WHERE at >= ? AND category IS NOT NULL GROUP BY category ORDER BY n DESC LIMIT 20"),
      zero_results: q("SELECT detail, COUNT(*) AS n FROM analytics_events WHERE at >= ? AND type = 'search_zero' GROUP BY detail ORDER BY n DESC LIMIT 20"),
      by_hour: q("SELECT CAST(strftime('%H', at, '+9 hours') AS INTEGER) AS hour, COUNT(*) AS n FROM analytics_events WHERE at >= ? AND type = 'session_start' GROUP BY hour ORDER BY hour"),
      by_day: q("SELECT date(at, '+9 hours') AS day, COUNT(*) AS n FROM analytics_events WHERE at >= ? AND type = 'session_start' GROUP BY day ORDER BY day"),
    };
  }
  pruneAnalytics(keepDays = 400) {
    this.db.prepare('DELETE FROM analytics_events WHERE at < ?').run(new Date(Date.now() - keepDays * 864e5).toISOString());
  }
}
