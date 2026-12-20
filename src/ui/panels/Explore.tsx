import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, PlaceCard, Photo } from '../common.tsx';
import type { Place, PlaceKind, ReturnGift } from '../../domain/types.ts';
import { haversineM } from '../../domain/geo.ts';
import { tagLabel } from '../meta.ts';
import { FURUSATO_TOWN_URL } from '../constants.ts';
import { STATIC_TRIAL, track } from '../../app/data.ts';

interface ListDef { title: 'exploreTitle' | 'stayTitle' | 'souvenirTitle'; kinds: PlaceKind[]; tags?: string[] }
export const LISTS: Record<string, ListDef> = {
  explore: { title: 'exploreTitle', kinds: ['see', 'play', 'camp', 'event_venue'], tags: ['nature', 'lake', 'scenic', 'geopark', 'horse', 'canoe', 'trekking', 'art', 'rainy_day', 'kids_activity', 'winter', 'dairy_farm'] },
  stay: { title: 'stayTitle', kinds: ['stay', 'onsen', 'camp'], tags: ['onsen', 'lake', 'onsen_day_use'] },
  souvenir: { title: 'souvenirTitle', kinds: ['shop', 'roadside_station'], tags: ['product', 'dairy', 'local_ingredients', 'craft'] },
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
      <PanelHeader title={app.T[def.title]} onBack={() => app.go('/')} />
      {tags.length > 0 && <div className="chips">{tags.map((t) => <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? null : t)}>{tagLabel(t, app.locale) ?? t}</Chip>)}</div>}
      <div className="results-meta"><span><strong>{list.length}</strong> {app.T.results}</span><span className="hint">{app.T.sortDistance}</span></div>
      <div className="list">{list.map((p) => <PlaceCard key={p.id} p={p} />)}</div>
    </div>
  );
}

const GIFT_CAT = { meat: ['catMeat', '🥩'], dairy: ['catDairy', '🧀'], sweets: ['catSweets', '🍰'], vegetable: ['catVegetable', '🥬'], experience: ['catExperience', '🎣'], other: ['catOther', '🎁'] } as const;

function GiftCard({ g, focus }: { g: ReturnGift; focus: boolean }) {
  const app = useApp();
  const T = app.T;
  const photo = STATIC_TRIAL ? null : g.media.find((m) => m.rights === 'approved' || m.rights === 'licensed_open');
  const cat = GIFT_CAT[g.category ?? 'other'];
  const provider = g.provider_place_id ? app.placeById.get(g.provider_place_id) : undefined;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ block: 'center' }); }, [focus]);
  return (
    <article ref={ref} className={`card gift-card${focus ? ' is-selected' : ''}`} data-gift={g.id}>
      <div className="gift-photo">
        {photo ? <Photo src={photo} alt={photo.alt} /> : <span className="gift-emoji" aria-hidden="true">{cat[1]}</span>}
        <span className="gift-cat">{cat[1]} {T[cat[0]]}</span>
      </div>
      <div className="gift-body">
        <div className="card-title" lang="ja">{g.name}</div>
        <div className="card-menu">{g.provider_name}</div>
        {g.description && app.locale === 'ja' && <p className="gift-desc">{g.description}</p>}
        {g.amount_yen != null
          ? <div className="gift-amount">{T.donation} <strong>{g.amount_yen.toLocaleString()}</strong> {T.yen}</div>
          : <div className="gift-amount is-ask">{T.giftAmountAsk}</div>}
      </div>
      <div className="gift-actions">
          {g.links.map((l, k) => (
            <button type="button" key={l.portal} className={`btn ${k === 0 ? 'btn-primary' : 'btn-ghost'}`} data-testid="gift-qr" onClick={() => { track('gift_link', { gift_id: g.id, portal: l.portal }); app.showQr(l.url, g.name, T.giftQrNote); }}>
              <Icon name="qr" /> {l.portal === 'choice' ? T.giftOpenChoice : l.portal === 'town' ? T.giftOpenTown : l.portal}
            </button>
          ))}
          {provider && <button type="button" className="btn btn-ghost" onClick={() => app.go(`/place/${provider.id}`)}><Icon name="pin" /> {app.name(provider)}</button>}
      </div>
    </article>
  );
}

