import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import type { Store } from './db.ts';
import { Auth } from './auth.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../src/domain/search.ts';
import type { PublicBundle } from '../src/domain/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** 空のDBに data/seed/bundle.json（出典付きの実データ）と初期管理者を投入する。テスト用fixtureは使わない。 */
export function seedIfEmpty(store: Store, opts: { bundlePath?: string; quiet?: boolean } = {}) {
  const n = (store.db.prepare('SELECT COUNT(*) AS n FROM content').get() as { n: number }).n;
  const users = (store.db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  if (!n) {
    const b = JSON.parse(readFileSync(opts.bundlePath ?? join(ROOT, 'data/seed/bundle.json'), 'utf8')) as PublicBundle;
    store.tx(() => {
      const ins = store.db.prepare('INSERT INTO content (entity,id,data,publication_status,owner_place_id,version) VALUES (?,?,?,?,?,1)');
      const add = (entity: string, items: { id: string; publication_status?: string; provider_place_id?: string | null }[]) => {
        for (const it of items) ins.run(entity, it.id, JSON.stringify({ ...it, version: 1 }), it.publication_status ?? 'published', entity === 'places' ? it.id : entity === 'gifts' ? it.provider_place_id ?? null : null);
      };
      add('places', b.places); add('events', b.events); add('gifts', b.gifts); add('signage', b.signage);
      add('alerts', b.alerts); add('restrictions', b.restrictions); add('food_categories', b.food_categories ?? DEFAULT_FOOD_CATEGORIES);
      store.db.prepare('INSERT INTO settings (key, data) VALUES (?, ?)').run('kiosk', JSON.stringify(b.kiosk));
      store.db.prepare('INSERT INTO settings (key, data) VALUES (?, ?)').run('sources', JSON.stringify(b.sources));
      store.audit(null, 'seed', null, null, null, JSON.stringify({ generated_at: b.generated_at, places: b.places.length }));
    });
    if (!opts.quiet) console.log(`[seed] 初期データを投入しました（施設 ${b.places.length}件）`);
  }
  // モデルコース（後から追加した項目）。既存DBにも未登録なら初期データから入れる
  if (!store.getSetting('courses')) {
    const b = JSON.parse(readFileSync(opts.bundlePath ?? join(ROOT, 'data/seed/bundle.json'), 'utf8')) as PublicBundle;
    if (b.courses?.length) store.db.prepare('INSERT INTO settings (key, data) VALUES (?, ?) ON CONFLICT(key) DO NOTHING').run('courses', JSON.stringify(b.courses));
  }
  if (!users) {
    const auth = new Auth(store);
    const fromEnv = process.env.ADMIN_INITIAL_PASSWORD;
    const pw = fromEnv && fromEnv.length >= 12 ? fromEnv : randomBytes(12).toString('base64url') + '9a';
    auth.createUser({ username: process.env.ADMIN_INITIAL_USERNAME ?? 'admin', display_name: '管理者', role: 'admin', password: pw });
    // 初期パスワードは保存・記録しない。環境変数で与えなかった場合のみ、起動したコンソールに一度だけ表示する。
    if (!opts.quiet) console.log(fromEnv ? '[seed] 初期管理者を作成しました（パスワードは ADMIN_INITIAL_PASSWORD）。初回ログイン時に変更が必要です。'
      : `[seed] 初期管理者 admin を作成しました。初期パスワード（この表示は一度だけ）: ${pw}\n       初回ログイン時に変更が必要です。`);
  }
}

// `npm run db:seed` で直接実行した場合
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { Store } = await import('./db.ts');
  seedIfEmpty(new Store());
}
