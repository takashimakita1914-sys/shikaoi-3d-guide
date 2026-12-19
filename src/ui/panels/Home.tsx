import { useApp } from '../ctx.tsx';
import { Icon, Photo, StatusBadge, pickPhoto } from '../common.tsx';
import { EventCard } from './Events.tsx';
import { DEFAULT_FOOD_CATEGORIES } from '../../domain/search.ts';
import { STATIC_TRIAL, track } from '../../app/data.ts';
import type { Place } from '../../domain/types.ts';
import { currentEdition, seasonOf } from '../../domain/events.ts';
import { evaluateHours, isOpenish } from '../../domain/hours.ts';

// ホームで写真付きで紹介する名物の店（観光協会の紹介で「名物」とされる料理を出す店）
const SPECIALTIES = ['osakaya', 'country-home-fukei', 'soba-kato', 'yamabe-en', 'mori-no-kitchen-kawai', 'tokachi-shikaoi-soba'];

function FeatureCard({ p }: { p: Place }) {
  const app = useApp();
  const photo = STATIC_TRIAL ? null : pickPhoto(p);
  const dish = p.menu.find((m) => m.photo) ?? p.menu[0];
  return (
    <button type="button" className="feature-card" data-feature={p.id} onClick={() => app.go(`/place/${p.id}`)}>
      {photo ? <Photo src={photo} alt="" /> : <div className="photo feature-noimg" style={{ aspectRatio: '1.5' }} />}
      <span className="feature-body">
        {dish && <span className="feature-dish" lang="ja">{dish.name}</span>}
        <span className="feature-name">{app.name(p)}</span>
        <StatusBadge h={evaluateHours(p.hours, app.now)} compact />
      </span>
    </button>
  );
}

// ホームの写真：季節ごとに、その季節らしい場所の写真（観光協会の許諾済み写真）
const HERO_BY_SEASON: Record<string, string[]> = {
  winter: ['kotan-venue', 'lake-shikaribetsu'],
  spring: ['sakura-promenade', 'lake-shikaribetsu'],
  summer: ['lake-shikaribetsu', 'great-fishing-shikaribetsu'],
  autumn: ['lake-shikaribetsu', 'shikaribetsu-kyo'],
};
// よく聞かれる料理（1タップでその料理の店一覧へ）
const QUICK_DISHES = ['soba', 'meat', 'softcream', 'don', 'hamburg', 'cafe', 'bread', 'sushi'];

export function Home() {
  const app = useApp();
  const { bundle, T, now } = app;
  const season = seasonOf(now);
  const seasonalEvents = bundle.events
    .filter((e) => e.publication_status === 'published')
    .map((e) => ({ e, ...currentEdition(e, now) }))
    .filter((x) => x.edition && x.status !== 'ended')
    .sort((a, b) => Number(b.e.season === season) - Number(a.e.season === season))
    .slice(0, 4);
  const openEat = bundle.places.filter((p) => p.publication_status === 'published' && p.kinds.includes('eat') && isOpenish(evaluateHours(p.hours, now).status));
  const alerts = bundle.alerts.filter((a) => a.publication_status === 'published' && Date.parse(a.start_at) <= now.getTime() && (!a.end_at || Date.parse(a.end_at) >= now.getTime()));
  const cats = bundle.food_categories?.length ? bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const counts = new Map<string, number>();
  for (const p of bundle.places) if (p.publication_status === 'published') for (const f of p.food) counts.set(f, (counts.get(f) ?? 0) + 1);
  const quick = QUICK_DISHES.map((id) => cats.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c && (counts.get(c.id) ?? 0) > 0);
  const heroPlace = STATIC_TRIAL ? null : (HERO_BY_SEASON[season] ?? []).map((id) => app.placeById.get(id)).find((p) => p && pickPhoto(p));
  const heroPhoto = heroPlace ? pickPhoto(heroPlace) : null;
  return (
    <div className="panel-scroll" data-testid="home">
      <section className={`home-hero${heroPhoto ? '' : ' no-photo'}`}>
        {heroPhoto && <Photo src={heroPhoto} large alt={app.name(heroPlace!)} ratio={1.5} />}
        <div className="home-hero-copy">
          <span className="home-hero-kicker">SHIKAOI 3D GUIDE</span>
          <h1 className="home-hero-title">{T.tagline}</h1>
          <span className="home-hero-sub">{T.tagline2}</span>
        </div>
        {heroPhoto && <span className="photo-credit">{app.name(heroPlace!)}・{heroPhoto.credit}</span>}
      </section>

      <button type="button" className="search-cta" onClick={() => app.go('/food')}>
        <Icon name="eat" />
        <span className="search-cta-text"><strong>{T.findByDish}</strong><span>{T.findByDishSub}</span></span>
        <span className="search-cta-go" aria-hidden="true"><Icon name="search" /></span>
      </button>
      {quick.length > 0 && (
        <div className="dish-shortcuts" role="group" aria-label={T.findByDish}>
          {quick.map((c) => (
            <button type="button" key={c.id} className="dish-shortcut" data-food={c.id} onClick={() => { app.setSearch((s) => ({ ...s, q: '', food: [c.id] })); track('category_search', { category: c.id, from: 'home' }); app.go(`/food/${c.id}`); }}>
              <span aria-hidden="true">{c.icon}</span>{app.L(c.label, c.label_en, c.label_i18n)}
            </button>
          ))}
        </div>
      )}

      {alerts.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.notices}</h3>
          {alerts.map((a) => (
            <div key={a.id} className={`notice notice-${a.level}`}><strong>{a.title}</strong><p>{a.body}</p></div>
          ))}
        </section>
      )}

      <section className="section">
        <h3 className="section-title">{T.specialties}</h3>
        <div className="feature-cards">
          {SPECIALTIES.map((id) => app.placeById.get(id)).filter((p): p is Place => !!p).map((p) => <FeatureCard key={p.id} p={p} />)}
        </div>
      </section>

      <div className="tile-grid section">
        <button type="button" className="tile tile-open" onClick={() => { app.setSearch((s) => ({ ...s, q: '', food: [], filters: { openNow: true } })); app.go('/results'); }}>
          <Icon name="eat" /><span className="tile-num">{openEat.length}</span><span className="tile-label">{T.openPlacesNow}</span>
        </button>
        <button type="button" className="tile tile-explore" onClick={() => app.go('/explore')}><Icon name="see" /><span className="tile-label">{T.explore}</span></button>
        <button type="button" className="tile tile-events" onClick={() => app.go('/events')}><Icon name="calendar" /><span className="tile-label">{T.events}</span></button>
        <button type="button" className="tile tile-furusato" onClick={() => app.go('/furusato')}><Icon name="gift" /><span className="tile-label">{T.furusato}</span></button>
      </div>

      {seasonalEvents.length > 0 && (
        <section className="section">
          <h3 className="section-title">{T.seasonalEvents}<button type="button" className="section-more" onClick={() => app.go('/events')}>{T.seeAll}<Icon name="chevron" /></button></h3>
          <div className="h-scroll event-strip">
            {seasonalEvents.map(({ e }) => <EventCard key={e.id} e={e} />)}
          </div>
        </section>
      )}
    </div>
  );
}
