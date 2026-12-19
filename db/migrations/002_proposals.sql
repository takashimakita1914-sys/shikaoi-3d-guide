-- 公開権限のないアカウント（事業者・編集者）による公開中データの変更提案。
-- 承認されるまで公開データは変わらない。
CREATE TABLE IF NOT EXISTS proposals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entity      TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  base_version INTEGER NOT NULL,
  data        TEXT NOT NULL CHECK (json_valid(data)),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','superseded')),
  note        TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_by  INTEGER,
  decided_at  TEXT,
  decided_by  INTEGER
);
CREATE INDEX IF NOT EXISTS idx_proposals ON proposals (status, entity, entity_id);
