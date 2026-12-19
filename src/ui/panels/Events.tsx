import { useEffect, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, PlaceCard, Photo, pickPhoto } from '../common.tsx';
import { STATIC_TRIAL } from '../../app/data.ts';
import { currentEdition, editionStatus, mayInviteVisit } from '../../domain/events.ts';
import { eventStatusLabel } from '../meta.ts';
import type { EventInfo } from '../../domain/types.ts';
import { track } from '../../app/data.ts';

const SEASONS = [['all', 'allSeasons'], ['spring', 'spring'], ['summer', 'summer'], ['autumn', 'autumn'], ['winter', 'winter']] as const;
const evName = (app: ReturnType<typeof useApp>, e: EventInfo) => app.L(e.name, e.name_en, { [app.locale]: e.i18n?.[app.locale as 'ko']?.name });
const evSummary = (app: ReturnType<typeof useApp>, e: EventInfo) => app.L(e.summary, undefined, { [app.locale]: e.i18n?.[app.locale as 'ko']?.summary });
const MONTH_OF: Record<string, number[]> = {}; // typical_period から月を推定しない（カレンダーは確定日程と「例年」表示を分ける）

export function EventsList() {
  const app = useApp();
  const [season, setSeason] = useState<string>('all');
  const list = app.bundle.events.filter((e) => e.publication_status === 'published' && (season === 'all' || e.season === season));
  void MONTH_OF;
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.events} onBack={() => app.go('/')} />
      <div className="chips chips-wrap">
        {SEASONS.map(([k, key]) => <Chip key={k} on={season === k} onClick={() => setSeason(k)}>{app.T[key]}</Chip>)}
        <Chip onClick={() => app.go('/calendar')}><Icon name="calendar" /> {app.T.calendar}</Chip>
      </div>
      <div className="list">
        {list.map((e) => <EventCard key={e.id} e={e} />)}
      </div>
    </div>
  );
}

/** 行事の写真：会場ページの写真がその行事を写している場合（venue_photos）だけ使う */
function eventPhoto(app: ReturnType<typeof useApp>, e: EventInfo) {
  if (STATIC_TRIAL || !e.venue_photos || !e.place_id) return null;
  const venue = app.placeById.get(e.place_id);
  return venue ? pickPhoto(venue) : null;
}

const SEASON_EMOJI: Record<string, string> = { spring: '🌸', summer: '🌿', autumn: '🍁', winter: '❄️' };

export function EventCard({ e }: { e: EventInfo }) {
  const app = useApp();
  const photo = eventPhoto(app, e);
  const { edition, status } = currentEdition(e, app.now);
  const seasonKey = SEASONS.find((s) => s[0] === e.season)?.[1] ?? 'allSeasons';
  return (
    <button type="button" className={`card event-card ev-feature-${e.feature ?? 'none'}`} onClick={() => app.go(`/event/${e.id}`)} data-event={e.id}>
      <span className={`event-tile season-${e.season}`} aria-hidden="true">
        {photo ? <Photo src={photo} alt="" /> : <><span className="event-tile-emoji">{SEASON_EMOJI[e.season]}</span><span className="event-tile-season">{app.T[seasonKey]}</span></>}
      </span>
      <span className="event-card-top">
        {status && <span className={`ev-badge ev-${status}`}>{eventStatusLabel(status, app.locale)}</span>}
        {photo && <span className="ev-season">{app.T[seasonKey]}</span>}
      </span>
      <span className="card-title">{evName(app, e)}</span>
      <span className="card-menu">{edition?.start_date ? `${edition.year}${app.T.yearSuffix} ${edition.start_date.slice(5)} 〜 ${edition.end_date?.slice(5) ?? ''}` : edition?.typical_period}</span>
    </button>
  );
}

