import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { buildGraph, computeRoute, type RoadGraphJson } from '../../src/domain/route.ts';
import { buildShareUrl, parseShareHash, googleMapsDirUrl } from '../../src/domain/share.ts';
import { currentEdition, editionStatus, mayInviteVisit } from '../../src/domain/events.ts';
import { buildPlaylist, shareByKind } from '../../src/domain/signage.ts';
import type { EventInfo, RoadRestriction, SignageItem } from '../../src/domain/types.ts';
import bundle from '../../data/seed/bundle.json';

const g = buildGraph(JSON.parse(fs.readFileSync('public/data/roads.json', 'utf8')) as RoadGraphJson);
const desk = { lng: 142.988863, lat: 43.098977 };
const lake = { lng: 143.104103, lat: 43.273814 }; // 然別湖畔温泉
const fukei = { lng: 143.09628, lat: 43.18739 };
const now = new Date('2026-12-22T12:00:00+09:00');

describe('経路（国土地理院道路中心線の実データ）', () => {
  it('インフォメーションデスク→然別湖畔：道路に沿った経路', () => {
    const r = computeRoute(g, { mode: 'car', origin: desk, destination: lake, now, restrictions: [] });
    expect(r.ok).toBe(true);
    expect(r.geometry.length).toBeGreaterThan(50);
    const straight = 2 * 6371008.8 * Math.asin(Math.sqrt(Math.sin(((lake.lat - desk.lat) * Math.PI) / 360) ** 2 + Math.cos((desk.lat * Math.PI) / 180) * Math.cos((lake.lat * Math.PI) / 180) * Math.sin(((lake.lng - desk.lng) * Math.PI) / 360) ** 2));
    expect(r.distance_m).toBeGreaterThan(straight); // 道路距離は直線より長い
    expect(r.distance_m).toBeLessThan(straight * 1.8);
    expect(r.duration_s).toBeGreaterThan(15 * 60);
    expect(r.duration_s).toBeLessThan(60 * 60);
    expect(r.snap!.destination_m).toBeLessThan(300);
    expect(r.warnings.join()).toContain('冬期'); // 12月の然別湖方面
  });
  it('道路から遠すぎる地点は経路を返さない（直線で代用しない）', () => {
    const r = computeRoute(g, { mode: 'car', origin: desk, destination: { lng: 143.5, lat: 43.6 }, now, restrictions: [] });
    expect(r.ok).toBe(false);
    expect(r.geometry).toHaveLength(0);
  });
  it('確認済みの通行規制区間を回避する／回避不能なら失敗', () => {
    const r0 = computeRoute(g, { mode: 'car', origin: desk, destination: fukei, now, restrictions: [] });
    const mid = r0.geometry[Math.floor(r0.geometry.length / 2)];
    const restr: RoadRestriction = { id: 't1', name: 'テスト規制', geometry: [mid], buffer_m: 30, modes: ['car'], direction: 'both', start_at: null, end_at: null, reason: 'test', source_url: null, verified: true, publication_status: 'published' };
    const r1 = computeRoute(g, { mode: 'car', origin: desk, destination: fukei, now, restrictions: [restr] });
    if (r1.ok) {
      expect(r1.geometry.some((c) => Math.abs(c[0] - mid[0]) < 1e-7 && Math.abs(c[1] - mid[1]) < 1e-7)).toBe(false);
      expect(r1.avoided_restrictions).toContain('テスト規制');
    } else {
      expect(r1.status).toBe('blocked_by_restriction');
    }
  });
  it('位置未確認の規制が経路上にある場合は安全側で停止', () => {
    const r0 = computeRoute(g, { mode: 'car', origin: desk, destination: lake, now, restrictions: [] });
    const mid = r0.geometry[Math.floor(r0.geometry.length / 2)];
    const restr: RoadRestriction = { id: 't2', name: '未確認規制', geometry: [mid], buffer_m: 50, modes: ['car'], direction: 'both', start_at: null, end_at: null, reason: '冬期通行止めの可能性', source_url: null, verified: false, publication_status: 'published' };
    const r = computeRoute(g, { mode: 'car', origin: desk, destination: lake, now, restrictions: [restr] });
    expect(r.ok).toBe(false);
    expect(r.status).toBe('restriction_undetermined');
  });
  it('期間外・非公開の規制は適用しない', () => {
    const r0 = computeRoute(g, { mode: 'car', origin: desk, destination: lake, now, restrictions: [] });
    const mid = r0.geometry[Math.floor(r0.geometry.length / 2)];
    const restr: RoadRestriction = { id: 't3', name: '過去の規制', geometry: [mid], buffer_m: 50, modes: ['car'], direction: 'both', start_at: '2026-01-01T00:00:00+09:00', end_at: '2026-03-31T00:00:00+09:00', reason: '', source_url: null, verified: false, publication_status: 'published' };
    expect(computeRoute(g, { mode: 'car', origin: desk, destination: lake, now, restrictions: [restr] }).ok).toBe(true);
  });
});

