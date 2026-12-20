import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Place, PublicBundle } from '../domain/types.ts';
import { DICTS, LOCALES, isLocale, pick, intlTag, detectLocale, type Locale, type DictKey } from '../app/i18n.ts';
import { track, STATIC_TRIAL } from '../app/data.ts';
import { MapView, type MapHandle } from '../map/MapView.tsx';
import { webglAvailable, AREAS, type AreaKey, type BaseStyle, type Season } from '../map/style.ts';
import { seasonOf } from '../domain/events.ts';
import { Ctx, EMPTY_SEARCH, type AppCtx, type RouteState, type SearchState } from './ctx.tsx';
import { Icon, PlaceCard } from './common.tsx';
import { Home } from './panels/Home.tsx';
import { FoodPicker, Results } from './panels/Food.tsx';
import { PlaceDetail } from './panels/PlaceDetail.tsx';
import { RoutePanel } from './panels/RoutePanel.tsx';
import { EventsList, EventDetail, EventCalendar } from './panels/Events.tsx';
import { PlaceList, Furusato, UsefulInfo } from './panels/Explore.tsx';
import { Courses } from './panels/Courses.tsx';
import { MobileGo } from './panels/MobileGo.tsx';
import { MobileMenu } from './panels/MobileMenu.tsx';
import { PositionEditor } from './panels/PositionEditor.tsx';
import { Signage } from './Signage.tsx';

const VIS_KEY = 'shikaoi.visibility';
const SAVED_KEY = 'shikaoi.saved';
const BIGTEXT_KEY = 'shikaoi.bigtext';
import { ShopKiosk } from './panels/ShopKiosk.tsx';
import { isPlaceId, parseListIds, LIST_MAX } from '../domain/share.ts';
import { SavedList, MobileList } from './panels/SavedList.tsx';
import { StatsPanel } from './panels/StatsPanel.tsx';
import { FreshnessPanel } from './panels/FreshnessPanel.tsx';
import { QrModal } from './QrModal.tsx';

function parseHash(): { path: string; query: URLSearchParams } {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?');
  return { path: path || '/', query: new URLSearchParams(qs ?? '') };
}

const BOTTOM: { key: string; path: string; label: DictKey; icon: string }[] = [
  { key: 'gourmet', path: '/food', label: 'gourmet', icon: 'eat' },
  { key: 'explore', path: '/explore', label: 'explore', icon: 'see' },
  { key: 'events', path: '/events', label: 'events', icon: 'calendar' },
  { key: 'courses', path: '/courses', label: 'courses', icon: 'route' },
  { key: 'souvenir', path: '/souvenir', label: 'souvenir', icon: 'shop' },
  { key: 'stay', path: '/stay', label: 'stay', icon: 'onsen' },
  { key: 'info', path: '/info', label: 'info', icon: 'info' },
  { key: 'furusato', path: '/furusato', label: 'furusato', icon: 'gift' },
];

