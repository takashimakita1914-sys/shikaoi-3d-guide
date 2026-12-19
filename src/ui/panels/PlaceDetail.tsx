import { useEffect, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader, PlaceThumb, SourceNote, StatusBadge } from '../common.tsx';
import { evaluateHours, formatRanges, rangesForDate, jstParts } from '../../domain/hours.ts';
import { formatDistance, haversineM } from '../../domain/geo.ts';
import { areaLabel, attrLabel, kindLabel, tagLabel, kindMeta } from '../meta.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../../domain/search.ts';
import { STATIC_TRIAL, track } from '../../app/data.ts';
import type { MediaRef, MenuItem, Place } from '../../domain/types.ts';

function PhotoGallery({ p }: { p: Place }) {
  const app = useApp();
  const all = STATIC_TRIAL ? [] : p.media.filter((m) => m.rights === 'approved' || m.rights === 'licensed_open');
  // 横長のバナー画像は後ろへ（最初の1枚は普通の比率の写真にする）
  const wide = (m: MediaRef) => !!(m.w && m.h && m.w / m.h >= 2.2);
  const photos = [...all.filter((m) => !wide(m)), ...all.filter(wide)];
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<MediaRef | null>(null);
  useEffect(() => setI(0), [p.id]);
  if (!photos.length) return <PlaceThumb p={p} size="lg" />;
  const cur = photos[Math.min(i, photos.length - 1)];
  const credits = [...new Set(photos.map((m) => m.credit))];
  return (
    <div className="gallery" data-testid="gallery">
      <button type="button" className={`gallery-main${wide(cur) ? ' is-wide' : ''}`} onClick={() => setZoom(cur)} aria-label={`${cur.alt}（${app.T.photos}）`}>
        <img src={cur.url} alt={cur.alt} draggable={false} />
      </button>
      {photos.length > 1 && (
        <div className="gallery-strip" role="group" aria-label={app.T.photos}>
          {photos.map((m, k) => (
            <button type="button" key={m.id} className={k === i ? 'is-on' : ''} aria-pressed={k === i} aria-label={`${app.T.photos} ${k + 1}`} onClick={() => setI(k)}>
              <img src={m.thumb ?? m.url} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      )}
      <p className="photo-credit">{credits.join(' ／ ')}</p>
      {zoom && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={zoom.alt} onClick={() => setZoom(null)}>
          <img src={zoom.url} alt={zoom.alt} />
          <p className="photo-credit">{zoom.credit}</p>
          <button type="button" className="btn btn-primary" onClick={() => setZoom(null)}><Icon name="close" /> {app.T.close}</button>
        </div>
      )}
    </div>
  );
}

function priceText(m: MenuItem, app: ReturnType<typeof useApp>): string {
  if (m.price_yen == null) return m.source_url ? app.T.priceAsk : app.T.priceUnknown;
  const yen = `¥${m.price_yen.toLocaleString()}`;
  return m.price_from ? (app.locale === 'en' ? `from ${yen}` : `${yen}${app.T.priceFrom}`) : yen;
}

function MenuSection({ p }: { p: Place }) {
  const app = useApp();
  const [zoom, setZoom] = useState<MenuItem | null>(null);
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const official = p.menu.some((m) => m.source_url);
  const groups: { title: string; items: MenuItem[] }[] = [];
  for (const m of p.menu) {
    const title = m.section ?? '';
    const g = groups.find((x) => x.title === title);
    if (g) g.items.push(m); else groups.push({ title, items: [m] });
  }
  const checked = [...new Set(p.menu.map((m) => m.price_checked_at).filter(Boolean))].sort().pop();
  const src = p.menu.find((m) => m.source_url)?.source_url;
  return (
    <section className="section" data-testid="menu">
      <h3 className="section-title">{app.T.menu}<span className="count">{p.menu.length}</span></h3>
      {official && <p className="hint">{app.T.menuOfficial}{checked ? `（${app.T.verified} ${checked}）` : ''}</p>}
      {groups.map((g) => (
        <div key={g.title || '_'} className="menu-group">
          {g.title && <h4 className="menu-group-title">{g.title}</h4>}
          <ul className="menu-list">
            {g.items.map((m) => (
              <li key={m.id} className={m.photo ? 'has-photo' : ''}>
                {m.photo && !STATIC_TRIAL && (
                  <button type="button" className="menu-photo" onClick={() => setZoom(m)} aria-label={`${m.name}（${app.T.photos}）`}>
                    <img src={m.photo} alt="" loading="lazy" draggable={false} />
                  </button>
                )}
                <div className="menu-main">
                  <span className="menu-name">{m.name}</span>
                  {(m.description || m.note) && <span className="menu-note">{[m.description, m.note].filter(Boolean).join('　')}</span>}
                  <span className="menu-tags">{m.food.map((f) => cats.find((c) => c.id === f)?.icon).filter(Boolean).join(' ')}</span>
                </div>
                <span className={`menu-price${m.price_yen == null ? ' is-unknown' : ''}`}>{priceText(m, app)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {app.locale !== 'ja' && <p className="hint">{app.T.menuJaOnly}</p>}
      <p className="hint">{official ? '' : app.T.menuSourceNote}{app.T.menuNote}</p>
      {src && <p className="source-note">{app.T.source}：<a href={src} target="_blank" rel="noopener">{src.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></p>}
      {p.menu.some((m) => m.photo) && <p className="photo-credit">{p.media[0]?.credit ?? '写真：鹿追町観光協会'}</p>}
      {zoom && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={zoom.name} onClick={() => setZoom(null)}>
          <img src={zoom.photo_large ?? zoom.photo ?? ''} alt={zoom.name} />
          <p className="lightbox-caption">{zoom.name}　{priceText(zoom, app)}</p>
          <button type="button" className="btn btn-primary" onClick={() => setZoom(null)}><Icon name="close" /> {app.T.close}</button>
        </div>
      )}
    </section>
  );
}

export function PlaceDetail({ id }: { id: string }) {
  const app = useApp();
  const T = app.T;
  const p = app.placeById.get(id);
  useEffect(() => { if (p) { app.select(p.id, true); track('place_view', { place_id: p.id }); } return () => app.select(null); }, [id]);
  if (!p) {
    return (
      <div className="panel-scroll">
        <PanelHeader title={T.notFound} />
        <p className="hint">{T.notPublished}</p>
      </div>
    );
  }
  const h = evaluateHours(p.hours, app.now);
  const meta = kindMeta(p);
  const today = jstParts(app.now).date;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.parse(today + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    const r = p.hours ? rangesForDate(p.hours, d) : null;
    return { d, wd: [...T.weekdays.match(app.locale === 'en' ? /../g : /./gu)!][new Date(d + 'T00:00:00Z').getUTCDay()], r };
  });
  const relatedEvents = app.bundle.events.filter((e) => e.place_id === p.id && e.publication_status === 'published');
  const nearbyFood = app.bundle.places
    .filter((q) => q.id !== p.id && q.publication_status === 'published' && q.kinds.includes('eat'))
    .map((q) => ({ q, d: haversineM(p, q) }))
    .filter((x) => x.d < 3000).sort((a, b) => a.d - b.d).slice(0, 3);
  const knownAttrs = Object.entries(p.attributes).filter(([, v]) => v !== null);
  const translated = app.locale !== 'ja' && app.locale !== 'en' && !!p.i18n?.[app.locale]?.summary;
  const gifts = app.bundle.gifts.filter((g) => g.provider_place_id === p.id);
  return (
    <div className="panel-scroll detail" data-testid="place-detail">
      <PanelHeader title={app.name(p)} kicker={`${kindLabel(meta.kind, app.locale)}・${areaLabel(p.area, app.locale)}`} />
      <PhotoGallery p={p} />
      {p.notice && <div className="notice notice-warning" role="note"><Icon name="alert" /> {p.notice}</div>}
      <div className="detail-status">
        <StatusBadge h={h} />
        <span className="dist">{T.straight} {formatDistance(haversineM(app.origin, p))}</span>
      </div>
      <p className="lead">{app.summary(p)}</p>
      {translated && <p className="hint">{T.translatedNote}</p>}

      <div className="detail-actions">
        {!p.walk_only && (
          <button type="button" className="btn btn-route" data-testid="go-here" onClick={() => app.go(`/route/${p.id}`)}>
            <Icon name="route" /> {T.goHere}
          </button>
        )}
        {app.mapOk && <button type="button" className="btn btn-ghost" onClick={() => app.map.current?.flyToPlace(p)}><Icon name="pin" /> {T.showOnMap}</button>}
        {app.mapOk && <button type="button" className="btn btn-ghost" data-testid="close-up" onClick={() => app.map.current?.closeUp(p)}><Icon name="plus" /> {T.zoomClose}</button>}
      </div>
      {p.walk_only && <p className="hint">{T.walkOnly}</p>}

      {p.menu.length > 0 && <MenuSection p={p} />}

      <section className="section">
        <h3 className="section-title">{T.hours}</h3>
        {p.hours ? (
          <>
            <table className="week">
              <tbody>
                {week.map(({ d, wd, r }, i) => (
                  <tr key={d} className={i === 0 ? 'is-today' : ''}>
                    <th>{d.slice(5).replace('-', '/')}（{wd}）</th>
                    <td>{!r ? '—' : r.closedAs ? (r.closedAs === 'regular_holiday' ? T.regularHoliday : r.closedAs === 'no_hours_today' ? T.noBusiness : (app.locale === 'ja' ? r.reason : undefined) ?? T.closedDay) : formatRanges(r.ranges)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hours-text">{p.hours.text}</p>
            {p.hours.note && <p className="hint">{p.hours.note}</p>}
            {p.hours.irregular && <p className="hint">{T.irregular}</p>}
          </>
        ) : (
          <p className="hint">{T.noHours}</p>
        )}
      </section>

      {p.fees && p.fees.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.fees}</h3>
          <ul className="fees">{p.fees.map((f) => <li key={f.label}>{f.label} <strong>¥{f.yen.toLocaleString()}</strong></li>)}</ul>
        </section>
      )}

      <section className="section">
        <dl className="facts">
          {p.address && <><dt>{T.address}</dt><dd>{p.address}</dd></>}
          {p.phone && <><dt>{T.phone}</dt><dd>{p.phone}</dd></>}
          {p.url && <><dt>{T.website}</dt><dd className="url">{p.url.replace(/^https?:\/\//, '')}</dd></>}
          <dt>{T.facilities}</dt>
          <dd>{knownAttrs.length ? knownAttrs.map(([k, v]) => `${attrLabel(k, app.locale)}：${v ? T.yes : T.no}`).join('、') : T.facilitiesUnknown}</dd>
        </dl>
        {p.tags.length > 0 && <div className="tags">{p.tags.map((t) => { const l = tagLabel(t, app.locale); return l && <span key={t} className="tag">{l}</span>; })}</div>}
      </section>

      {(relatedEvents.length > 0 || p.furusato_listed || gifts.length > 0) && (
        <section className="section">
          {relatedEvents.map((e) => <button type="button" key={e.id} className="card link-card" onClick={() => app.go(`/event/${e.id}`)}><Icon name="calendar" /> {app.L(e.name, e.name_en, { [app.locale]: e.i18n?.[app.locale as 'ko']?.name })}</button>)}
          {gifts.map((g) => <button type="button" key={g.id} className="card link-card" onClick={() => app.go(`/furusato?gift=${g.id}`)}><Icon name="gift" /> {T.recommendedGifts}：{g.name}</button>)}
          {p.furusato_listed && gifts.length === 0 && <button type="button" className="card link-card" onClick={() => app.go('/furusato')}><Icon name="gift" /> {T.offersFurusato}</button>}
        </section>
      )}

      {nearbyFood.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.foodNearby}</h3>
          {nearbyFood.map(({ q, d }) => (
            <button type="button" key={q.id} className="card link-card" onClick={() => app.go(`/place/${q.id}`)}>{app.name(q)} <span className="dist">{T.straight} {formatDistance(d)}</span></button>
          ))}
        </section>
      )}
      <SourceNote p={p} />
      {p.location_accuracy !== 'field_verified' && <p className="hint">{T.positionNote}</p>}
    </div>
  );
}