describe('QR共有URL', () => {
  it('施設ID・移動手段だけを含み、往復で復元できる', () => {
    const url = buildShareUrl('https://guide.example.jp/', { to: 'country-home-fukei', mode: 'car', lang: 'ja' });
    expect(url).toBe('https://guide.example.jp/#/go?to=country-home-fukei&mode=car&lang=ja&src=qr');
    expect(parseShareHash(new URL(url).hash)).toEqual({ to: 'country-home-fukei', mode: 'car', course: null, lang: 'ja' });
  });
  it('不正なIDは拒否', () => {
    expect(() => buildShareUrl('https://x.jp', { to: '../admin' })).toThrow();
    expect(parseShareHash('#/go?to=%3Cscript%3E')).toBeNull();
    expect(parseShareHash('#/go?to=ok&mode=plane')!.mode).toBeUndefined();
  });
  it('Googleマップへの引継ぎURL', () => {
    expect(googleMapsDirUrl({ lat: 43.1, lng: 143.0 }, 'walk')).toContain('travelmode=walking');
  });
});

describe('イベント開催回の状態', () => {
  const events = bundle.events as unknown as EventInfo[];
  const kotan = events.find((e) => e.id === 'kotan')!;
  const fukuhara = events.find((e) => e.id === 'fukuhara-sanso')!;
  it('日程未発表は「日程未定」、来訪を促さない', () => {
    expect(currentEdition(kotan, now).status).toBe('tbd');
    expect(mayInviteVisit(fukuhara, now)).toBe(false);
  });
  it('開催期間の境界', () => {
    const ed = { ...fukuhara.editions[0], start_date: '2027-09-15', end_date: '2027-10-15' };
    expect(editionStatus(ed, new Date('2027-09-14T23:59:00+09:00'))).toBe('upcoming');
    expect(editionStatus(ed, new Date('2027-09-15T00:00:00+09:00'))).toBe('ongoing');
    expect(editionStatus(ed, new Date('2027-10-15T23:59:00+09:00'))).toBe('ongoing');
    expect(editionStatus(ed, new Date('2027-10-16T00:00:00+09:00'))).toBe('ended');
    expect(editionStatus(ed, new Date('2027-07-01T12:00:00+09:00'))).toBe('scheduled');
  });
  it('運営者の中止発表が日付より優先', () => {
    const ed = { ...kotan.editions[0], start_date: '2027-01-25', end_date: '2027-03-25', status_override: 'cancelled' as const };
    expect(editionStatus(ed, new Date('2027-02-01T12:00:00+09:00'))).toBe('cancelled');
    expect(mayInviteVisit({ ...kotan, editions: [ed] }, new Date('2027-02-01T12:00:00+09:00'))).toBe(false);
  });
});

describe('サイネージ配分', () => {
  const items = bundle.signage as unknown as SignageItem[];
  it('時間比率がおおむね ふるさと50/観光20/グルメ20/イベント10', () => {
    const list = buildPlaylist(items, { furusato: 50, tourism: 20, gourmet: 20, event: 10 }, now, { online: true, cycleSec: 600 });
    const s = shareByKind(list);
    expect(s.furusato).toBeGreaterThan(40);
    expect(s.furusato).toBeLessThan(60);
    expect(s.tourism).toBeGreaterThan(12);
    expect(s.event).toBeGreaterThan(4);
    for (let i = 1; i < list.length; i++) expect(list[i].id === list[i - 1].id && list.filter((x) => x.kind === list[i].kind).length > 1).toBe(false);
  });
  it('期間外・非公開・オフライン時の鮮度必須素材は除外', () => {
    const extra: SignageItem[] = [
      { ...items[0], id: 'expired', end_at: '2026-01-01T00:00:00+09:00' },
      { ...items[0], id: 'draft', publication_status: 'draft' },
      { ...items[0], id: 'fresh', requires_fresh: true },
    ];
    const list = buildPlaylist([...items, ...extra], { furusato: 50, tourism: 20, gourmet: 20, event: 10 }, now, { online: false });
    const ids = list.map((i) => i.id);
    expect(ids).not.toContain('expired');
    expect(ids).not.toContain('draft');
    expect(ids).not.toContain('fresh');
  });
  it('緊急情報（warning以上）を先頭に表示', () => {
    const list = buildPlaylist(items, { furusato: 50, tourism: 20, gourmet: 20, event: 10 }, now, { online: true, alerts: [{ id: 'a', level: 'critical', title: '通行止め', body: '', source_url: null, start_at: '2026-12-01T00:00:00Z', end_at: null, publication_status: 'published' }] });
    expect(list[0].kind).toBe('alert');
  });
});