export function App({ bundle, from, syncedAt }: { bundle: PublicBundle; from: string; syncedAt: string }) {
  const url = new URLSearchParams(location.search);
  const isKiosk = STATIC_TRIAL || url.get('kiosk') === '1' || localStorage.getItem('shikaoi.kiosk') === '1';
  const [route, setRouteState] = useState(parseHash());
  const appMode: AppCtx['mode'] = isKiosk ? 'kiosk' : route.path === '/go' || route.path.startsWith('/m/') || matchMedia('(max-width: 760px)').matches ? 'mobile' : 'web';
  const [locale, setLocale] = useState<Locale>(() => {
    const q = route.query.get('lang') ?? url.get('lang');
    if (isLocale(q)) return q;
    // 店舗のQRから開いたメニューは、スマートフォンの言語設定に合わせる
    if (!isKiosk && route.path.startsWith('/m/')) return detectLocale(navigator.languages ?? [navigator.language]);
    return isLocale(bundle.kiosk.default_locale) ? bundle.kiosk.default_locale : 'ja';
  });
  const [langOpen, setLangOpen] = useState(false);
  const [now, setNow] = useState(() => (url.get('now') ? new Date(url.get('now')!) : new Date()));
  const [online, setOnline] = useState(navigator.onLine);
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [highlightIds, setHighlightIds] = useState<Set<string> | null>(null);
  const [routeState, setRoute] = useState<RouteState | null>(null);
  const [qr, setQr] = useState<{ url: string; title: string; note?: string } | null>(null);
  const [mapOk, setMapOk] = useState(() => !STATIC_TRIAL && webglAvailable() && url.get('nomap') !== '1');
  const [tileWarn, setTileWarn] = useState(false);
  const [baseStyle, setBaseStyle] = useState<BaseStyle>('tourism');
  const [season, setSeason] = useState<Season>(seasonOf(now));
  const [terrain, setTerrain] = useState(true);
  const [idle, setIdle] = useState(isKiosk && url.get('nosignage') !== '1');
  const [warn, setWarn] = useState<number | null>(null);
  const [gps, setGps] = useState<{ lng: number; lat: number } | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  // 行きたい所リスト：案内端末はその場限り（待機で消す）、スマホ・Webはこの端末に保存
  const [saved, setSaved] = useState<string[]>(() => { if (isKiosk) return []; try { return (JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]') as string[]).filter(isPlaceId).slice(0, LIST_MAX); } catch { return []; } });
  useEffect(() => { if (!isKiosk) try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { /* noop */ } }, [saved]);
  // 文字サイズ（大きい文字）。案内端末は待機で標準に戻す
  const [bigText, setBigText] = useState(() => !isKiosk && localStorage.getItem(BIGTEXT_KEY) === '1');
  useEffect(() => { if (!isKiosk) try { localStorage.setItem(BIGTEXT_KEY, bigText ? '1' : '0'); } catch { /* noop */ } }, [bigText]);
  // 横向きタブレット：左の縦型ナビ／縦向き・スマートフォン：上ヘッダー＋下ナビ
  const compactQuery = '(orientation: portrait), (max-width: 760px)';
  const [compact, setCompact] = useState(() => matchMedia(compactQuery).matches);
  useEffect(() => { const mq = matchMedia(compactQuery); const f = () => setCompact(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  const mapRef = useRef<MapHandle | null>(null);
  const stack = useRef<string[]>([]);
  const T = DICTS[locale];

  useEffect(() => { document.documentElement.dataset.mode = appMode; document.documentElement.lang = LOCALES.find((l) => l.id === locale)?.html ?? 'ja'; }, [appMode, locale]);
  useEffect(() => {
    const onHash = () => setRouteState(parseHash());
    addEventListener('hashchange', onHash);
    const tick = setInterval(() => { if (!url.get('now')) setNow(new Date()); }, 30_000);
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('hashchange', onHash); clearInterval(tick); removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);

  // 地図の描画が失われたとき（タブレットのメモリ不足など）：案内端末は自動で再読み込みして3D地図に戻す。
  // 再読み込みの繰り返しを防ぐため、30分に3回までとし、それを超えたら一覧表示で続ける。
  const onContextLost = () => {
    track('error', { kind: 'webgl_lost' });
    const key = 'shikaoi.glReloads';
    const recent = (JSON.parse(sessionStorage.getItem(key) ?? '[]') as number[]).filter((t) => Date.now() - t < 30 * 60_000);
    if (isKiosk && recent.length < 3) {
      sessionStorage.setItem(key, JSON.stringify([...recent, Date.now()]));
      setTimeout(() => location.reload(), 1500);
    } else setMapOk(false);
  };
  // 案内端末：待機画面の間に新しい版が公開されていれば自動で更新する（15分ごとに確認）
  useEffect(() => {
    if (!isKiosk || !idle || STATIC_TRIAL || !import.meta.env.PROD) return;
    const check = async () => {
      try {
        const html = await (await fetch(`${import.meta.env.BASE_URL}index.html`, { cache: 'no-store' })).text();
        const latest = html.match(/assets\/index-[\w-]+\.js/)?.[0];
        const current = [...document.scripts].map((sc) => sc.src).find((src) => /assets\/index-[\w-]+\.js/.test(src));
        if (latest && current && !current.includes(latest)) {
          await navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
          location.reload();
        }
      } catch { /* 通信できないときは次回 */ }
    };
    const t = setInterval(check, 15 * 60_000);
    return () => clearInterval(t);
  }, [idle]);

  const allPlaceById = useMemo(() => new Map(bundle.places.filter((p) => p.publication_status === 'published').map((p) => [p.id, p])), [bundle]);
  // 表示・非表示：データの hidden に、この端末での切り替え（管理用の画面）を重ねる
  const [visOverride, setVisOverride] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(VIS_KEY) ?? '{}') as Record<string, boolean>; } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem(VIS_KEY, JSON.stringify(visOverride)); } catch { /* noop */ } }, [visOverride]);
  // データに反映済み（データと同じ設定）になった切り替えは外す
  useEffect(() => { setVisOverride((v) => { const same = Object.keys(v).filter((id) => allPlaceById.has(id) && v[id] === !allPlaceById.get(id)!.hidden); if (!same.length) return v; const n = { ...v }; for (const id of same) delete n[id]; return n; }); }, [allPlaceById]);
  const isHidden = useCallback((id: string) => { const o = visOverride[id]; return o === undefined ? !!allPlaceById.get(id)?.hidden : !o; }, [visOverride, allPlaceById]);
  const setShown = useCallback((id: string, shown: boolean | null) => setVisOverride((v) => {
    const n = { ...v };
    if (shown === null || shown === !allPlaceById.get(id)?.hidden) delete n[id]; else n[id] = shown;
    return n;
  }), [allPlaceById]);
  const viewBundle = useMemo(() => (bundle.places.some((p) => isHidden(p.id)) ? { ...bundle, places: bundle.places.filter((p) => !isHidden(p.id)) } : bundle), [bundle, isHidden]);
  const placeById = useMemo(() => new Map([...allPlaceById].filter(([id]) => !isHidden(id))), [allPlaceById, isHidden]);
  const origin = useMemo<AppCtx['origin']>(() => {
    if (!isKiosk && gps) return { ...gps, label: T.myLocation, kind: 'gps' };
    const o = bundle.kiosk.origin;
    return { lng: o.lng, lat: o.lat, label: locale === 'ja' ? bundle.kiosk.location_name : T.kioskOrigin, kind: 'kiosk' };
  }, [bundle, gps, locale]);

  const go = useCallback((path: string, opts?: { replace?: boolean }) => {
    const target = '#' + path;
    if (location.hash === target) return;
    if (!opts?.replace) stack.current.push(location.hash || '#/');
    if (opts?.replace) history.replaceState(null, '', target); else history.pushState(null, '', target);
    setRouteState(parseHash());
  }, []);
  const back = useCallback(() => {
    const prev = stack.current.pop();
    if (prev) { history.replaceState(null, '', prev); setRouteState(parseHash()); }
    else go('/', { replace: true });
  }, [go]);

  const resetSession = useCallback(() => {
    // 待機移行時：検索・旅程・言語・位置・選択をすべて初期化（個人に紐づく情報を残さない）
    setSearch(EMPTY_SEARCH); setSelectedId(null); setHighlightIds(null); setRoute(null); setQr(null); setGps(null);
    setLocale(isLocale(bundle.kiosk.default_locale) ? bundle.kiosk.default_locale : 'ja'); setLangOpen(false); setBaseStyle('tourism'); setTerrain(true); setSeason(seasonOf(new Date()));
    setSaved([]); setBigText(false);
    stack.current = [];
    history.replaceState(null, '', '#/');
    setRouteState(parseHash());
    try { sessionStorage.clear(); } catch { /* noop */ }
  }, [bundle]);

  // 無操作タイマー（キオスクのみ）。QR表示中は猶予を延長する。
  useEffect(() => {
    if (!isKiosk || idle) return;
    let last = Date.now();
    const bump = () => { last = Date.now(); setWarn(null); };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    evs.forEach((e) => addEventListener(e, bump, { passive: true }));
    const limit = (bundle.kiosk.idle_seconds || 90) * 1000 * (qr ? 2 : 1);
    const warnMs = (bundle.kiosk.idle_warning_seconds || 15) * 1000;
    const timer = setInterval(() => {
      const left = limit - (Date.now() - last);
      if (left <= 0) { resetSession(); setIdle(true); setWarn(null); mapRef.current?.flyToArea('all'); }
      else if (left <= warnMs) setWarn(Math.ceil(left / 1000));
    }, 500);
    return () => { evs.forEach((e) => removeEventListener(e, bump)); clearInterval(timer); };
  }, [isKiosk, idle, qr, bundle, resetSession]);

  const select = useCallback((id: string | null, fly?: boolean) => {
    setSelectedId(id);
    if (id && fly) { const p = placeById.get(id); if (p) mapRef.current?.flyToPlace(p); }
  }, [placeById]);

  const ctx: AppCtx = {
    bundle: viewBundle, placeById, allPlaceById, isHidden, setShown, visOverride, locale, T, now, mode: appMode, origin, online, syncedAt, dataFrom: from,
    path: route.path, query: route.query, go, back, search, setSearch,
    highlight: (ids) => setHighlightIds(ids ? new Set(ids) : null),
    select, selectedId, map: mapRef, mapOk, route: routeState, setRoute,
    showQr: (u, title, note) => setQr({ url: u, title, note }),
    saved,
    toggleSaved: (id) => setSaved((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length >= LIST_MAX ? v : [...v, id])),
    clearSaved: () => setSaved([]),
    name: (p: Place) => pick(locale, p.name, p.name_en, { [locale]: p.i18n?.[locale as 'ko']?.name }),
    summary: (p: Place) => {
      if (locale === 'ja') return p.summary;
      const tr = locale === 'en' ? undefined : p.i18n?.[locale]?.summary;
      return tr ?? p.summary_en ?? `${p.summary}（Japanese only）`;
    },
    L: (ja: string, en?: string, extra?: Partial<Record<Locale, string>>) => pick(locale, ja, en, extra),
    intl: intlTag(locale),
  };

  const seg = route.path.split('/').filter(Boolean);
  let panel: React.ReactNode;
  switch (seg[0]) {
    case undefined: panel = <Home />; break;
    case 'food': panel = seg[1] ? <Results food={seg[1]} /> : <FoodPicker />; break;
    case 'results': panel = <Results />; break;
    case 'place': panel = <PlaceDetail id={seg[1]} />; break;
    case 'route': panel = <RoutePanel id={seg[1]} />; break;
    case 'events': panel = <EventsList />; break;
    case 'event': panel = <EventDetail id={seg[1]} />; break;
    case 'calendar': panel = <EventCalendar />; break;
    case 'explore': panel = <PlaceList listKey="explore" />; break;
    case 'stay': panel = <PlaceList listKey="stay" />; break;
    case 'souvenir': panel = <PlaceList listKey="souvenir" />; break;
    case 'furusato': panel = <Furusato />; break;
    case 'info': panel = <UsefulInfo />; break;
    case 'courses': panel = <Courses id={seg[1]} />; break;
    case 'go': panel = <MobileGo />; break;
    case 'pos': panel = <PositionEditor />; break; // 管理用：ピンの位置調整（リンクなし）
    case 'list': panel = <SavedList />; break;
    case 'fresh': panel = <FreshnessPanel />; break; // 管理用：情報の点検（リンクなし）
    case 'stats': panel = <StatsPanel />; break; // 管理用：利用状況（この端末の集計、リンクなし）
    default: panel = <Home />;
  }
  // 管理用の画面では非表示の施設も地図に出す（位置の確認・表示の切り替えのため）
  const visiblePlaces = useMemo(() => [...(route.path === '/pos' ? allPlaceById : placeById).values()], [placeById, allPlaceById, route.path]);
  const listFallback = !mapOk;
  const activeBottom = BOTTOM.find((b) => route.path.startsWith(b.path) || (b.key === 'gourmet' && (route.path.startsWith('/results'))))?.key;

  // お店に置くタブレット（?kiosk=1&shop=<施設ID>）：そのお店の多言語メニューだけを表示
  const shopId = url.get('shop');
  if (isKiosk && shopId && isPlaceId(shopId)) {
    return <Ctx.Provider value={ctx}><ShopKiosk id={shopId} locale={locale} setLocale={setLocale} home={bundle.kiosk.default_locale && isLocale(bundle.kiosk.default_locale) ? bundle.kiosk.default_locale : 'ja'} /></Ctx.Provider>;
  }
  // スマホ用メニュー（店舗のQR）：地図を読み込まず単独の画面で表示
  if (seg[0] === 'l' && !isKiosk) {
    return <Ctx.Provider value={ctx}><MobileList ids={parseListIds(seg[1])} locale={locale} setLocale={setLocale} /></Ctx.Provider>;
  }
  if (seg[0] === 'm' && !isKiosk) {
    return <Ctx.Provider value={ctx}><MobileMenu id={seg[1] ?? ''} locale={locale} setLocale={setLocale} /></Ctx.Provider>;
  }

  const brand = (
    <button type="button" className="brand" onClick={() => { resetSession(); mapRef.current?.flyToArea('all'); }} aria-label={`SHIKAOI 3D GUIDE — ${T.home}`}>
      <span className="brand-logo" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M3 25L12 11l5 7 4-5 8 12z" fill="#8DB37F" /><circle cx="23" cy="8" r="3" fill="#F6D58E" /><path d="M3 25h26" stroke="#F7F4EC" strokeWidth="2" /></svg></span>
      <span className="brand-text"><span className="brand-name">SHIKAOI</span><span className="brand-copy">3D GUIDE</span></span>
    </button>
  );
  const alertOn = bundle.alerts.some((a) => a.publication_status === 'published' && a.level !== 'info' && (!a.end_at || Date.parse(a.end_at) > now.getTime()));
  const pills = (
    <>
      {STATIC_TRIAL && <span className="pill pill-warn">{T.trialPill}</span>}
      {!online && <span className="pill pill-warn">{T.offline}・{T.lastSync} {new Date(syncedAt).toLocaleString(intlTag(locale), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>}
      {alertOn && <button type="button" className="pill pill-alert" onClick={() => go('/')}><Icon name="alert" /> {T.notices}</button>}
    </>
  );
  const curLang = LOCALES.find((l) => l.id === locale)?.label;
  const textButton = (
    <button type="button" className={`text-btn${bigText ? ' is-on' : ''}`} aria-pressed={bigText} aria-label={T.textLarge} title={T.textSize} data-testid="text-size" onClick={() => setBigText((v) => !v)}>
      <Icon name="text" /><span className="nav-label">{T.textLarge}</span>
    </button>
  );
  const langButton = (
    <div className="lang-wrap">
      <button type="button" className="lang-btn" onClick={() => setLangOpen((v) => !v)} aria-expanded={langOpen} aria-haspopup="menu" aria-label={`${T.lang}：${curLang}`} data-testid="lang-toggle">
        <Icon name="globe" /><span className="lang-cur">{curLang}</span>
      </button>
      {langOpen && (
        <div className="lang-menu" role="menu" aria-label={T.lang} data-testid="lang-menu">
          <p className="lang-head">Language・言語</p>
          {LOCALES.map((l) => (
            <button type="button" role="menuitemradio" aria-checked={locale === l.id} key={l.id} lang={l.html} className={locale === l.id ? 'is-on' : ''} data-lang={l.id}
              onClick={() => { setLocale(l.id); setLangOpen(false); track('language', { locale: l.id }); }}>{l.label}{locale === l.id && <Icon name="check" />}</button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <Ctx.Provider value={ctx}>
      <div className={`app mode-${appMode}${compact ? ' is-compact' : ' is-wide'}${listFallback ? ' no-map' : ''}${idle ? ' is-idle' : ''}${bigText ? ' text-big' : ''}`}>
        {compact && (
          <header className="topbar">
            {brand}
            <div className="topbar-right">{pills}{textButton}{langButton}</div>
          </header>
        )}
        {(appMode !== 'mobile' || route.path !== '/go') && (
          <nav className={`nav ${compact ? 'is-bar' : 'is-rail'}`} aria-label={T.categories}>
            {!compact && brand}
            <div className="nav-items">
              <button type="button" className={`nav-btn${route.path === '/' ? ' is-on' : ''}`} data-cat="home" aria-label={T.home} onClick={() => { stack.current = []; go('/'); }}>
                <span className="nav-ico"><Icon name="home" /></span><span className="nav-label">{T.home}</span>
              </button>
              {BOTTOM.map((b) => (
                <button type="button" key={b.key} className={`nav-btn${activeBottom === b.key ? ' is-on' : ''}`} data-cat={b.key} onClick={() => { stack.current = []; go(b.path); }}>
                  <span className="nav-ico"><Icon name={b.icon as 'eat'} /></span><span className="nav-label">{T[b.label]}</span>
                </button>
              ))}
            </div>
            {!compact && <div className="nav-foot">{textButton}{langButton}</div>}
          </nav>
        )}
        <main className="stage">
          <div className="map-wrap">
            {mapOk ? (
              <MapView ref={mapRef} places={visiblePlaces} highlightIds={highlightIds} selectedId={selectedId} origin={origin} route={routeState?.result?.ok ? routeState.result.geometry : null}
                baseStyle={baseStyle} season={season} terrain={terrain} locale={locale}
                onSelect={(id) => { if (route.path !== '/pos') go(`/place/${id}`); }}
                onError={(k) => { if (k === 'lost') onContextLost(); else if (k === 'webgl') { setMapOk(false); track('error', { kind: 'webgl' }); } else setTileWarn(true); }} />
            ) : (
              <div className="map-fallback" data-testid="map-fallback">
                <p className="notice notice-info">{T.mapUnavailable}</p>
                <div className="list">{visiblePlaces.filter((p) => !highlightIds || highlightIds.has(p.id)).slice(0, 40).map((p) => <PlaceCard key={p.id} p={p} />)}</div>
              </div>
            )}
            {mapOk && (
              <>
                <div className="map-areas" role="group" aria-label={T.areas}>
                  {(Object.keys(AREAS) as AreaKey[]).map((a) => <button type="button" key={a} onClick={() => mapRef.current?.flyToArea(a)}>{pick(locale, AREAS[a].label, AREAS[a].label_en, AREAS[a].label_i18n)}</button>)}
                </div>
                <div className="map-ctrl" role="group" aria-label={T.mapControls}>
                  <button type="button" onClick={() => mapRef.current?.zoom(1)} aria-label={T.zoomIn}><Icon name="plus" /></button>
                  <button type="button" onClick={() => mapRef.current?.zoom(-1)} aria-label={T.zoomOut}><Icon name="minus" /></button>
                  <button type="button" onClick={() => mapRef.current?.resetNorth()} aria-label={T.resetNorth}><Icon name="compass" /></button>
                  <button type="button" onClick={() => setLayersOpen((v) => !v)} aria-label={T.mapLayers} aria-expanded={layersOpen}><Icon name="layers" /></button>
                  {!isKiosk && 'geolocation' in navigator && (
                    <button type="button" aria-label={T.myLocation} onClick={() => navigator.geolocation.getCurrentPosition((pos) => setGps({ lng: pos.coords.longitude, lat: pos.coords.latitude }), () => setGps(null), { enableHighAccuracy: true, timeout: 10000 })}><Icon name="pin" /></button>
                  )}
                </div>
                {layersOpen && (
                  <div className="layer-sheet" role="dialog" aria-label={T.mapLayers}>
                    <div className="seg small">{(['tourism', 'photo', 'simple', 'flat'] as BaseStyle[]).map((s) => <button type="button" key={s} className={baseStyle === s ? 'is-on' : ''} onClick={() => setBaseStyle(s)}>{T[({ tourism: 'styleTourism', photo: 'stylePhoto', simple: 'styleSimple', flat: 'styleFlat' } as const)[s]]}</button>)}</div>
                    <div className="seg small">{(['spring', 'summer', 'autumn', 'winter'] as Season[]).map((s) => <button type="button" key={s} className={season === s ? 'is-on' : ''} onClick={() => setSeason(s)}>{T[s]}</button>)}</div>
                    <label className="toggle"><input type="checkbox" checked={terrain} onChange={(e) => setTerrain(e.target.checked)} /> {T.terrain3d}</label>
                    <p className="hint">{T.seasonFx}</p>
                  </div>
                )}
                {!compact && <div className="map-status">{pills}</div>}
                {tileWarn && <div className="map-warn" role="status">{T.tileWarn}</div>}
                <div className="map-legend">{T.buildingHeight}</div>
                {saved.length > 0 && route.path !== '/list' && (
                  <button type="button" className="saved-fab" data-testid="saved-fab" onClick={() => go('/list')}><Icon name="heartFill" /> {T.savedTitle} <b>{saved.length}</b></button>
                )}
              </>
            )}
          </div>
          <aside className="panel" aria-live="polite"><Fragment key={route.path}>{panel}</Fragment></aside>
        </main>


        {qr && <QrModal url={qr.url} title={qr.title} note={qr.note} onClose={() => setQr(null)} />}
        {warn != null && !idle && (
          <div className="idle-warn" role="alertdialog" aria-live="assertive" data-testid="idle-warning">
            <p>{T.idleWarn}（{warn}）</p>
            <button type="button" className="btn btn-primary btn-xl" onClick={() => setWarn(null)}>{T.keepUsing}</button>
          </div>
        )}
        {idle && <Signage onStart={(target) => { setIdle(false); track('session_start', {}); mapRef.current?.stopOrbit(); mapRef.current?.flyToArea('all'); if (target) location.hash = target; }} />}
      </div>
    </Ctx.Provider>
  );
}
