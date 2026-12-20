import { useEffect, useRef, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { SaveButton } from './SavedList.tsx';
import { Icon, Marks, PanelHeader, Photo, PlaceThumb, SourceNote, StatusBadge, menuText, orderedPhotos, pickPhoto } from '../common.tsx';
import { buildMenuUrl } from '../../domain/share.ts';
import { evaluateHours, formatRanges, rangesForDate, jstParts } from '../../domain/hours.ts';
import { formatDistance, haversineM } from '../../domain/geo.ts';
import { areaLabel, attrLabel, kindLabel, tagLabel, kindMeta } from '../meta.ts';
import { STATIC_TRIAL, track } from '../../app/data.ts';
import type { MediaRef, MenuItem, Place } from '../../domain/types.ts';

function Lightbox({ src, caption, onClose }: { src: string; caption: string; onClose(): void }) {
  const app = useApp();
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={caption} onClick={onClose}>
      <img src={src} alt={caption} />
      <p className="lightbox-caption">{caption}</p>
      <button type="button" className="btn btn-primary" onClick={onClose}><Icon name="close" /> {app.T.close}</button>
    </div>
  );
}

/** 写真ギャラリー：横にスワイプ（または矢印）で切替。写真は上下を切らずに 3:2 の枠へ */
function PhotoGallery({ p }: { p: Place }) {
  const app = useApp();
  const photos = STATIC_TRIAL ? [] : orderedPhotos(p);
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<MediaRef | null>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => { setI(0); track.current?.scrollTo({ left: 0 }); }, [p.id]);
  if (!photos.length) return <PlaceThumb p={p} size="lg" />;
  const go = (k: number) => {
    const n = (k + photos.length) % photos.length;
    track.current?.scrollTo({ left: n * (track.current.clientWidth), behavior: 'smooth' });
    setI(n);
  };
  const credits = [...new Set(photos.map((m) => m.credit))];
  return (
    <div className="gallery" data-testid="gallery">
      <div className="gallery-track" ref={track} onScroll={(e) => { const el = e.currentTarget; const n = Math.round(el.scrollLeft / el.clientWidth); if (n !== i) setI(n); }}>
        {photos.map((m, k) => (
          <Photo key={m.id} src={m} large className="gallery-slide" alt={m.alt} onClick={() => setZoom(m)} label={`${m.alt}（${app.T.tapToEnlarge}）`}>
            {k === 0 && <span className="gallery-credit">{credits.join(' ／ ')}</span>}
          </Photo>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="gallery-nav is-prev" aria-label="←" onClick={() => go(i - 1)}><Icon name="back" /></button>
          <button type="button" className="gallery-nav is-next" aria-label="→" onClick={() => go(i + 1)}><Icon name="back" /></button>
          <span className="gallery-count">{i + 1} / {photos.length}</span>
          <div className="gallery-dots" aria-hidden="true">{photos.map((m, k) => <span key={m.id} className={k === i ? 'on' : ''} />)}</div>
        </>
      )}
      <p className="photo-credit">{credits.join(' ／ ')}</p>
      {zoom && <Lightbox src={zoom.url} caption={zoom.credit} onClose={() => setZoom(null)} />}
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
  const official = p.menu.some((m) => m.source_url);
  const featured = STATIC_TRIAL ? [] : p.menu.filter((m) => m.photo);
  const rest = p.menu.filter((m) => !featured.includes(m));
  const groups: { title: string; items: MenuItem[] }[] = [];
  for (const m of rest) {
    const title = m.section ?? '';
    const g = groups.find((x) => x.title === title);
    if (g) g.items.push(m); else groups.push({ title, items: [m] });
  }
  const checked = [...new Set(p.menu.map((m) => m.price_checked_at).filter(Boolean))].sort().pop();
  const src = p.menu.find((m) => m.source_url)?.source_url;
  return (
    <section className="section" data-testid="menu">
      <h3 className="section-title">{app.T.menu}<span className="count">{p.menu.length}</span></h3>
      {p.menu.some((m) => m.draft) && <p className="notice notice-info" data-testid="menu-draft">{app.T.menuDraft}</p>}
      {featured.length > 0 && (
        <div className={`dish-cards${featured.length === 1 ? ' is-single' : ''}`}>
          {featured.map((m) => (
            <figure key={m.id} className="dish-card">
              <Photo src={{ url: m.photo_large ?? m.photo!, thumb: m.photo, w: m.photo_w, h: m.photo_h }} className="menu-photo" alt="" onClick={() => setZoom(m)} label={`${menuText(m, app.locale).name}（${app.T.tapToEnlarge}）`} />
              <figcaption>
                <span className="menu-name">{menuText(m, app.locale).name}</span>
                {menuText(m, app.locale).tr && <span className="menu-ja" lang="ja">{m.name}</span>}
                {m.section && <span className="menu-note">{menuText(m, app.locale).section}</span>}
                <Marks m={m} locale={app.locale} />
                <span className={`menu-price${m.price_yen == null ? ' is-unknown' : ''}`}>{priceText(m, app)}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {groups.length > 0 && featured.length > 0 && <h4 className="menu-group-title is-head">{app.T.allMenu}</h4>}
      {groups.map((g) => (
        <div key={g.title || '_'} className="menu-group">
          {g.title && <h4 className="menu-group-title">{menuText(g.items[0], app.locale).section}</h4>}
          <ul className="menu-list">
            {g.items.map((m) => { const t = menuText(m, app.locale); return (
              <li key={m.id}>
                <div className="menu-main">
                  <span className="menu-name">{t.name}</span>
                  {t.tr && <span className="menu-ja" lang="ja">{m.name}</span>}
                  {(t.description || t.note) && <span className="menu-note">{[t.description, t.note].filter(Boolean).join('　')}</span>}
                  <Marks m={m} locale={app.locale} />
                </div>
                <span className="menu-leader" aria-hidden="true" />
                <span className={`menu-price${m.price_yen == null ? ' is-unknown' : ''}`}>{priceText(m, app)}</span>
              </li>
            ); })}
          </ul>
        </div>
      ))}
      {p.menu.some((m) => m.marks?.length) && <p className="hint" data-testid="marks-note">{app.T.marksNote}</p>}
      {app.locale !== 'ja' && <p className="hint">{p.menu.some((m) => menuText(m, app.locale).tr) ? (p.menu.some((m) => m.tr_status === 'draft') ? app.T.menuTrDraft : '') : app.T.menuJaOnly}</p>}
      {!STATIC_TRIAL && (
        <button type="button" className="btn btn-ghost btn-block" data-testid="menu-qr" onClick={() => {
          const url = buildMenuUrl(app.bundle.kiosk.public_base_url || location.origin + location.pathname, p.id, app.locale);
          track('qr_shown', { place_id: p.id, kind: 'menu' });
          app.showQr(url, `${app.name(p)}　${app.T.menu}`, app.T.menuQrNote);
        }}><Icon name="qr" /> {app.T.menuOnPhone}</button>
      )}
      {official && <p className="hint">{app.T.menuOfficial}{checked ? `（${app.T.verified} ${checked}）` : ''}</p>}
      <p className="hint">{official ? '' : app.T.menuSourceNote}{app.T.menuNote}</p>
      {src && <p className="source-note">{app.T.source}：<a href={src} target="_blank" rel="noopener">{src.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></p>}
      {featured.length > 0 && <p className="photo-credit">{p.media[0]?.credit ?? '写真：鹿追町観光協会'}</p>}
      {zoom && <Lightbox src={zoom.photo_large ?? zoom.photo ?? ''} caption={`${menuText(zoom, app.locale).name}　${priceText(zoom, app)}`} onClose={() => setZoom(null)} />}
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
  const todayText = h.todayRanges.length ? formatRanges(h.todayRanges) : '';
  const dayText = (r: ReturnType<typeof rangesForDate> | null) => !r ? '—' : r.closedAs ? (r.closedAs === 'regular_holiday' ? T.regularHoliday : r.closedAs === 'no_hours_today' ? T.noBusiness : (app.locale === 'ja' ? r.reason : undefined) ?? T.closedDay) : formatRanges(r.ranges);
  return (
    <div className="panel-scroll detail" data-testid="place-detail">
      <PanelHeader title={app.name(p)} kicker={`${kindLabel(meta.kind, app.locale)}・${areaLabel(p.area, app.locale)}`} />
      <PhotoGallery p={p} />
      {p.notice && <div className="notice notice-warning" role="note"><Icon name="alert" /> {p.notice}</div>}
      <div className="detail-status">
        <StatusBadge h={h} />
        {todayText && <span className="card-hours">{T.todayShort} {todayText}</span>}
        <span className="dist">{T.straight} {formatDistance(haversineM(app.origin, p))}</span>
      </div>
      <p className="lead">{app.summary(p)}</p>
      {translated && <p className="hint">{T.translatedNote}</p>}

      {app.mapOk && (
        <div className="quick-actions">
          <button type="button" className="btn btn-ghost" onClick={() => app.map.current?.flyToPlace(p)}><Icon name="pin" /> {T.showOnMap}</button>
          <button type="button" className="btn btn-ghost" data-testid="close-up" onClick={() => app.map.current?.closeUp(p)}><Icon name="plus" /> {T.zoomClose}</button>
        </div>
      )}
      {p.walk_only && <p className="hint">{T.walkOnly}</p>}

      {p.menu.length > 0 && <MenuSection p={p} />}

      <HoursSection p={p} week={week} dayText={dayText} />

      {p.fees && p.fees.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.fees}</h3>
          <ul className="fees">{p.fees.map((f) => <li key={f.label}>{f.label} <strong>¥{f.yen.toLocaleString()}</strong></li>)}</ul>
        </section>
      )}

      <section className="section">
        <h3 className="section-title">{T.basicInfo}</h3>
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
          <div className="mini-cards">
            {nearbyFood.map(({ q, d }) => {
              const ph = STATIC_TRIAL ? null : pickPhoto(q);
              return (
                <button type="button" key={q.id} className="mini-card" onClick={() => app.go(`/place/${q.id}`)}>
                  {ph ? <Photo src={ph} alt="" /> : <PlaceThumb p={q} size="sm" />}
                  <span className="mini-title">{app.name(q)}</span>
                  <span className="dist">{T.straight} {formatDistance(d)}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <SourceNote p={p} />
      {p.location_accuracy !== 'field_verified' && <p className="hint">{T.positionNote}</p>}
      <div className="cta-bar">
        <SaveButton id={p.id} />
        {!p.walk_only && (
          <button type="button" className="btn btn-route" data-testid="go-here" onClick={() => app.go(`/route/${p.id}`)}>
            <Icon name="route" /> {T.goHere}
          </button>
        )}
      </div>
    </div>
  );
}

function HoursSection({ p, week, dayText }: { p: Place; week: { d: string; wd: string; r: ReturnType<typeof rangesForDate> | null }[]; dayText(r: ReturnType<typeof rangesForDate> | null): string }) {
  const app = useApp();
  const T = app.T;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [p.id]);
  return (
    <section className="section">
      <h3 className="section-title">{T.hours}</h3>
      {p.hours ? (
        <>
          <div className="hours-today">
            <Icon name="clock" />
            <span className="hours-today-label">{T.todayShort}（{week[0].wd}）</span>
            <strong>{dayText(week[0].r)}</strong>
          </div>
          <button type="button" className="btn btn-ghost hours-toggle" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
            <Icon name="calendar" /> {open ? T.hideWeek : T.showWeek}
          </button>
          {open && (
            <table className="week">
              <caption className="sr-only">{T.weekHours}</caption>
              <tbody>
                {week.map(({ d, wd, r }, i) => (
                  <tr key={d} className={i === 0 ? 'is-today' : ''}>
                    <th>{d.slice(5).replace('-', '/')}（{wd}）</th>
                    <td>{dayText(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="hours-text">{p.hours.text}</p>
          {p.hours.note && <p className="hint">{p.hours.note}</p>}
          {p.hours.irregular && <p className="hint">{T.irregular}</p>}
        </>
      ) : (
        <p className="hint">{T.noHours}</p>
      )}
    </section>
  );
}
