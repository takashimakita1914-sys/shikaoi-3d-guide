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
  await page.locator('[data-lang="en"]').click();
  await expect(page.getByRole('button', { name: 'Find by dish' })).toBeVisible();
  await shot(page, '08-english');
});

test('繁体字・簡体字・韓国語に切り替えられ、施設名・メニュー見出しも訳される', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/yamabe-en`);
  await expect(page.getByTestId('place-detail')).toBeVisible();
  for (const [lang, findByDish, menu, htmlLang] of [['zh-Hant', '依料理搜尋', '菜單', 'zh-Hant'], ['zh-Hans', '按料理搜索', '菜单', 'zh-Hans'], ['ko', '요리로 찾기', '메뉴', 'ko']] as const) {
    await page.getByTestId('lang-toggle').click();
    await page.locator(`[data-lang="${lang}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', htmlLang);
    await expect(page.getByTestId('menu').locator('.section-title')).toContainText(menu);
    await expect(page.locator('nav.nav')).not.toContainText('グルメ');
    void findByDish;
  }
  // 料理名も訳され、日本語の品名を併記する
  await expect(page.getByTestId('menu')).toContainText('야마베 프라이 정식');
  await expect(page.getByTestId('menu')).toContainText('やまべフライ定食');
  await shot(page, '08b-korean-detail');
  await page.goto(`/?now=${NOW}&lang=zh-Hant#/`);
  await expect(page.getByRole('button', { name: /依料理搜尋/ })).toBeVisible();
});

test('施設詳細に許諾済みの写真とメニュー（価格・確認日・出典）が表示される', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/yamabe-en`);
  await expect(page.getByTestId('gallery').locator('img').first()).toBeVisible();
  await expect(page.getByTestId('gallery')).toContainText('写真：鹿追町観光協会');
  const menu = page.getByTestId('menu');
  await expect(menu).toContainText('やまべフライ定食');
  await expect(menu).toContainText('¥1,400');
  await expect(menu).toContainText('確認日 2026-12-19');
  await expect(menu).toContainText('yamabe-en.com');
  await expect(menu.locator('.menu-photo img').first()).toBeVisible();
  await menu.locator('.menu-photo').first().click();
  await expect(page.locator('.lightbox img')).toBeVisible();
  await shot(page, '09-menu-photo');
  await page.locator('.lightbox .btn').click();
  // スマホでメニューを見るQR（施設IDと言語のみ）
  await menu.getByTestId('menu-qr').click();
  await expect(page.getByTestId('qr-url')).toContainText('#/m/yamabe-en?lang=ja&src=qr');
  await page.keyboard.press('Escape');
  // 価格が公式サイトにない店は「価格は店舗へ」と表示する（推測の価格を出さない）
  await page.goto(`/?now=${NOW}#/place/country-papa`);
  await expect(page.getByTestId('menu')).toContainText('価格は店舗へ');
});

test('無操作で待機画面に戻り、検索条件・言語が初期化される', async ({ page }) => {
  // 仮想時計で時間を進める。地図の毎フレーム描画はソフトウェアGLでは重いため、この試験は一覧表示で行う
  await page.clock.install();
  await page.goto(`/?kiosk=1&nosignage=1&nomap=1&now=${NOW}#/food/softcream`);
  await page.getByTestId('lang-toggle').click();
  await page.locator('[data-lang="en"]').click();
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

test('位置調整（管理用 #/pos）：ご指摘のお店を選べ、データは変えずに座標を書き出す', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/pos`);
  await expect(page.getByTestId('pos-editor')).toBeVisible();
  // 全施設（非表示も含む）が並び、反映済みの施設は確認済みとして数える（進み具合は表示中のみ）
  await expect(page.locator('.pos-pick')).toHaveCount(70);
  await expect(page.locator('.pos-row.is-done .pos-pick[data-id="osakaya"]')).toBeVisible();
  await expect(page.getByTestId('pos-progress')).toContainText('確認 61 / 61');
  await expect(page.getByTestId('pos-out')).toHaveValue(/まだ確認した施設はありません/);
  await page.locator('.pos-pick[data-id="senjo-kuzure"]').click();
  await expect(page.locator('.pos-row.is-on')).toContainText('千畳くずれ');
  // 「この位置でOK」で確認済みにし、書き出しに含める
  await page.getByTestId('pos-ok').click();
  await expect(page.getByTestId('pos-out')).toHaveValue(/senjo-kuzure OK/);
  await expect(page.getByTestId('pos-progress')).toContainText('確認 61 / 61');
  // 位置調整中はピンを押しても施設詳細へ移らない
  await expect(page).toHaveURL(/#\/pos$/);
});

test('スポットの管理（#/pos）：非表示にしたスポットは案内画面に出ず、表示に戻せる', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await expect(page.getByTestId('menu')).toBeVisible();
  await page.goto(`/?now=${NOW}#/pos`);
  await expect(page.getByTestId('pos-vis-sum')).toContainText('非表示 9 件');
  const sw = page.locator('[data-testid="pos-vis"][data-id="osakaya"]');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('pos-vis-sum')).toContainText('非表示 10 件');
  await expect(page.getByTestId('pos-out')).toHaveValue(/osakaya 非表示/);
  // 管理画面には残る（表示に戻せる）が、案内画面では見つからない
  await expect(page.locator('.pos-pick[data-id="osakaya"]')).toBeVisible();
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await expect(page.getByTestId('menu')).toHaveCount(0);
  // 再読み込み後も保たれ、表示に戻すと書き出しからも消える
  await page.goto(`/?now=${NOW}#/pos`);
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await sw.click();
  await expect(page.getByTestId('pos-vis-sum')).toContainText('非表示 9 件');
  await expect(page.getByTestId('pos-out')).not.toHaveValue(/osakaya/);
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await expect(page.getByTestId('menu')).toBeVisible();
});

