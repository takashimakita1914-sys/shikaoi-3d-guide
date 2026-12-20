import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, Photo, PlaceCard } from '../common.tsx';
import { STATIC_TRIAL } from '../../app/data.ts';
import { AVOID_KEYS, DEFAULT_FOOD_CATEGORIES, searchPlaces, type AvoidKey, type SearchFilters } from '../../domain/search.ts';

const AVOID_LABEL: Record<AvoidKey, 'avoidPork' | 'avoidAlcohol' | 'avoidMeat' | 'avoidBeef' | 'avoidSeafood'> = { pork: 'avoidPork', alcohol: 'avoidAlcohol', meat: 'avoidMeat', beef: 'avoidBeef', seafood: 'avoidSeafood' };
import { track } from '../../app/data.ts';

export function FoodPicker() {
  const app = useApp();
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const count = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of app.bundle.places) if (p.publication_status === 'published') for (const f of p.food) m.set(f, (m.get(f) ?? 0) + 1);
    return m;
  }, [app.bundle]);
  // 料理ごとの代表写真：その料理に当たるメニューの写真（なければ絵文字）
  const photoOf = useMemo(() => {
    const m = new Map<string, { url: string; thumb?: string | null; w?: number | null; h?: number | null }>();
    if (STATIC_TRIAL) return m;
    for (const p of app.bundle.places) {
      if (p.publication_status !== 'published') continue;
      for (const it of p.menu) {
        if (!it.photo) continue;
        for (const f of it.food) if (!m.has(f)) m.set(f, { url: it.photo_large ?? it.photo, thumb: it.photo, w: it.photo_w, h: it.photo_h });
      }
    }
    return m;
  }, [app.bundle]);
  const inputRef = useRef<HTMLInputElement>(null);
  const groups = [['meal', 'grpMeal'], ['sweets', 'grpSweets'], ['drink', 'grpDrink'], ['style', 'grpStyle']] as const;
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.findByDish} kicker={app.T.gourmet} onBack={() => app.go('/')} />
      <form className="searchbox" role="search" onSubmit={(e) => { e.preventDefault(); const q = inputRef.current?.value ?? ''; app.setSearch((s) => ({ ...s, q, food: [] })); track('search', { kind: 'text' }); app.go('/results'); }}>
        <Icon name="search" />
        <input ref={inputRef} defaultValue={app.search.q} placeholder={app.T.searchPlaceholder} aria-label={app.T.searchPlaceholder} enterKeyHint="search" />
        <button type="submit" className="btn btn-primary">{app.T.search}</button>
      </form>
      {groups.map(([g, key]) => {
        const list = cats.filter((c) => c.group === g && (count.get(c.id) ?? 0) > 0);
        if (!list.length) return null;
        return (
          <section key={g} className="section">
            <h3 className="section-title">{app.T[key]}</h3>
            <div className="food-grid">
              {list.map((c) => (
                <button type="button" key={c.id} className={`food-tile${photoOf.has(c.id) ? ' has-photo' : ''}`} data-food={c.id} onClick={() => { app.setSearch((s) => ({ ...s, q: '', food: [c.id] })); track('category_search', { category: c.id }); app.go(`/food/${c.id}`); }}>
                  {photoOf.has(c.id) && <Photo src={photoOf.get(c.id)!} alt="" ratio={1.2} />}
                  <span className="food-emoji" aria-hidden="true">{c.icon}</span>
                  <span className="food-label">{app.L(c.label, c.label_en, c.label_i18n)}</span>
                  <span className="food-count">{count.get(c.id)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <p className="hint">{app.T.onlyRegistered}</p>
    </div>
  );
}

const FILTERS: { key: string; label: keyof ReturnType<typeof useApp>['T']; apply(f: SearchFilters): SearchFilters; on(f: SearchFilters): boolean }[] = [
  { key: 'open', label: 'openNow', apply: (f) => ({ ...f, openNow: !f.openNow }), on: (f) => !!f.openNow },
  { key: 'lunch', label: 'lunch', apply: (f) => ({ ...f, meal: f.meal === 'lunch' ? null : 'lunch' }), on: (f) => f.meal === 'lunch' },
  { key: 'dinner', label: 'dinner', apply: (f) => ({ ...f, meal: f.meal === 'dinner' ? null : 'dinner' }), on: (f) => f.meal === 'dinner' },
  { key: 'cafe', label: 'cafe', apply: (f) => ({ ...f, meal: f.meal === 'cafe' ? null : 'cafe' }), on: (f) => f.meal === 'cafe' },
  { key: 'budget', label: 'budget1000', apply: (f) => ({ ...f, budgetMax: f.budgetMax ? null : 1000 }), on: (f) => !!f.budgetMax },
  ...(['takeout', 'local_ingredients', 'parking', 'kids'] as const).map((a) => ({
    key: a, label: (a === 'local_ingredients' ? 'localIngredients' : a) as 'takeout',
    apply: (f: SearchFilters) => ({ ...f, attrs: f.attrs?.includes(a) ? f.attrs.filter((x) => x !== a) : [...(f.attrs ?? []), a] }),
    on: (f: SearchFilters) => !!f.attrs?.includes(a),
  })),
];

export function Results({ food }: { food?: string }) {
  const app = useApp();
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const s = app.search;
  const foodSel = food ? [food] : s.food;
  const res = useMemo(
    () => searchPlaces(app.bundle.places, { q: s.q, food: foodSel, filters: s.filters, origin: app.origin, now: app.now, sort: s.sort }, cats),
    [app.bundle, s, foodSel.join(), app.now.getTime() / 60000 | 0],
  );
  useEffect(() => { app.highlight(res.hits.map((h) => h.place.id)); }, [res]);
  useEffect(() => () => app.highlight(null), []);
  useEffect(() => { if (!res.hits.length) track('search_zero', { category: foodSel.join(',') || null, detail: Object.entries(s.filters).filter(([, v]) => v && (!Array.isArray(v) || v.length)).map(([k]) => k).join(',') || null }); }, [res.hits.length === 0, foodSel.join(), JSON.stringify(s.filters)]);
  const fc = food ? cats.find((c) => c.id === food) : undefined;
  const title = food ? (fc ? app.L(fc.label, fc.label_en, fc.label_i18n) : food) : s.q || (s.filters.openNow ? app.T.openNow : app.T.gourmet);
  const relaxLabel = (key: string, ja: string) => {
    if (app.locale === 'ja') return ja;
    if (key === 'all') return app.T.removeAll;
    const f = key.startsWith('attr:') ? FILTERS.find((x) => x.key === key.slice(5)) : FILTERS.find((x) => x.key === ({ openNow: 'open', budget: 'budget' } as Record<string, string>)[key]);
    return f ? `${app.T.removeFilter}：${app.T[f.label]}` : app.T.removeFilter;
  };
  const setFilters = (fn: (f: SearchFilters) => SearchFilters) => app.setSearch((x) => ({ ...x, filters: fn(x.filters) }));
  return (
    <div className="panel-scroll">
      <PanelHeader title={title} kicker={title === app.T.gourmet ? undefined : app.T.gourmet} onBack={() => app.go('/food')} />
      <div className="chips" role="group" aria-label={app.T.filters}>
        {FILTERS.map((f) => <Chip key={f.key} on={f.on(s.filters)} onClick={() => setFilters(f.apply)}>{app.T[f.label]}</Chip>)}
      </div>
      <div className="avoid-row" role="group" aria-label={app.T.avoidTitle} data-testid="avoid">
        <span className="avoid-title">{app.T.avoidTitle}</span>
        <div className="chips">
          {AVOID_KEYS.map((k) => {
            const on = !!s.filters.avoid?.includes(k);
            return <Chip key={k} on={on} onClick={() => { if (!on) track('category_search', { category: 'avoid:' + k }); setFilters((f) => ({ ...f, avoid: on ? f.avoid?.filter((x) => x !== k) : [...(f.avoid ?? []), k] })); }}>{app.T[AVOID_LABEL[k]]}</Chip>;
          })}
        </div>
        {!!s.filters.avoid?.length && <p className="notice notice-warning avoid-note" data-testid="avoid-note">{app.T.avoidNote}</p>}
      </div>
      <div className="results-meta" aria-live="polite">
        <span><strong data-testid="result-count">{res.hits.length}</strong> {app.T.results}</span>
        <div className="seg small sort-seg" role="group" aria-label={app.T.sortBasis}>
          <button type="button" className={s.sort !== 'distance' ? 'is-on' : ''} aria-pressed={s.sort !== 'distance'} title={app.T.sortRelevance} onClick={() => app.setSearch((x) => ({ ...x, sort: 'recommended' }))}>{app.T.sortRecommended}</button>
          <button type="button" className={s.sort === 'distance' ? 'is-on' : ''} aria-pressed={s.sort === 'distance'} title={app.T.sortDistance} onClick={() => app.setSearch((x) => ({ ...x, sort: 'distance' }))}>{app.T.sortNear}</button>
        </div>
      </div>
      {res.excludedUnknown > 0 && (
        <p className="hint">{app.locale === 'ja' ? `条件が未確認（価格・駐車場など）のため${res.excludedUnknown}件を除外しています。未確認は「対応」とみなしません。` : `${res.excludedUnknown} ${app.T.excludedUnknown}`}</p>
      )}
      {res.hits.length === 0 ? (
        <div className="empty" data-testid="no-results">
          <p className="empty-title">{app.T.noResults}</p>
          {res.relaxations.map((r) => (
            <button type="button" key={r.key} className="btn btn-ghost" onClick={() => {
              if (r.key === 'all') setFilters(() => ({}));
              else if (r.key === 'openNow') setFilters((f) => ({ ...f, openNow: false }));
              else if (r.key === 'meal') setFilters((f) => ({ ...f, meal: null }));
              else if (r.key === 'budget') setFilters((f) => ({ ...f, budgetMax: null }));
              else if (r.key === 'distance') setFilters((f) => ({ ...f, maxKm: null }));
              else if (r.key === 'avoid') setFilters((f) => ({ ...f, avoid: [] }));
              else if (r.key.startsWith('attr:')) setFilters((f) => ({ ...f, attrs: f.attrs?.filter((a) => a !== r.key.slice(5)) }));
            }}>{relaxLabel(r.key, r.label)}（{r.count}）</button>
          ))}
          <button type="button" className="btn btn-ghost" onClick={() => app.go('/food')}>{app.T.chooseAnother}</button>
        </div>
      ) : (
        <div className="list">
          {res.hits.map((h) => <PlaceCard key={h.place.id} p={h.place} menu={h.matchedMenu} />)}
        </div>
      )}
    </div>
  );
}
