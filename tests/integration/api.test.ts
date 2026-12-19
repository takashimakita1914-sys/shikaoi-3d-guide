import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../../server/db.ts';
import { Auth } from '../../server/auth.ts';
import { createApp } from '../../server/app.ts';
import { seedIfEmpty } from '../../server/seed.ts';

// 実データの seed を一時DBに投入して検証する（本番DBには触れない）
let dir: string, server: Server, base: string, store: Store, auth: Auth;
const ADMIN_PW = 'test-admin-pass-1234';

async function login(username: string, password: string) {
  const r = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  const j = await r.json();
  const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
  return { status: r.status, cookie, csrf: j.csrf as string, j };
}
function client(s: { cookie: string; csrf: string }) {
  return async (method: string, path: string, body?: unknown, raw?: string) => {
    const r = await fetch(base + path, { method, headers: { cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': raw ? 'text/csv' : 'application/json' }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
    const t = await r.text();
    let j: any = t; try { j = JSON.parse(t); } catch { /* csv */ }
    return { status: r.status, j };
  };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'sg-test-'));
  store = new Store(join(dir, 't.sqlite'));
  process.env.ADMIN_INITIAL_PASSWORD = ADMIN_PW;
  seedIfEmpty(store, { quiet: true });
  auth = new Auth(store);
  auth.createUser({ username: 'shop', display_name: '事業者', role: 'business', place_ids: ['country-home-fukei'], password: 'shop-pass-12345' });
  auth.createUser({ username: 'viewer', display_name: '閲覧', role: 'viewer', password: 'viewer-pass-12345' });
  store.db.exec("UPDATE users SET must_change_password = 0 WHERE username IN ('shop','viewer')");
  server = createServer(createApp(store, auth, { staticDir: null }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => { server.close(); store.db.close(); rmSync(dir, { recursive: true, force: true }); });

describe('公開API', () => {
  it('公開バンドルは公開済みデータのみ', async () => {
    const r = await fetch(base + '/api/public/bundle');
    expect(r.status).toBe(200);
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    const b = await r.json();
    expect(b.places.length).toBeGreaterThan(50);
    expect(b.places.every((p: any) => p.publication_status === 'published')).toBe(true);
    expect(b.places.find((p: any) => p.id === 'murase-farm')).toBeUndefined();
    expect(b.food_categories.length).toBeGreaterThan(10);
    const etag = r.headers.get('etag')!;
    const r2 = await fetch(base + '/api/public/bundle', { headers: { 'if-none-match': etag } });
    expect(r2.status).toBe(304);
  });
  it('分析は許可された型・ID形式のみ保存し、自由入力を保存しない', async () => {
    await fetch(base + '/api/analytics', { method: 'POST', body: JSON.stringify({ type: 'place_view', place_id: 'country-home-fukei', device: 'landscape' }) });
    await fetch(base + '/api/analytics', { method: 'POST', body: JSON.stringify({ type: 'place_view', place_id: '山田太郎 090-1234-5678' }) });
    await fetch(base + '/api/analytics', { method: 'POST', body: JSON.stringify({ type: 'evil' }) });
    const rows = store.db.prepare('SELECT type, place_id FROM analytics_events').all() as any[];
    expect(rows).toEqual([{ type: 'place_view', place_id: 'country-home-fukei' }, { type: 'place_view', place_id: null }]);
  });
});

describe('認証・権限', () => {
  it('未ログインの管理APIは401', async () => {
    const r = await fetch(base + '/api/admin/content/places');
    expect(r.status).toBe(401);
    const w = await fetch(base + '/api/admin/content/places/country-home-fukei', { method: 'PUT', body: '{}' });
    expect(w.status).toBe(401);
  });
  it('誤ったパスワードは拒否され、繰り返すとロックされる', async () => {
    for (let i = 0; i < 5; i++) expect((await login('viewer', 'wrong-password-0')).status).toBe(401);
    expect((await login('viewer', 'viewer-pass-12345')).status).toBe(429);
  });
  it('初期管理者は初回パスワード変更が必須', async () => {
    const s = await login('admin', ADMIN_PW);
    expect(s.status).toBe(200);
    expect(s.cookie).toMatch(/^sg_admin=/);
    const c = client(s);
    expect((await c('GET', '/api/admin/content/places')).status).toBe(403);
    expect((await c('POST', '/api/admin/password', { current: ADMIN_PW, next: 'short' })).status).toBe(422);
    expect((await c('POST', '/api/admin/password', { current: ADMIN_PW, next: 'new-admin-pass-5678' })).status).toBe(200);
    expect((await c('GET', '/api/admin/content/places')).status).toBe(200);
  });
  it('CSRFトークンなしの更新は拒否', async () => {
    const s = await login('admin', 'new-admin-pass-5678');
    const r = await fetch(base + '/api/admin/content/alerts/x', { method: 'PUT', headers: { cookie: s.cookie }, body: '{}' });
    expect(r.status).toBe(403);
  });
});

describe('編集・公開・監査', () => {
  it('管理者の編集は保存され、公開APIに反映、版の競合は409、履歴から復元できる', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const g = await c('GET', '/api/admin/content/places/country-home-fukei');
    expect(g.status).toBe(200);
    const d = g.j.data;
    const orig = d.summary;
    const put = await c('PUT', '/api/admin/content/places/country-home-fukei', { data: { ...d, summary: 'テスト更新' }, version: g.j.version });
    expect(put.status).toBe(200);
    expect(put.j.version).toBe(g.j.version + 1);
    // 再起動相当：別インスタンスで同じDBを開いても残る
    const again = new Store(store.db.location()!);
    expect(JSON.parse(again.get('places', 'country-home-fukei')!.data).summary).toBe('テスト更新');
    again.db.close();
    const pub = await (await fetch(base + '/api/public/bundle')).json();
    expect(pub.places.find((p: any) => p.id === 'country-home-fukei').summary).toBe('テスト更新');
    const stale = await c('PUT', '/api/admin/content/places/country-home-fukei', { data: { ...d, summary: '古い版' }, version: g.j.version });
    expect(stale.status).toBe(409);
    const logs = await c('GET', '/api/admin/audit?entity=places&id=country-home-fukei');
    const upd = logs.j.items.find((x: any) => x.action === 'update');
    // update の before を復元
    const entry = await c('GET', `/api/admin/audit/${upd.id}`);
    expect(JSON.parse(entry.j.before).summary).toBe(orig);
  });
  it('検証エラー：範囲外座標・確認日のない価格は422', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const g = await c('GET', '/api/admin/content/places/country-home-fukei');
    const bad = await c('PUT', '/api/admin/content/places/country-home-fukei', { data: { ...g.j.data, lat: 35.6, menu: [{ name: 'テスト', price_yen: 500 }] }, version: g.j.version });
    expect(bad.status).toBe(422);
    expect(bad.j.errors.join()).toMatch(/範囲外/);
    expect(bad.j.errors.join()).toMatch(/確認日/);
  });
  it('事業者は担当施設のみ。公開中の変更は承認待ちになり、承認まで公開データは変わらない', async () => {
    const shop = client(await login('shop', 'shop-pass-12345'));
    const list = await shop('GET', '/api/admin/content/places');
    expect(list.j.items.map((x: any) => x.data.id)).toEqual(['country-home-fukei']);
    expect((await shop('GET', '/api/admin/content/places/shikaoi-town-office')).status).toBe(403);
    const g = await shop('GET', '/api/admin/content/places/country-home-fukei');
    const r = await shop('PUT', '/api/admin/content/places/country-home-fukei', { data: { ...g.j.data, summary: '事業者の提案' }, version: g.j.version });
    expect(r.status).toBe(202);
    const pub = await (await fetch(base + '/api/public/bundle')).json();
    expect(pub.places.find((p: any) => p.id === 'country-home-fukei').summary).not.toBe('事業者の提案');
    const other = await shop('PUT', '/api/admin/content/places/shikaoi-town-office', { data: { id: 'shikaoi-town-office' }, version: 1 });
    expect(other.status).toBe(403);
    expect((await shop('POST', '/api/admin/proposals/1/approve')).status).toBe(403);
    const admin = client(await login('admin', 'new-admin-pass-5678'));
    const props = await admin('GET', '/api/admin/proposals');
    expect(props.j.items.length).toBe(1);
    expect((await admin('POST', `/api/admin/proposals/${props.j.items[0].id}/approve`)).status).toBe(200);
    const pub2 = await (await fetch(base + '/api/public/bundle')).json();
    expect(pub2.places.find((p: any) => p.id === 'country-home-fukei').summary).toBe('事業者の提案');
  });
  it('閲覧者は編集できない', async () => {
    await new Promise((r) => setTimeout(r, 10));
    auth['fails'].clear();
    const v = client(await login('viewer', 'viewer-pass-12345'));
    const g = await v('GET', '/api/admin/content/alerts');
    expect(g.status).toBe(200);
    expect((await v('PUT', '/api/admin/content/alerts/test-alert', { data: { id: 'test-alert' } })).status).toBe(403);
    expect((await v('GET', '/api/admin/users')).status).toBe(403);
  });
  it('未承認・監修前の返礼品は公開されない／公開日時前は非公開', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const gift = { id: 'test-gift', name: 'テスト返礼品', provider_place_id: null, provider_name: 'テスト', description: '', amount_yen: 10000, contents: null, accepting: true, supervision: 'pending', links: [], media: [], source: null, publication_status: 'draft' };
    expect((await c('PUT', '/api/admin/content/gifts/test-gift', { data: { ...gift, publication_status: 'published' } })).status).toBe(422);
    const r = await c('PUT', '/api/admin/content/gifts/test-gift', { data: { ...gift, supervision: 'approved', publication_status: 'published', release_at: '2099-01-01T00:00:00Z' } });
    expect(r.status).toBe(200);
    const pub = await (await fetch(base + '/api/public/bundle')).json();
    expect(pub.gifts.find((g: any) => g.id === 'test-gift')).toBeUndefined();
    const pv = await c('GET', '/api/admin/preview?at=2099-02-01T00:00:00Z');
    expect(pv.j.ids.gifts).toContain('test-gift');
    expect((await c('DELETE', `/api/admin/content/gifts/test-gift?version=${r.j.version}`)).status).toBe(200);
  });
  it('イベントの中止を登録すると公開データに反映', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const g = await c('GET', '/api/admin/content/events/kotan');
    expect(g.status).toBe(200);
    const eds = g.j.data.editions.map((x: any) => ({ ...x, status_override: 'cancelled', status_note: '氷の状態が悪いため' }));
    expect((await c('PUT', '/api/admin/content/events/kotan', { data: { ...g.j.data, editions: eds }, version: g.j.version })).status).toBe(200);
    const pub = await (await fetch(base + '/api/public/bundle')).json();
    expect(pub.events.find((e: any) => e.id === 'kotan').editions.every((x: any) => x.status_override === 'cancelled')).toBe(true);
  });
});