test('利用状況（管理用 #/stats）：この端末で数えた回数を表示し、自由入力は記録しない', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await expect(page.getByTestId('menu')).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('shikaoi.stats') ?? '');
  expect(stored).toContain('p:place_view:osakaya');
  await page.goto(`/?now=${NOW}#/stats`);
  await expect(page.getByTestId('stats')).toBeVisible();
  await page.getByRole('radio', { name: '90日' }).click();
  await expect(page.getByTestId('stats')).toContainText('大阪屋');
});

test('モデルコース：公開済みの3コースを表示し、所要時間と道路経路・経由地QRを出す', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/courses`);
  await expect(page.locator('[data-course]')).toHaveCount(3);
  await expect(page.locator('.badge-draft')).toHaveCount(0);
  await page.locator('[data-course="lake-drive"]').click();
  await expect(page.getByTestId('course-detail')).toContainText('然別湖');
  await expect(page.getByTestId('course-draft')).toHaveCount(0);
  await expect(page.getByTestId('course-total')).toContainText('時間', { timeout: 30_000 });
  await expect(page.locator('.map[data-route="drawn"]')).toHaveCount(1, { timeout: 15_000 });
  await page.waitForTimeout(3500);
  await shot(page, '12-course');
  await page.getByTestId('course-qr').click();
  await expect(page.getByTestId('qr-modal')).toBeVisible();
  const url = await page.getByTestId('qr-url').textContent();
  expect(url).toContain('waypoints=');
});

test('食材で選ぶ：「豚肉なし」で豚肉マークの品を出さず、目安である注意を表示する', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/food/don`);
  const before = Number(await page.getByTestId('result-count').textContent());
  await page.getByTestId('avoid').getByRole('button', { name: '豚肉なし' }).click();
  await expect(page.getByTestId('avoid-note')).toContainText('お店に確認');
  const after = Number(await page.getByTestId('result-count').textContent());
  expect(after).toBeLessThan(before);
  await expect(page.locator('.panel .list')).not.toContainText('豚丼');
  await shot(page, '13-avoid');
});

test('行きたい所リスト：施設を追加してQRでスマホへまとめて送れる', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await page.getByTestId('save-toggle').click();
  await page.goto(`/?now=${NOW}#/place/country-home-fukei`);
  await page.getByTestId('save-toggle').click();
  await expect(page.getByTestId('saved-fab')).toContainText('2');
  await page.getByTestId('saved-fab').click();
  await expect(page.getByTestId('saved-list')).toContainText('大阪屋');
  await expect(page.getByTestId('saved-list')).toContainText('カントリーホーム風景');
  await shot(page, '14-saved');
  await page.getByTestId('saved-qr').click();
  const url = await page.getByTestId('qr-url').textContent();
  expect(url).toContain('#/l/osakaya,country-home-fukei');
});

test('大きい文字：切り替えると右パネルの文字が大きくなる', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/place/osakaya`);
  await page.getByTestId('text-size').click();
  await expect(page.locator('.app')).toHaveClass(/text-big/);
  await expect(page.getByTestId('text-size')).toHaveAttribute('aria-pressed', 'true');
});

test('モデルコース：種類で絞り込め、確認前の追加コースはプレビューだけで表示する', async ({ page }) => {
  // 12月：冬のコース（1〜3月）はまだ季節外として「おすすめの時期」を示す
  await page.goto(`/?now=${NOW}&preview=1#/courses`);
  await expect(page.locator('[data-course]')).toHaveCount(6);
  await expect(page.locator('[data-course="winter-kotan"]')).toContainText('1〜3月');
  // 2月：冬のコースを「今の季節におすすめ」として先頭に
  await page.goto(`/?now=2027-02-10T10:00:00%2B09:00#/courses`);
  await expect(page.locator('[data-course]').first()).toHaveAttribute('data-course', 'winter-kotan');
  await expect(page.getByTestId('in-season')).toHaveCount(1);
  await page.getByRole('button', { name: '家族で', exact: true }).click();
  await expect(page.locator('[data-course]')).toHaveCount(1);
  await page.evaluate(() => localStorage.removeItem('shikaoi.preview'));
});

test('情報の点検（管理用 #/fresh）：店舗確認前のメニューなど要確認の項目を一覧にする', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/fresh`);
  await expect(page.getByTestId('fresh')).toBeVisible();
  await page.getByRole('button', { name: /メニュー店舗確認前/ }).click();
  await expect(page.locator('.fresh-list [data-place="soba-kato"]')).toContainText('メニュー店舗確認前');
});

test('よくある質問：タクシー・バスなどを出典つきで表示する', async ({ page }) => {
  await page.goto(`/?now=${NOW}#/info`);
  await page.locator('[data-faq="taxi"] summary').click();
  await expect(page.locator('[data-faq="taxi"]')).toContainText('0156-66-2525');
  await expect(page.locator('[data-faq="taxi"]')).toContainText('出典');
  await shot(page, '15-faq');
});