export function Furusato() {
  const app = useApp();
  const T = app.T;
  const providers: Place[] = app.bundle.places.filter((p) => p.publication_status === 'published' && p.furusato_listed);
  const gifts = app.bundle.gifts
    .filter((g) => g.publication_status === 'published' && g.accepting === true && g.supervision !== 'pending' && (!g.release_at || Date.parse(g.release_at) <= app.now.getTime()))
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  const [cat, setCat] = useState<string | null>(null);
  const cats = (Object.keys(GIFT_CAT) as (keyof typeof GIFT_CAT)[]).filter((c) => gifts.some((g) => (g.category ?? 'other') === c));
  const shown = gifts.filter((g) => !cat || (g.category ?? 'other') === cat);
  const focus = app.query.get('gift');
  useEffect(() => {
    const ids = new Set([...providers.map((p) => p.id), ...gifts.map((g) => g.provider_place_id).filter((x): x is string => !!x)]);
    app.highlight([...ids]); return () => app.highlight(null);
  }, []);
  return (
    <div className="panel-scroll" data-testid="furusato">
      <PanelHeader title={T.furusato} onBack={() => app.go('/')} />
      <div className="furusato-hero">
        <p className="hero-kicker">FURUSATO NOZEI</p>
        <h3>{T.furusatoLead}</h3>
        <p>{T.furusatoBody}</p>
        <button type="button" className="btn btn-primary btn-xl" onClick={() => { track('gift_link', { target: 'town' }); app.showQr(FURUSATO_TOWN_URL, app.locale === 'ja' ? '鹿追町 ふるさと納税' : `Shikaoi — ${T.furusato}`, T.furusatoTownNote); }}>
          <Icon name="qr" /> {T.furusatoTownBtn}
        </button>
        <p className="hint" data-testid="furusato-portals">{T.furusatoPortals}</p>
      </div>
      {gifts.length > 0 && (
        <section className="section" data-testid="gifts">
          <h3 className="section-title">{T.recommendedGifts}<span className="count">{gifts.length}</span></h3>
          {cats.length > 1 && (
            <div className="chips">
              <Chip on={!cat} onClick={() => setCat(null)}>{T.allSeasons}</Chip>
              {cats.map((c) => <Chip key={c} on={cat === c} onClick={() => setCat(cat === c ? null : c)}>{GIFT_CAT[c][1]} {T[GIFT_CAT[c][0]]}</Chip>)}
            </div>
          )}
          <div className="gift-grid">{shown.map((g) => <GiftCard key={g.id} g={g} focus={focus === g.id} />)}</div>
          {app.locale !== 'ja' && <p className="hint">{T.giftsJaOnly}</p>}
          <p className="hint">{T.giftPhotoNote}</p>
          <p className="hint">{T.giftAmountNote}</p>
        </section>
      )}
      <section className="section">
        <h3 className="section-title">{T.providers}（{providers.length}）</h3>
        <p className="hint">{T.providersNote}</p>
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
        <h3 className="section-title">{app.T.emergency}</h3>
        <ul className="emergency">
          <li><strong>110</strong><span>{app.T.police}</span></li>
          <li><strong>119</strong><span>{app.T.fireAmbulance}</span></li>
          <li><strong>0156-66-1135</strong><span>{app.T.infoDesk}</span></li>
        </ul>
      </section>
      {!!app.bundle.faq?.length && (
        <section className="section" data-testid="faq">
          <h3 className="section-title">{app.T.faqTitle}</h3>
          <div className="faq">
            {app.bundle.faq.map((f) => (
              <details key={f.id} className="faq-item" data-faq={f.id} onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) track('place_view', { kind: 'faq', faq: f.id }); }}>
                <summary><Icon name={f.icon as 'info'} /> <span>{txt5(f.q, app.locale)}</span></summary>
                <div className="faq-body">
                  <p>{txt5(f.a, app.locale)}</p>
                  <ul className="faq-entries">
                    {f.entries.map((e) => (
                      <li key={e.name} lang="ja">
                        <strong>{e.name}</strong>
                        {e.tel && <a className="faq-tel" href={`tel:${e.tel}`}>☎ {e.tel}</a>}
                        {e.hours && <span className="faq-sub">{e.hours}</span>}
                        {e.address && <span className="faq-sub">{e.address}</span>}
                      </li>
                    ))}
                  </ul>
                  {f.links?.map((l) => (
                    <button key={l.url} type="button" className="btn btn-ghost" onClick={() => { track('qr_shown', { kind: 'faq', faq: f.id }); app.showQr(l.url, txt5(l.label, app.locale)); }}><Icon name="qr" /> {txt5(l.label, app.locale)}（{app.T.faqOpenLink}）</button>
                  ))}
                  <p className="faq-src">{app.T.faqSource}：{[...new Set([f.source, ...f.entries.map((e) => e.source).filter((x) => !!x)].map((x) => `${x!.label}（${x!.checked_at} ${app.T.faqChecked}）`))].join('／')}</p>
                </div>
              </details>
            ))}
          </div>
          <p className="hint">{app.T.faqNote}</p>
        </section>
      )}
      <section className="section">
        <h3 className="section-title">{app.T.facilitiesTitle}</h3>
        <div className="list">{services.map((p) => <PlaceCard key={p.id} p={p} />)}</div>
      </section>
      <p className="hint">{app.T.infoPending}</p>
    </div>
  );
}

const TXT_IDX = { ja: 0, en: 1, 'zh-Hant': 2, 'zh-Hans': 3, ko: 4 } as const;
const txt5 = (t: readonly string[], l: keyof typeof TXT_IDX) => t[TXT_IDX[l]] || t[1] || t[0];
