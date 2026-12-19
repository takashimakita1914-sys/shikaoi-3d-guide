import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

const NOW = '2026-12-22T12:30:00%2B09:00';
const PW1 = 'e2e-only-pass-0001';
const PW2 = 'e2e-only-pass-0002';

// 初期管理者の初回パスワード変更（使い捨てDBで1回だけ）
test.beforeAll(async ({ request }) => {
  const r = await request.post('/api/admin/login', { data: { username: 'admin', password: PW1 } });
  if (r.status() === 200) {
    const { csrf } = await r.json();
    expect((await request.post('/api/admin/password', { headers: { 'x-csrf-token': csrf }, data: { current: PW1, next: PW2 } })).status()).toBe(200);
  }
});

async function loginUI(page: Page) {
  await page.goto('/admin');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', PW2);
  await page.click('button:has-text("ログイン")');
  await expect(page.getByTestId('logout')).toBeVisible();
}
async function apiLogin(request: APIRequestContext) {
  const r = await request.post('/api/admin/login', { data: { username: 'admin', password: PW2 } });
  expect(r.status()).toBe(200);
  return (await r.json()).csrf as string;
}

test('未ログインでは管理APIを利用できない', async ({ request }) => {
  expect((await request.get('/api/admin/content/places')).status()).toBe(401);
  expect((await request.put('/api/admin/content/places/country-home-fukei', { data: {} })).status()).toBe(401);
  expect((await request.post('/api/admin/login', { data: { username: 'admin', password: 'wrong-password' } })).status()).toBe(401);
});

test('管理画面で臨時休業を登録すると、再読み込み後も残り案内端末に反映される', async ({ page, context }) => {
  await loginUI(page);
  await page.goto('/admin#/edit/places/country-home-fukei');
  await expect(page.getByRole('heading', { name: 'カントリーホーム風景' })).toBeVisible();
  await page.getByRole('button', { name: '＋ 臨時休業・特別営業を追加' }).click();
  const row = page.locator('.hours-ed table').nth(1).locator('tbody tr').last();
  await row.locator('input[type=date]').nth(0).fill('2026-12-22');
  await row.locator('input[type=date]').nth(1).fill('2026-12-22');
  await row.locator('input:not([type])').last().fill('臨時休業（E2E）');
  await page.getByTestId('save').click();
  await expect(page.locator('.msg.ok')).toContainText('保存しました');
  await page.screenshot({ path: 'docs/screenshots/admin-01-place-edit.png' });
  await page.reload();
  await expect(page.locator('.hours-ed')).toBeVisible();
  await expect(page.locator('.hours-ed input[value="臨時休業（E2E）"]')).toHaveCount(1);

  const kiosk = await context.newPage();
  await kiosk.goto(`/?now=${NOW}#/place/country-home-fukei`);
  await expect(kiosk.getByTestId('place-detail')).toContainText('臨時休業');
  await kiosk.close();

  // 後片付け：履歴から元に戻す
  await page.goto('/admin#/history/places/country-home-fukei');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'この変更前に戻す' }).first().click();
  await expect(page.getByText('復元しました')).toBeVisible();
});

test('コタンの中止を登録すると案内端末で中止と来場を控える案内が出る', async ({ page, request, context }) => {
  const csrf = await apiLogin(request);
  const h = { 'x-csrf-token': csrf };
  const g = await (await request.get('/api/admin/content/events/kotan')).json();
  const data = { ...g.data, editions: g.data.editions.map((x: any) => ({ ...x, status_override: 'cancelled', status_note: '結氷不足のため中止（E2E）' })) };
  const put = await request.put('/api/admin/content/events/kotan', { headers: h, data: { data, version: g.version } });
  expect(put.status()).toBe(200);
  const kiosk = await context.newPage();
  await kiosk.goto(`/?now=${NOW}#/event/kotan`);
  await expect(kiosk.getByTestId('event-status')).toContainText('中止');
  await expect(kiosk.getByTestId('no-entry-notice')).toContainText('中止');
  await kiosk.screenshot({ path: 'docs/screenshots/kiosk-kotan-cancelled.png' });
  const cur = await (await request.get('/api/admin/content/events/kotan')).json();
  await request.put('/api/admin/content/events/kotan', { headers: h, data: { data: g.data, version: cur.version } });
});

test('未確認の通行規制が経路上にあると道案内を止める', async ({ request, page }) => {
  const csrf = await apiLogin(request);
  const h = { 'x-csrf-token': csrf };
  const r = { id: 'e2e-restriction', name: 'E2E 規制（確認中）', geometry: [[143.0950, 43.1874], [143.0975, 43.1874]], buffer_m: 400, modes: ['car', 'walk', 'bike'], direction: 'both', start_at: null, end_at: null, reason: '確認中', source_url: null, verified: false, publication_status: 'published' };
  const put = await request.put('/api/admin/content/restrictions/e2e-restriction', { headers: h, data: { data: r } });
  expect(put.status()).toBe(200);
  await page.goto(`/?now=${NOW}#/route/country-home-fukei`);
  await expect(page.getByTestId('route-failed')).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'docs/screenshots/kiosk-route-restriction.png' });
  const v = (await put.json()).version;
  expect((await request.delete(`/api/admin/content/restrictions/e2e-restriction?version=${v}`, { headers: h })).status()).toBe(200);
});

test('監修前・未公開の返礼品は案内端末に表示しない', async ({ request, page }) => {
  const csrf = await apiLogin(request);
  const h = { 'x-csrf-token': csrf };
  const gift = { id: 'e2e-gift', name: 'E2E返礼品（非公開）', provider_place_id: null, provider_name: 'テスト', description: '', amount_yen: 10000, contents: null, accepting: true, supervision: 'pending', links: [], media: [], source: null, publication_status: 'draft' };
  const put = await request.put('/api/admin/content/gifts/e2e-gift', { headers: h, data: { data: gift } });
  expect(put.status()).toBe(200);
  await page.goto(`/?now=${NOW}#/furusato`);
  await expect(page.getByTestId('furusato')).toBeVisible();
  await expect(page.getByText('E2E返礼品')).toHaveCount(0);
  await request.delete(`/api/admin/content/gifts/e2e-gift?version=${(await put.json()).version}`, { headers: h });
});
