// E2E 用：使い捨てDB（テスト専用の一時ファイル）で本番ビルド＋APIを起動する
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'sg-e2e-'));
const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.ts'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.E2E_PORT ?? '8790', DB_PATH: join(dir, 'e2e.sqlite'), ADMIN_INITIAL_PASSWORD: 'e2e-only-pass-0001', STATIC_DIR: 'dist' },
});
const stop = () => { p.kill('SIGTERM'); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
p.on('exit', (c) => process.exit(c ?? 0));
