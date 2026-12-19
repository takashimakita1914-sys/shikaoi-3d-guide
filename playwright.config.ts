import { defineConfig, devices } from '@playwright/test';

// 外部タイル（地理院）取得のため、環境にプロキシがあれば使う
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:8790', launchOptions: { args: gl, proxy }, trace: 'off', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run build && node scripts/e2e-server.mjs', url: 'http://127.0.0.1:8790/api/health', timeout: 120_000, reuseExistingServer: false },
  projects: [
    { name: 'tablet-1180', use: { viewport: { width: 1180, height: 820 } } },
    { name: 'tablet-1024', use: { viewport: { width: 1024, height: 768 } }, testMatch: /kiosk\.spec/ },
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'chromium' }, testMatch: /mobile\.spec/ },
  ],
});
