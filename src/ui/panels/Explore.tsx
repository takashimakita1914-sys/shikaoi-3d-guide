import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, PlaceCard } from '../common.tsx';
import type { Place, PlaceKind } from '../../domain/types.ts';
import { haversineM } from '../../domain/geo.ts';
import { TAG_LABEL } from '../meta.ts';
import { FURUSATO_TOWN_URL } from '../constants.ts';
import { track } from '../../app/data.ts';

interface ListDef { title: string; title_en: string; kinds: PlaceKind[]; tags?: string[] }
export const LISTS: Record<string, ListDef> = {
  explore: { title: '観光・体験', title_en: 'Sightseeing & activities', kinds: ['see', 'play', 'camp', 'event_venue'], tags: ['nature', 'lake', 'scenic', 'geopark', 'horse', 'canoe', 'trekking', 'art', 'rainy_day', 'kids_activity', 'winter', 'dairy_farm'] },
  stay: { title: '宿泊・温泉', title_en: 'Stay & onsen', kinds: ['stay', 'onsen', 'camp'], tags: ['onsen', 'lake', 'onsen_day_use'] },
  souvenir: { title: 'お土産・特産品', title_en: 'Souvenirs & local products', kinds: ['shop', 'roadside_station'], tags: ['product', 'dairy', 'local_ingredients', 'craft'] },
};

export function PlaceList({ listKey }: { listKey: keyof typeof LISTS }) {
  const app = useApp();
  const def = LISTS[listKey];
  const [tag, setTag] = useState<string | null>(null);
  const list = useMemo(() => app.bundle.places
    .filter((p) => p.publication_status === 'published' && p.kinds.some((k) => def.kinds.includes(k)) && (!tag || p.tags.includes(tag)))
    .sort((a, b) => haversineM(app.origin, a) - haversineM(app.origin, b)), [app.bundle, tag, listKey]);
  useEffect(() => { app.highlight(list.map((p) => p.id)); }, [list]);
  useEffect(() => () => app.highlight(null), []);
  const tags = (def.tags ?? []).filter((t) => app.bundle.places.some((p) => p.publication_status === 'published' && p.tags.includes(t) && p.kinds.some((k) => def.kinds.includes(k))));
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.locale === 'en' ? def.title_en : def.title} onBack={() => app.go('/')} />
      {tags.length > 0 && <div className="chips">{tags.map((t) => <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? null : t)}>{TAG_LABEL[t] ?? t}</Chip>)}</div>}
      <div className="results-meta"><strong>{list.length}</strong> {app.T.results}<span className="sep">・</span>{app.locale === 'en' ? 'nearest first (straight line)' : '直線距離が近い順'}</div>
      <div className="list">{list.map((p) => <PlaceCard key={p.id} p={p} />)}</div>
    </div>
  );
}

export function Furusato() {
  const app = useApp();
  const providers: Place[] = app.bundle.places.filter((p) => p.publication_status === 'published' && p.furusato_listed);
  const gifts = app.bundle.gifts.filter((g) => g.publication_status === 'published' && g.accepting === true && g.supervision !== 'pending' && (!g.release_at || Date.parse(g.release_at) <= app.now.getTime()));
  useEffect(() => { app.highlight(providers.map((p) => p.id)); return () => app.highlight(null); }, []);
  return (
    <div className="panel-scroll" data-testid="furusato">
      <PanelHeader title={app.T.furusato} onBack={() => app.go('/')} />
      <div className="furusato-hero">
        <p className="hero-kicker">FURUSATO NOZEI</p>
        <h3>鹿追の恵みを、ご自宅へ。</h3>
        <p>寄附のお手続きは、お手持ちのスマートフォンで行ってください。この端末では個人情報や決済情報を入力しません。</p>
        <button type="button" className="btn btn-primary btn-xl" onClick={() => { track('gift_link', { target: 'town' }); app.showQr(FURUSATO_TOWN_URL, '鹿追町 ふるさと納税', '鹿追町公式サイトのふるさと納税ページを開きます。'); }}>
          <Icon name="qr" /> 町公式のふるさと納税ページをスマホで開く
        </button>
        <p className="hint" data-testid="furusato-portals">町の公式ページから、楽天ふるさと納税・ふるさとチョイス・さとふる・ふるなび などの寄附サイトへ進めます。ふるさと納税を装った偽サイトが確認されています。町の公式ページに掲載されたサイトからお申し込みください。</p>
      </div>
      {gifts.length > 0 && (
        <section className="section">
          <h3 className="section-title">受付中の返礼品</h3>
          {gifts.map((g) => (
            <div key={g.id} className="card gift-card">
              <div className="card-title">{g.name}</div>
              <div className="card-menu">{g.provider_name}{g.amount_yen ? `・寄附額 ${g.amount_yen.toLocaleString()}円` : ''}</div>
              {g.links.map((l) => <button type="button" key={l.portal} className="btn btn-ghost" onClick={() => { track('gift_link', { gift_id: g.id, portal: l.portal }); app.showQr(l.url, g.name); }}>{l.portal}</button>)}
            </div>
          ))}
        </section>
      )}
      <section className="section">
        <h3 className="section-title">出品している町内の事業者（{providers.length}）</h3>
        <p className="hint">鹿追町観光協会サイトで「ふるさと納税出品」と記載のある施設です。個別の返礼品・寄附額・受付状況は町公式ページ・各ポータルでご確認ください。</p>
        <div className="list">{providers.map((p) => <PlaceCard key={p.id} p={p} />)}</div>
      </section>
    </div>
  );
}

export function UsefulInfo() {
  const app = useApp();
  const services = app.bundle.places.filter((p) => p.publication_status === 'published' && (p.kinds.includes('service') || p.kinds.includes('info') || p.kinds.includes('roadside_station')));
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.info} onBack={() => app.go('/')} />
      <section className="section">
        <h3 className="section-title">緊急連絡先</h3>
        <ul className="emergency">
          <li><strong>110</strong> 警察（事件・事故）</li>
          <li><strong>119</strong> 消防・救急</li>
          <li><strong>0156-66-1135</strong> 鹿追町観光インフォメーションデスク</li>
        </ul>
      </section>
      <section className="section">
        <h3 className="section-title">施設</h3>
        <div className="list">{services.map((p) => <PlaceCard key={p.id} p={p} />)}</div>
      </section>
      <p className="hint">トイレ・駐車場・EV充電・ATM・バス停・病院・避難場所などは公式データの確認後に掲載します（現在未掲載）。</p>
    </div>
  );
}

export function Courses() {
  const app = useApp();
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.courses} onBack={() => app.go('/')} />
      <div className="notice notice-info">モデルコース・旅程作成は準備中です（時間制約付きの旅程計算は次の開発段階で実装します）。</div>
      <p className="hint">今は「グルメ」「観光・体験」から行き先を選び、「ここへ行く」で道案内をご利用ください。</p>
    </div>
  );
}
