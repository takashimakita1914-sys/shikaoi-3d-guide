// データベース（SQLite）のオンラインバックアップ。サービスを止めずに一貫したコピーを作る。
// 使い方：node --disable-warning=ExperimentalWarning scripts/backup-db.mjs [バックアップ先フォルダ] [--keep=30]
//   DB_PATH（既定 data/runtime/shikaoi.sqlite）を <先>/shikaoi-YYYYMMDD-HHMM.sqlite にコピーし、古いものは keep 世代を残して削除する。
import { DatabaseSync, backup } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const src = process.env.DB_PATH ?? 'data/runtime/shikaoi.sqlite';
const dir = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? 'data/backup';
const keep = Number(process.argv.find((a) => a.startsWith('--keep='))?.slice(7) ?? 30);
if (!fs.existsSync(src)) { console.error(`データベースがありません：${src}`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const out = path.join(dir, `shikaoi-${stamp}.sqlite`);
const db = new DatabaseSync(src, { readOnly: true });
await backup(db, out);
db.close();
// 取れたコピーが壊れていないか確認
const chk = new DatabaseSync(out, { readOnly: true });
const ok = chk.prepare('PRAGMA integrity_check').get();
const n = chk.prepare('SELECT COUNT(*) AS n FROM content').get().n;
chk.close();
if (Object.values(ok)[0] !== 'ok') { console.error(`バックアップの検査に失敗：${out}`); process.exit(1); }
const old = fs.readdirSync(dir).filter((f) => /^shikaoi-\d{8}-\d{4}\.sqlite$/.test(f)).sort().slice(0, -keep);
for (const f of old) fs.unlinkSync(path.join(dir, f));
console.log(`バックアップ：${out}（データ ${n}件、古いもの ${old.length}件を削除）`);
