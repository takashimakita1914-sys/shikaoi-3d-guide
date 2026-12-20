import { test, expect } from '@playwright/test';

test('QRのURLをスマートフォンで開くと目的地が復元される', async ({ page }) => {
  await page.goto('/#/go?to=country-home-fukei&mode=car&lang=ja&src=qr');
  await expect(page.getByTestId('mobile-go')).toBeVisible();
  await expect(page.getByTestId('mobile-dest')).toContainText('カントリーホーム風景');
  const href = await page.getByTestId('open-gmaps').getAttribute('href');
  expect(href).toContain('destination=43.18715%2C143.096222');
  await page.screenshot({ path: 'docs/screenshots/phone-01-mobile-go.png' });
});

test('不正な目的地IDは受け付けない', async ({ page }) => {
  await page.goto('/#/go?to=%3Cscript%3E&mode=car');
  await expect(page.getByTestId('mobile-dest')).toHaveCount(0);
});

test('店舗のQRからスマホ用メニューを開くと、端末の言語で表示され日本語の品名も併記される', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('/#/m/country-papa?src=qr');
  await expect(page.getByTestId('mobile-menu')).toBeVisible();
  await expect(page.locator('.mm-langs [data-lang="ko"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('mm-draft')).toBeVisible();
  await expect(page.locator('.mm-item[data-item="country-papa--omurice"]')).toContainText('오므라이스');
  await expect(page.locator('.mm-item[data-item="country-papa--omurice"]')).toContainText('オムライス');
  // 地図は読み込まない
  await expect(page.locator('.maplibregl-canvas')).toHaveCount(0);
  // 言語を切り替え、お店の人に見せる画面を出す
  await page.locator('.mm-langs [data-lang="zh-Hant"]').click();
  await expect(page.locator('.mm-item[data-item="country-papa--omurice"]')).toContainText('蛋包飯');
  await page.locator('.mm-item[data-item="country-papa--omurice"]').click();
  await expect(page.getByTestId('mm-staff')).toContainText('この料理をお願いします。');
  await expect(page.getByTestId('mm-staff')).toContainText('オムライス');
  await page.screenshot({ path: 'docs/screenshots/phone-02-menu-staff.png' });
  await ctx.close();
});

test('スマホ用メニューは不正な施設IDでは表示しない', async ({ page }) => {
  await page.goto('/#/m/%3Cscript%3E?lang=en');
  await expect(page.getByTestId('mobile-menu')).toBeVisible();
  await expect(page.locator('.mm-item')).toHaveCount(0);
});

test('お店に置くタブレット（?kiosk=1&shop=）：そのお店の多言語メニューだけを表示し、食材マークと注意書きを出す', async ({ page }) => {
  await page.goto('/?kiosk=1&shop=soba-kato');
  await expect(page.getByTestId('shop-kiosk')).toBeVisible();
  await expect(page.getByTestId('mobile-menu')).toBeVisible();
  await expect(page.getByTestId('signage')).toHaveCount(0);
  await expect(page.locator('.maplibregl-map')).toHaveCount(0);
  await expect(page.getByTestId('mm-marks-note')).toBeVisible();
  await expect(page.getByTestId('mm-menu-draft')).toBeVisible();
  await expect(page.locator('.mm-item').filter({ hasText: 'かしわ' }).first().locator('.mark-soba')).toBeVisible();
  await page.locator('.mm-langs [data-lang="ko"]').click();
  await expect(page.locator('.mm-langs [data-lang="ko"]')).toHaveAttribute('aria-checked', 'true');
});

test('行きたい所リストのQRをスマホで開くと、各施設の道案内とメニューに進める', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('/#/l/osakaya,country-home-fukei,%3Cbad%3E?lang=en&src=qr');
  await expect(page.getByTestId('mobile-list')).toBeVisible();
  await expect(page.locator('.ml-item')).toHaveCount(2);
  await expect(page.locator('.ml-item[data-place="osakaya"]')).toContainText('大阪屋');
  expect(await page.getByTestId('list-all').getAttribute('href')).toContain('waypoints=');
  await page.screenshot({ path: 'docs/screenshots/phone-03-list.png' });
  await ctx.close();
});
