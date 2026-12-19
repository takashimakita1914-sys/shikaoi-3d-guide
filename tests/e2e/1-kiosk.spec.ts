import { test, expect, type Page } from '@playwright/test';

// 日時を固定（2026-12-22 火曜 12:30 JST）。営業判定・季節表示を再現可能にする
const NOW = '2026-12-22T12:30:00%2B09:00';
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/${test.info().project.name}-${name}.png` });

test('待機画面→料理→ソフトクリーム→店舗→道案内→QR', async ({ page }) => {
  await page.goto(`/?kiosk=1&now=${NOW}`);
  await expect(page.getByTestId('signage')).toBeVisible();
  await page.waitForTimeout(2500);
  await shot(page, '01-signage');
  await page.getByTestId('signage').click({ position: { x: 600, y: 120 } });
  await page.getByRole('button', { name: '食べたい料理から探す' }).click();
  await page.locator('[data-food="softcream"]').click();
  await expect(page.getByTestId('result-count')).not.toHaveText('0');
  await shot(page, '02-results');
  await page.locator('[data-place="country-home-fukei"]').click();
  await expect(page.getByTestId('place-detail')).toContainText('カントリーホーム風景');
  await expect(page.getByTestId('place-detail')).toContainText('出典');
  await shot(page, '03-detail');
  await page.getByTestId('go-here').click();
  await expect(page.getByTestId('route-summary')).toContainText('分', { timeout: 30_000 });
  await expect(page.getByTestId('route-panel')).toContainText('道路');
  // 待機画面の周回演出中に地図の load が来なくても、経路線が地図に描かれること（回帰防止）
  await expect(page.locator('.map[data-route="drawn"]')).toHaveCount(1, { timeout: 15_000 });
  await page.waitForTimeout(3500); // カメラ移動の完了を待って撮影
  await shot(page, '04-route');
  await page.getByTestId('send-to-phone').click();
  await expect(page.getByTestId('qr-modal')).toBeVisible();
  const url = await page.getByTestId('qr-url').textContent();
  expect(url).toContain('#/go?to=country-home-fukei');
  expect(url).not.toMatch(/token|key=|session/i);
  await shot(page, '05-qr');
});

test('0件のとき条件を外す提案から結果に戻れる', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/food/softcream`);
  await page.getByRole('button', { name: '予算1,000円以内', exact: true }).click();
  await expect(page.getByTestId('no-results')).toBeVisible();
  await expect(page.getByText('未確認は「対応」とみなしません')).toBeVisible();
  await page.getByTestId('no-results').getByRole('button').first().click();
  await expect(page.getByTestId('result-count')).not.toHaveText('0');
});

test('施設詳細から戻っても絞り込み条件が保たれる', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/food/softcream`);
  await page.getByRole('button', { name: 'テイクアウト', exact: true }).click();
  const chip = page.getByRole('button', { name: 'テイクアウト', exact: true });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'テイクアウト', exact: true }).click();
  await page.locator('[data-place]').first().click();
  await expect(page.getByTestId('place-detail')).toBeVisible();
  await page.getByRole('button', { name: '戻る' }).first().click();
  await expect(page.getByTestId('result-count')).toBeVisible();
  await page.getByRole('button', { name: 'ランチ', exact: true }).click();
  await page.locator('[data-place]').first().click();
  await page.getByRole('button', { name: '戻る' }).first().click();
  await expect(page.getByRole('button', { name: 'ランチ', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('福原山荘は公開期間外に来場を促さない', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/event/fukuhara-sanso`);
  await expect(page.getByTestId('event-detail')).toBeVisible();
  await expect(page.getByTestId('no-entry-notice')).toContainText('期間外');
  await shot(page, '06-fukuhara');
});

test('しかりべつ湖コタンは日程未発表を明示する', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/event/kotan`);
  await expect(page.getByTestId('event-detail')).toContainText('例年');
  await shot(page, '07-kotan');
});

test('英語表示に切り替えられる', async ({ page }) => {
  await page.goto(`/?now=${NOW}`);
  await page.getByTestId('lang-toggle').click();
  await expect(page.getByRole('button', { name: 'Find by dish' })).toBeVisible();
  await shot(page, '08-english');
});

test('無操作で待機画面に戻り、検索条件・言語が初期化される', async ({ page }) => {
  // 仮想時計で時間を進める。地図の毎フレーム描画はソフトウェアGLでは重いため、この試験は一覧表示で行う
  await page.clock.install();
  await page.goto(`/?kiosk=1&nosignage=1&nomap=1&now=${NOW}#/food/softcream`);
  await page.getByTestId('lang-toggle').click();
  await page.getByRole('button', { name: 'Lunch', exact: true }).click();
  await page.clock.runFor(80_000);
  await expect(page.getByTestId('idle-warning')).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(page.getByTestId('signage')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#/');
  await page.getByTestId('signage').click({ position: { x: 600, y: 120 } });
  await expect(page.getByRole('button', { name: '食べたい料理から探す' })).toBeVisible();
  await page.goto(page.url().replace(/#.*$/, '') + '#/food/softcream');
  await expect(page.getByRole('button', { name: 'ランチ', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('3D地図が使えない場合は一覧表示で案内を続けられる', async ({ page }) => {
  await page.goto(`/?nomap=1&now=${NOW}`);
  await expect(page.getByTestId('map-fallback')).toBeVisible();
  await page.getByRole('button', { name: '食べたい料理から探す' }).click();
  await page.locator('[data-food="soba"]').click();
  await expect(page.getByTestId('result-count')).not.toHaveText('0');
});

test('APIに接続できなくても同梱データで表示する', async ({ page }) => {
  await page.route('**/api/public/bundle', (r) => r.abort());
  await page.goto(`/?now=${NOW}`);
  await expect(page.getByRole('button', { name: '食べたい料理から探す' })).toBeVisible();
});
