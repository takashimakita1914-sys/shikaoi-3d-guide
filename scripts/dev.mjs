// API サーバーと Vite を同時に起動する（Ctrl+C で両方終了）
import { spawn } from 'node:child_process';
const procs = [
  spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--watch-path=server', 'server/index.ts'], { stdio: 'inherit' }),
  spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite'], { stdio: 'inherit' }),
];
const stop = () => { for (const p of procs) p.kill('SIGTERM'); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (c) => { if (c) { console.error('[dev] process exited', c); stop(); } });
