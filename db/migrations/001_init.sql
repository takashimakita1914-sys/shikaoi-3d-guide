-- SHIKAOI 3D GUIDE 初期スキーマ（SQLite / node:sqlite）
-- コンテンツは「エンティティ種別ごとの文書テーブル」に JSON で保持し、公開状態・更新日時・版を列で持つ。
-- 本番で PostgreSQL/PostGIS へ移行する場合は docs/ARCHITECTURE.md の対応表を参照。

CREATE TABLE IF NOT EXISTS content (
  entity       TEXT NOT NULL CHECK (entity IN ('places','events','gifts','signage','alerts','restrictions','food_categories')),
  id           TEXT NOT NULL CHECK (length(id) BETWEEN 1 AND 64),
  data         TEXT NOT NULL CHECK (json_valid(data)),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft','review','published','archived')),
  owner_place_id TEXT,              -- 事業者アカウントの担当範囲判定用
  version      INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by   INTEGER,
  deleted_at   TEXT,                -- 論理削除
  PRIMARY KEY (entity, id)
);
CREATE INDEX IF NOT EXISTS idx_content_pub ON content (entity, publication_status, deleted_at);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  data       TEXT NOT NULL CHECK (json_valid(data)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by INTEGER
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE CHECK (length(username) BETWEEN 3 AND 64),
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','staff','association','editor','business','viewer')),
  place_ids     TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(place_ids)), -- 事業者が編集できる施設
  disabled      INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id_hash    TEXT PRIMARY KEY,         -- セッションIDのSHA-256（生IDは保存しない）
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  user_id   INTEGER,
  username  TEXT,
  action    TEXT NOT NULL,            -- create/update/publish/archive/restore/import/login/settings/user
  entity    TEXT,
  entity_id TEXT,
  before    TEXT,
  after     TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity, entity_id, at);

CREATE TABLE IF NOT EXISTS analytics_events (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  at       TEXT NOT NULL,
  type     TEXT NOT NULL,
  place_id TEXT,
  category TEXT,
  detail   TEXT,
  device   TEXT,
  mode     TEXT
);
CREATE INDEX IF NOT EXISTS idx_analytics ON analytics_events (type, at);

CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