export function EventDetail({ id }: { id: string }) {
  const app = useApp();
  const e = app.bundle.events.find((x) => x.id === id && x.publication_status === 'published');
  useEffect(() => { if (e) track('event_view', { event_id: e.id }); }, [id]);
  if (!e) return <div className="panel-scroll"><PanelHeader title="—" /><p className="hint">{app.T.eventNotPublished}</p></div>;
  const { edition, status } = currentEdition(e, app.now);
  const venue = e.place_id ? app.placeById.get(e.place_id) : null;
  const invite = mayInviteVisit(e, app.now);
  const photo = eventPhoto(app, e);
  return (
    <div className={`panel-scroll event-detail feature-${e.feature ?? 'none'}`} data-testid="event-detail">
      <PanelHeader title={evName(app, e)} kicker={app.T.events} />
      {photo && (
        <figure className="event-hero">
          <Photo src={photo} large alt="">
            {e.feature && (
              <span className={`event-hero-copy feature-${e.feature}`}>
                <span className="feature-label">{e.feature === 'kotan' ? app.T.featureKotan : app.T.featureFukuhara}</span>
                <strong>{e.feature === 'kotan' ? app.T.kotanCopy : app.T.fukuharaCopy}</strong>
              </span>
            )}
          </Photo>
          <figcaption className="photo-credit">{app.T.venuePhoto}・{photo.credit}</figcaption>
        </figure>
      )}
      {e.feature && !photo && (
        <div className={`feature-hero feature-hero-${e.feature}`}>
          <span className="feature-label">{e.feature === 'kotan' ? app.T.featureKotan : app.T.featureFukuhara}</span>
          <strong>{e.feature === 'kotan' ? app.T.kotanCopy : app.T.fukuharaCopy}</strong>
        </div>
      )}
      <div className="detail-status">
        {status && <span className={`ev-badge ev-${status}`} data-testid="event-status">{eventStatusLabel(status, app.locale)}</span>}
        <span>{edition?.start_date ? `${edition.start_date} 〜 ${edition.end_date ?? ''}${edition.open_time ? ` ${edition.open_time}〜${edition.close_time ?? ''}` : ''}` : edition?.typical_period}</span>
      </div>
      {edition?.status_note && <div className={`notice ${status === 'cancelled' || status === 'postponed' ? 'notice-critical' : 'notice-info'}`} role="note">{edition.status_note}</div>}
      {!invite && (e.feature === 'fukuhara' || status === 'cancelled' || status === 'postponed') && (
        <div className="notice notice-warning" data-testid="no-entry-notice" role="alert">
          {status === 'cancelled' ? app.T.eventCancelled : status === 'postponed' ? app.T.eventPostponed : app.T.outOfPeriod}
        </div>
      )}
      <p className="lead">{evSummary(app, e)}</p>
      {app.locale !== 'ja' && (edition?.details?.length || edition?.status_note) ? <p className="hint">{app.T.jaOnlyDetails}</p> : null}
      {edition?.details?.length ? <ul className="bullets">{edition.details.map((d) => <li key={d}>{d}</li>)}</ul> : (
        <p className="hint">{app.locale === 'ja' ? `当年の実施内容（${e.feature === 'kotan' ? 'アイスバー・氷上露天風呂・会場図・予約など' : e.feature === 'fukuhara' ? '公開時間・紅葉状況・園内図・散策ルート・駐車場など' : '時間・会場・料金など'}）は公式発表後に掲載します。` : app.T.detailsLater}</p>
      )}
      {edition?.safety?.length ? (
        <section className="section">
          <h3 className="section-title">{app.T.safety}</h3>
          <ul className="bullets warn">{edition.safety.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
      ) : null}
      {e.feature === 'fukuhara' && !e.place_id && <p className="hint">{app.T.fukuharaNoMap}</p>}
      {venue && invite && <PlaceCard p={venue} />}
      {venue && !invite && e.feature !== 'fukuhara' && (
        <section className="section">
          <h3 className="section-title">{app.T.nearVenue}</h3>
          <PlaceCard p={venue} />
        </section>
      )}
      {e.official_url && <button type="button" className="btn btn-ghost" onClick={() => app.showQr(e.official_url!, evName(app, e), app.T.eventOfficialNote)}><Icon name="qr" /> {app.T.openOfficialPhone}</button>}
      {e.contact && <p className="hint">{app.T.contact}：{e.contact}</p>}
      {edition?.source && <p className="source-note">{app.T.source}：<a href={edition.source.url} target="_blank" rel="noopener">{edition.source.publisher}</a>（{app.T.verified} {edition.verified_at ?? edition.source.retrieved_at}）</p>}
    </div>
  );
}

export function EventCalendar() {
  const app = useApp();
  const year = Number(new Date(app.now.getTime() + 9 * 3600_000).toISOString().slice(0, 4));
  const rows = app.bundle.events.filter((e) => e.publication_status === 'published').map((e) => {
    const eds = e.editions.filter((x) => x.publication_status === 'published' && (x.year === year || x.year === year + 1));
    return { e, eds };
  });
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.eventCalendar} onBack={() => app.go('/events')} />
      <p className="hint">{app.T.calNote}</p>
      <table className="cal">
        <thead><tr><th>{app.T.colEvent}</th><th>{app.T.colEdition}</th><th>{app.T.colStatus}</th></tr></thead>
        <tbody>
          {rows.flatMap(({ e, eds }) => eds.map((x) => {
            const s = editionStatus(x, app.now);
            return (
              <tr key={x.id} onClick={() => app.go(`/event/${e.id}`)}>
                <td>{evName(app, e)}</td>
                <td>{x.start_date ? `${x.start_date} 〜 ${x.end_date ?? ''}` : `${x.year}${app.T.yearSuffix}：${x.typical_period}`}</td>
                <td><span className={`ev-badge ev-${s}`}>{eventStatusLabel(s, app.locale)}</span></td>
              </tr>
            );
          }))}
        </tbody>
      </table>
    </div>
  );
}