describe('CSV', () => {
  it('書き出しは数式注入をエスケープ、取込はプレビュー→確定、誤りがあれば全件ロールバック', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const ex = await c('GET', '/api/admin/export/places.csv');
    expect(ex.status).toBe(200);
    const lines = String(ex.j).replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lines[0]).toBe('id,name,kana,name_en,address,phone,url,summary,summary_en,lat,lng,publication_status,verified_at,version');
    const head = lines[0];
    const row = lines.find((l) => l.startsWith('shikaoi-town-office,'))!;
    const modified = row.replace('鹿追町役場', '鹿追町役場（CSV）');
    const prev = await c('POST', '/api/admin/import/places', undefined, `${head}\r\n${modified}\r\n`);
    expect(prev.status).toBe(200);
    expect(prev.j.preview).toBe(true);
    expect(prev.j.changed).toBe(1);
    const badRow = lines.find((l) => l.startsWith('country-home-fukei,'))!.replace(/,43\.\d+,/, ',99,');
    const bad = await c('POST', '/api/admin/import/places?commit=1', undefined, `${head}\r\n${modified}\r\n${badRow}\r\n`);
    expect(bad.status).toBe(422);
    expect(JSON.parse(store.get('places', 'shikaoi-town-office')!.data).name).toBe('鹿追町役場');
    const ok = await c('POST', '/api/admin/import/places?commit=1', undefined, `${head}\r\n${modified}\r\n`);
    expect(ok.status).toBe(200);
    expect(JSON.parse(store.get('places', 'shikaoi-town-office')!.data).name).toBe('鹿追町役場（CSV）');
    const { csvSafe } = await import('../../server/validate.ts');
    expect(csvSafe('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  });
});

describe('メニューCSV', () => {
  it('書き出した内容をそのまま取り込むと変更0件、価格に確認日がなければエラー', async () => {
    const c = client(await login('admin', 'new-admin-pass-5678'));
    const ex = String((await c('GET', '/api/admin/export/menu.csv')).j);
    const same = await c('POST', '/api/admin/import/menu', undefined, ex);
    expect(same.status).toBe(200);
    expect(same.j.changed).toBe(0);
    expect(same.j.errors).toBe(0);
    const lines = ex.replace(/^\uFEFF/, '').trim().split('\r\n');
    const fukei = lines.filter((l) => l.startsWith('country-home-fukei,'));
    const priced = fukei[0].replace(/,cafe,,/, ',cafe,450,');
    const bad = await c('POST', '/api/admin/import/menu', undefined, [lines[0], priced, ...fukei.slice(1)].join('\r\n'));
    expect(bad.j.errors).toBeGreaterThan(0);
    const good = await c('POST', '/api/admin/import/menu?commit=1', undefined, [lines[0], priced.replace(/,450,,/, ',450,2026-12-19,'), ...fukei.slice(1)].join('\r\n'));
    expect(good.status).toBe(200);
    const m = JSON.parse(store.get('places', 'country-home-fukei')!.data).menu;
    expect(m[0].price_yen).toBe(450);
    expect(m[0].food).toEqual(['softcream', 'dairy']);
  });
});
