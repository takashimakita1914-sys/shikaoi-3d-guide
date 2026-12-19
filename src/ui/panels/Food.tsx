import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, PlaceCard } from '../common.tsx';
import { DEFAULT_FOOD_CATEGORIES, searchPlaces, type SearchFilters } from '../../domain/search.ts';
import { track } from '../../app/data.ts';

export function FoodPicker() {
  const app = useApp();
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const count = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of app.bundle.places) if (p.publication_status === 'published') for (const f of p.food) m.set(f, (m.get(f) ?? 0) + 1);
    return m;
  }, [app.bundle]);
  const inputRef = useRef<HTMLInputElement>(null);
  const groups: [string, string, string][] = [['meal', '食事', 'Meals'], ['sweets', 'スイーツ・乳製品', 'Sweets & dairy'], ['drink', 'カフェ', 'Cafe'], ['style', 'スタイル', 'Style']];
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.findByDish} kicker={app.T.gourmet} onBack={() => app.go('/')} />
      <form className="searchbox" role="search" onSubmit={(e) => { e.preventDefault(); const q = inputRef.current?.value ?? ''; app.setSearch((s) => ({ ...s, q, food: [] })); track('search', { kind: 'text' }); app.go('/results'); }}>
        <Icon name="search" />
        <input ref={inputRef} defaultValue={app.search.q} placeholder={app.T.searchPlaceholder} aria-label={app.T.searchPlaceholder} enterKeyHint="search" />
        <button type="submit" className="btn btn-primary">{app.locale === 'en' ? 'Search' : '検索'}</button>
      </form>
      {groups.map(([g, ja, en]) => {
        const list = cats.filter((c) => c.group === g && (count.get(c.id) ?? 0) > 0);
        if (!list.length) return null;
        return (
          <section key={g} className="section">
            <h3 className="section-title">{app.locale === 'en' ? en : ja}</h3>
            <div className="food-grid">
              {list.map((c) => (
                <button type="button" key={c.id} className="food-tile" data-food={c.id} onClick={() => { app.setSearch((s) => ({ ...s, q: '', food: [c.id] })); track('category_search', { category: c.id }); app.go(`/food/${c.id}`); }}>
                  <span className="food-emoji" aria-hidden="true">{c.icon}</span>
                  <span className="food-label">{app.locale === 'en' ? c.label_en : c.label}</span>
                  <span className="food-count">{count.get(c.id)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <p className="hint">{app.locale === 'en' ? 'Only categories with registered places are shown.' : '登録済みのお店がある料理のみ表示しています。'}</p>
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
  const title = food ? (cats.find((c) => c.id === food)?.[app.locale === 'en' ? 'label_en' : 'label'] ?? food) : s.q || (s.filters.openNow ? app.T.openNow : app.T.gourmet);
  const setFilters = (fn: (f: SearchFilters) => SearchFilters) => app.setSearch((x) => ({ ...x, filters: fn(x.filters) }));
  return (
    <div className="panel-scroll">
      <PanelHeader title={title} kicker={app.T.gourmet} onBack={() => app.go('/food')} />
      <div className="chips" role="group" aria-label="絞り込み">
        {FILTERS.map((f) => <Chip key={f.key} on={f.on(s.filters)} onClick={() => setFilters(f.apply)}>{app.T[f.label]}</Chip>)}
      </div>
      <div className="results-meta" aria-live="polite">
        <strong data-testid="result-count">{res.hits.length}</strong> {app.T.results}
        <span className="sep">・</span>
        <button type="button" className="link" onClick={() => app.setSearch((x) => ({ ...x, sort: x.sort === 'distance' ? 'recommended' : 'distance' }))}>
          {app.T.sortBasis}：{res.sortBasis}
        </button>
      </div>
      {res.excludedUnknown > 0 && (
        <p className="hint">{app.locale === 'en' ? `${res.excludedUnknown} places are excluded because the condition is unconfirmed.` : `条件が未確認（価格・駐車場など）のため${res.excludedUnknown}件を除外しています。未確認は「対応」とみなしません。`}</p>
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
              else if (r.key.startsWith('attr:')) setFilters((f) => ({ ...f, attrs: f.attrs?.filter((a) => a !== r.key.slice(5)) }));
            }}>{r.label}（{r.count}件）</button>
          ))}
          <button type="button" className="btn btn-ghost" onClick={() => app.go('/food')}>{app.locale === 'en' ? 'Choose another dish' : '別の料理を選ぶ'}</button>
        </div>
      ) : (
        <div className="list">
          {res.hits.map((h) => <PlaceCard key={h.place.id} p={h.place} menu={h.matchedMenu} />)}
        </div>
      )}
    </div>
  );
}
