import { test, expect } from '@playwright/test';

test('QRのURLをスマートフォンで開くと目的地が復元される', async ({ page }) => {
  await page.goto('/#/go?to=country-home-fukei&mode=car&lang=ja&src=qr');
  await expect(page.getByTestId('mobile-go')).toBeVisible();
  await expect(page.getByTestId('mobile-dest')).toContainText('カントリーホーム風景');
  const href = await page.getByTestId('open-gmaps').getAttribute('href');
  expect(href).toContain('destination=43.18739');
  await page.screenshot({ path: 'docs/screenshots/phone-01-mobile-go.png' });
});

test('不正な目的地IDは受け付けない', async ({ page }) => {
  await page.goto('/#/go?to=%3Cscript%3E&mode=car');
  await expect(page.getByTestId('mobile-dest')).toHaveCount(0);
});
