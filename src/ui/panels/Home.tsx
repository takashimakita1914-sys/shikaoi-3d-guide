import { useApp } from '../ctx.tsx';
import { Icon, PlaceCard } from '../common.tsx';
import { currentEdition, EVENT_STATUS_LABEL, seasonOf } from '../../domain/events.ts';
import { evaluateHours, isOpenish } from '../../domain/hours.ts';

export function Home() {
  const app = useApp();
  const { bundle, T, now } = app;
  const season = seasonOf(now);
  const seasonalEvents = bundle.events
    .filter((e) => e.publication_status === 'published')
    .map((e) => ({ e, ...currentEdition(e, now) }))
    .filter((x) => x.edition && x.status !== 'ended')
    .sort((a, b) => Number(b.e.season === season) - Number(a.e.season === season))
    .slice(0, 3);
  const openEat = bundle.places.filter((p) => p.publication_status === 'published' && p.kinds.includes('eat') && isOpenish(evaluateHours(p.hours, now).status));
  const alerts = bundle.alerts.filter((a) => a.publication_status === 'published' && Date.parse(a.start_at) <= now.getTime() && (!a.end_at || Date.parse(a.end_at) >= now.getTime()));
  return (
    <div className="panel-scroll">
      <section className="hero">
        <p className="hero-kicker">SHIKAOI 3D GUIDE</p>
        <h1 className="hero-title">{T.tagline}</h1>
        <p className="hero-sub">{T.tagline2}</p>
      </section>

      <button type="button" className="big-action gourmet" onClick={() => app.go('/food')}>
        <span className="big-emoji" aria-hidden="true">🍜</span>
        <span>
          <span className="big-title">{T.findByDish}</span>
          <span className="big-sub">{app.locale === 'en' ? 'Soba, soft serve, jingisukan… no shop names needed' : 'そば・ソフトクリーム・ジンギスカン…店名を知らなくても探せます'}</span>
        </span>
      </button>

      <div className="quick-grid">
        <button type="button" className="quick" onClick={() => { app.setSearch((s) => ({ ...s, q: '', food: [], filters: { openNow: true } })); app.go('/results'); }}>
          <span className="quick-n">{openEat.length}</span><span>{app.locale === 'en' ? 'places open now' : '今営業中のお店'}</span>
        </button>
        <button type="button" className="quick" onClick={() => app.go('/explore')}><Icon name="see" /><span>{T.explore}</span></button>
        <button type="button" className="quick" onClick={() => app.go('/events')}><Icon name="calendar" /><span>{T.events}</span></button>
        <button type="button" className="quick" onClick={() => app.go('/furusato')}><Icon name="gift" /><span>{T.furusato}</span></button>
      </div>

      {alerts.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.notices}</h3>
          {alerts.map((a) => (
            <div key={a.id} className={`notice notice-${a.level}`}><strong>{a.title}</strong><p>{a.body}</p></div>
          ))}
        </section>
      )}

      <section className="section">
        <h3 className="section-title">{app.locale === 'en' ? 'Seasonal events' : '季節のイベント'}</h3>
        {seasonalEvents.map(({ e, edition, status }) => (
          <button type="button" key={e.id} className="card event-mini" onClick={() => app.go(`/event/${e.id}`)}>
            <span className={`ev-badge ev-${status}`}>{status ? EVENT_STATUS_LABEL[status] : ''}</span>
            <span className="card-title">{e.name}</span>
            <span className="card-menu">{edition?.start_date ? `${edition.start_date} 〜 ${edition.end_date ?? ''}` : edition?.typical_period}</span>
          </button>
        ))}
      </section>

      <section className="section">
        <h3 className="section-title">{app.locale === 'en' ? 'Shikaoi specialties' : '鹿追の名物'}</h3>
        {['osakaya', 'country-home-fukei', 'soba-kato', 'mori-no-kitchen-kawai'].map((id) => app.placeById.get(id)).filter(Boolean).map((p) => <PlaceCard key={p!.id} p={p!} menu={p!.menu} />)}
      </section>
    </div>
  );
}
