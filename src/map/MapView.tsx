import { DICTS, pick, type Locale } from '../app/i18n.ts';
import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import maplibregl, { type Map as MlMap, type Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Place } from '../domain/types.ts';
import { registerGsiDemProtocol } from './gsiDem.ts';
import { AREAS, buildStyle, type AreaKey, type BaseStyle, type Season } from './style.ts';
import { kindMeta } from '../ui/meta.ts';

/** これより寄ると地形表示を外す／これより引いたら戻す */
export const TERRAIN_OFF_ZOOM = 17.2;
export const TERRAIN_ON_ZOOM = 16.8;

export interface MapHandle {
  flyToPlace(p: Place): void;
  /** 建物が見える距離まで寄る */
  closeUp(p: Place): void;
  flyToArea(a: AreaKey): void;
  fitRoute(geom: [number, number][]): void;
  resetNorth(): void;
  zoom(delta: number): void;
  playRoute(geom: [number, number][]): void;
  stopRoute(): void;
  startOrbit(center?: [number, number]): void;
  stopOrbit(): void;
  /** 位置調整：指定したピンだけをドラッグで動かせるようにする（null で解除） */
  setDraggable(id: string | null, onMove?: (id: string, lng: number, lat: number) => void): void;
  /** 真上から建物が見える距離まで寄る（位置調整用） */
  topDown(p: { lng: number; lat: number }): void;
  /** ピンの表示位置を変える（データは変えない） */
  movePin(id: string, lng: number, lat: number): void;
}

interface Props {
  places: Place[];
  highlightIds: Set<string> | null;
  selectedId: string | null;
  origin: { lng: number; lat: number } | null;
  route: [number, number][] | null;
  baseStyle: BaseStyle;
  season: Season;
  terrain: boolean;
  locale: Locale;
  onSelect(id: string): void;
  onError(kind: 'webgl' | 'tiles' | 'lost'): void;
  onReady?(): void;
}

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const MapView = forwardRef<MapHandle, Props>(function MapView(props, ref) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { m: Marker; el: HTMLButtonElement }>());
  const clusterMarkers = useRef<Marker[]>([]);
  const originMarker = useRef<Marker | null>(null);
  const anim = useRef<number | null>(null);
  const orbit = useRef<number | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [ready, setReady] = useState(false);
  const styleKey = `${props.baseStyle}|${props.season}|${props.terrain}`;

  // 初期化
  useEffect(() => {
    registerGsiDemProtocol();
    let m: MlMap;
    try {
      m = new maplibregl.Map({
        container: el.current!,
        style: buildStyle(props.baseStyle, props.season, { terrain: props.terrain }),
        center: AREAS.all.center, zoom: AREAS.all.zoom, pitch: AREAS.all.pitch, bearing: AREAS.all.bearing,
        maxPitch: 80, minZoom: 8.5, maxZoom: 20,
        maxBounds: [[142.55, 42.85], [143.55, 43.55]],
        attributionControl: { compact: false },
        // 高解像度のタブレットではアンチエイリアスを切って GPU・メモリ負荷を下げる。
        // 描画解像度（pixelRatio）は下げない：MapLibre のピンの隠れ判定が端末の解像度を前提にしており、
        // ずらすと山に隠れていないピンまで半透明になる（2026-12-19 実機で確認）。
        canvasContextAttributes: { antialias: (window.devicePixelRatio || 1) < 1.5 },
        fadeDuration: 150,
      });
    } catch (err) {
      console.warn('[map] init failed:', err);
      props.onError('webgl');
      return;
    }
    map.current = m;
    // 経路GeoJSONの読み込み完了時に地形テクスチャを作り直す（refreshDrape参照）
    m.on('sourcedata', (e) => { if ((e.sourceId === 'route' || e.sourceId === 'route-progress') && e.isSourceLoaded) refreshDrape(m); });
    let tileErrors = 0;
    m.on('error', (e) => {
      const msg = String((e as { error?: Error }).error?.message ?? '');
      console.warn('[map] error:', msg);
      if (/webgl/i.test(msg)) propsRef.current.onError('webgl');
      else if (++tileErrors === 8) propsRef.current.onError('tiles');
    });
    // 'load' は全タイル読込完了まで発火しないため、待機画面の周回アニメ中は来ないことがある。
    // スタイルが使える時点（style.load）で準備完了とし、経路・現在地マーカーを描けるようにする。
    let readyFired = false;
    const markReady = () => { if (readyFired) return; readyFired = true; setReady(true); propsRef.current.onReady?.(); };
    m.on('style.load', markReady);
    m.on('load', markReady);
    m.on('zoomend', () => updateClusters());
    // 建物レベルまで寄ると、地形（標高）表示のままでは地表が描画されなくなる（MapLibre＋DEM最大ズーム14の組合せ）。
    // 鹿追の市街地・施設周辺は平坦なため、ズーム17超では地形表示を一時的に外し、引いたら戻す（ヒステリシス付き）。
    m.on('zoom', () => syncTerrainForZoom(m));
    m.on('style.load', () => syncTerrainForZoom(m, true));
    m.on('moveend', () => updateClusters());
    // 長時間稼働：WebGLコンテキスト喪失（メモリ不足など）。案内端末は再読み込みで復旧、それ以外は一覧へフォールバック
    const onLost = () => propsRef.current.onError('lost');
    m.getCanvas().addEventListener('webglcontextlost', onLost);
    return () => {
      // remove() は意図的にコンテキストを破棄するため、障害判定のリスナーを先に外す
      m.getCanvas().removeEventListener('webglcontextlost', onLost);
      stopAnim(); m.remove(); map.current = null; markers.current.clear();
    };
  }, []);

  // スタイル切替（季節・ベース・地形）
  const firstStyle = useRef(true);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (firstStyle.current) { firstStyle.current = false; return; }
    m.setStyle(buildStyle(props.baseStyle, props.season, { terrain: props.terrain }), { diff: false });
    m.once('styledata', () => drawRoute(propsRef.current.route));
    if (props.baseStyle === 'flat') m.easeTo({ pitch: 0, bearing: 0, duration: 600 });
  }, [styleKey]);

  // マーカー
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const want = new Set(props.places.map((p) => p.id));
    for (const [id, mk] of markers.current) if (!want.has(id)) { mk.m.remove(); markers.current.delete(id); }
    for (const p of props.places) {
      let mk = markers.current.get(p.id);
      if (!mk) {
        const b = document.createElement('button');
        b.className = 'pin';
        b.type = 'button';
        b.dataset.id = p.id;
        const meta = kindMeta(p);
        b.style.setProperty('--pin', meta.color);
        b.innerHTML = `<span class="pin-dot" aria-hidden="true">${meta.icon}</span><span class="pin-label"></span>`;
        b.addEventListener('click', (ev) => { ev.stopPropagation(); propsRef.current.onSelect(p.id); });
        const marker = new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m);
        mk = { m: marker, el: b };
        markers.current.set(p.id, mk);
      }
      const name = pick(props.locale, p.name, p.name_en, { [props.locale]: p.i18n?.[props.locale as 'ko']?.name });
      mk.el.querySelector('.pin-label')!.textContent = name;
      mk.el.setAttribute('aria-label', name);
      const hl = props.highlightIds;
      mk.el.classList.toggle('is-dim', !!hl && !hl.has(p.id));
      mk.el.classList.toggle('is-hit', !!hl && hl.has(p.id));
      mk.el.classList.toggle('is-selected', props.selectedId === p.id);
      mk.m.getElement().style.zIndex = props.selectedId === p.id ? '30' : hl?.has(p.id) ? '20' : '10';
    }
    updateClusters();
  }, [props.places, props.highlightIds, props.selectedId, props.locale, ready]);

  // 出発地マーカー
  useEffect(() => {
    const m = map.current;
    if (!m || !props.origin) return;
    if (!originMarker.current) {
      const d = document.createElement('div');
      d.className = 'origin-pin';
      d.innerHTML = '<span></span>';
      originMarker.current = new maplibregl.Marker({ element: d }).setLngLat([props.origin.lng, props.origin.lat]).addTo(m);
    } else originMarker.current.setLngLat([props.origin.lng, props.origin.lat]);
    const span = originMarker.current.getElement().querySelector('span');
    if (span) span.textContent = DICTS[props.locale].myLocation;
  }, [props.origin, ready, props.locale]);

  // 経路
  useEffect(() => { if (ready) drawRoute(props.route); }, [props.route, ready]);

  // 地形（3D）表示中は線レイヤーが地形テクスチャに焼き込まれるため、後から追加・更新した
  // GeoJSON がテクスチャに反映されないことがある。テクスチャを破棄して再描画させる。
  const routeRetry = useRef<number | undefined>(undefined);
  function refreshDrape(m: MlMap) {
    (m as unknown as { terrain?: { tileManager?: { freeRtt?: () => void } } }).terrain?.tileManager?.freeRtt?.();
    m.triggerRepaint();
  }
  function refreshDrapeSoon(m: MlMap) {
    refreshDrape(m);
    // カメラ移動・タイル読込と重なると取りこぼすため、移動完了後と少し後にも再生成する
    m.once('moveend', () => refreshDrape(m));
    for (const ms of [400, 1500]) window.setTimeout(() => { if (map.current === m) refreshDrape(m); }, ms);
  }

  function drawRoute(geom: [number, number][] | null) {
    const m = map.current;
    // タイル読み込み完了（idle）を待たず、スタイルが使える状態になった時点で描く
    // スタイル切替（待機画面の季節演出等）直後は styledata が先に来て未完了のことがあるため、短い間隔で再試行する
    if (!m) return;
    const styleReady = !!(m as unknown as { style?: { _loaded?: boolean } }).style?._loaded;
    if (!styleReady) {
      window.clearTimeout(routeRetry.current);
      routeRetry.current = window.setTimeout(() => { if (map.current === m) drawRoute(propsRef.current.route); }, 150);
      return;
    }
    const data = { type: 'FeatureCollection' as const, features: geom ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: geom } }] : [] };
    const src = m.getSource('route') as maplibregl.GeoJSONSource | undefined;
    if (el.current) el.current.dataset.route = geom ? 'drawn' : 'none'; // 試験・診断用（描画済みか）
    if (src) { src.setData(data); refreshDrapeSoon(m); return; }
    // 3D建物（fill-extrusion）より後ろに置くと地形ドレープ時に描画されないため、その手前に挿入する
    const before = m.getLayer('buildings-3d') ? 'buildings-3d' : undefined;
    m.addSource('route', { type: 'geojson', data, lineMetrics: true });
    m.addSource('route-progress', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 14] } }, before);
    m.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3478E5', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 16, 9] } }, before);
    m.addLayer({ id: 'route-progress', type: 'circle', source: 'route-progress', paint: { 'circle-radius': 9, 'circle-color': '#3478E5', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } }, before);
    refreshDrapeSoon(m);
  }

  // ピンの簡易クラスタリング（画面上で近接するピンをまとめる）
  function updateClusters() {
    const m = map.current;
    if (!m) return;
    for (const c of clusterMarkers.current) c.remove();
    clusterMarkers.current = [];
    const { selectedId, highlightIds } = propsRef.current;
    const pts = [...markers.current.entries()].map(([id, mk]) => ({ id, mk, p: m.project(mk.m.getLngLat()) }));
    const R = 46;
    const used = new Set<string>();
    // 道の駅は目印として、まとめ表示（+N）の代表に優先して出す
    const landmark = new Set(propsRef.current.places.filter((p) => p.kinds.includes('roadside_station')).map((p) => p.id));
    const priority = (id: string) => (id === selectedId ? 2 : highlightIds?.has(id) ? 1 : landmark.has(id) && !highlightIds ? 1 : 0);
    pts.sort((a, b) => priority(b.id) - priority(a.id));
    for (const a of pts) {
      if (used.has(a.id)) continue;
      used.add(a.id);
      a.mk.el.classList.remove('is-clustered');
      const group = pts.filter((b) => !used.has(b.id) && Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < R && priority(b.id) < 2);
      if (group.length === 0) continue;
      for (const b of group) { used.add(b.id); b.mk.el.classList.add('is-clustered'); }
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'cluster';
      d.textContent = `+${group.length}`;
      { const D = DICTS[propsRef.current.locale]; d.setAttribute('aria-label', `${group.length + 1} ${D.results} — ${D.zoomIn}`); }
      const ll = a.mk.m.getLngLat();
      d.addEventListener('click', () => m.easeTo({ center: ll, zoom: Math.min(m.getZoom() + 2, 18.5), duration: prefersReducedMotion() ? 0 : 700 }));
      clusterMarkers.current.push(new maplibregl.Marker({ element: d, anchor: 'bottom-left', offset: [10, -30] }).setLngLat(ll).addTo(m));
    }
  }

  function syncTerrainForZoom(m: MlMap, force = false) {
    const p = propsRef.current;
    const wantSpec = p.terrain && p.baseStyle !== 'flat';
    if (!wantSpec || !m.getSource('gsi-dem')) return;
    const z = m.getZoom();
    const has = !!m.getTerrain();
    const want = has ? z < TERRAIN_OFF_ZOOM : z < TERRAIN_ON_ZOOM;
    if (want === has && !force) return;
    if (want !== has) m.setTerrain(want ? { source: 'gsi-dem', exaggeration: 1 } : null);
  }

  function stopAnim() {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
    if (orbit.current) cancelAnimationFrame(orbit.current);
    orbit.current = null;
  }

  useImperativeHandle(ref, () => ({
    flyToPlace(p) {
      const m = map.current; if (!m) return;
      stopAnim();
      const flat = propsRef.current.baseStyle === 'flat';
      m.flyTo({ center: [p.lng, p.lat], zoom: p.area === 'shikaribetsu' ? 15.2 : 16.8, pitch: flat ? 0 : 60, bearing: m.getBearing(), duration: prefersReducedMotion() ? 0 : 2200, essential: false, padding: { right: 0, left: 0, top: 80, bottom: 40 } });
    },
    closeUp(p) {
      const m = map.current; if (!m) return;
      stopAnim();
      const flat = propsRef.current.baseStyle === 'flat';
      m.flyTo({ center: [p.lng, p.lat], zoom: 18.6, pitch: flat ? 0 : 62, bearing: m.getBearing(), duration: prefersReducedMotion() ? 0 : 2400, essential: false });
    },
    flyToArea(a) {
      const m = map.current; if (!m) return;
      stopAnim();
      const v = AREAS[a];
      m.flyTo({ center: v.center, zoom: v.zoom, pitch: propsRef.current.baseStyle === 'flat' ? 0 : v.pitch, bearing: v.bearing, duration: prefersReducedMotion() ? 0 : 2000 });
    },
    fitRoute(geom) {
      const m = map.current; if (!m || geom.length < 2) return;
      const b = new maplibregl.LngLatBounds(geom[0], geom[0]);
      for (const c of geom) b.extend(c);
      m.fitBounds(b, { padding: 70, pitch: propsRef.current.baseStyle === 'flat' ? 0 : 45, duration: prefersReducedMotion() ? 0 : 1600, maxZoom: 17 });
    },
    resetNorth() { map.current?.easeTo({ bearing: 0, pitch: propsRef.current.baseStyle === 'flat' ? 0 : 50, duration: 600 }); },
    zoom(d) { const m = map.current; if (m) m.easeTo({ zoom: m.getZoom() + d, duration: 300 }); },
    playRoute(geom) {
      const m = map.current; if (!m || geom.length < 2) return;
      stopAnim();
      const total = geom.length;
      const durMs = Math.min(24000, Math.max(8000, total * 12));
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / durMs);
        const i = Math.floor(k * (total - 1));
        const c = geom[i];
        const ahead = geom[Math.min(total - 1, i + 12)];
        const bearing = (Math.atan2(ahead[0] - c[0], ahead[1] - c[1]) * 180) / Math.PI;
        (m.getSource('route-progress') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } });
        m.jumpTo({ center: c, zoom: 15, pitch: propsRef.current.baseStyle === 'flat' ? 0 : 62, bearing: m.getBearing() + ((((bearing - m.getBearing()) % 360) + 540) % 360 - 180) * 0.06 });
        if (k < 1) anim.current = requestAnimationFrame(step);
        else anim.current = null;
      };
      anim.current = requestAnimationFrame(step);
    },
    stopRoute() {
      stopAnim();
      (map.current?.getSource('route-progress') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [] });
    },
    startOrbit(center) {
      const m = map.current; if (!m || prefersReducedMotion()) return;
      stopAnim();
      // 待機画面：地平線が入りすぎない角度で、ゆっくり回す。毎フレーム描き直さず約12fpsに抑える（発熱・タイル読込の負荷対策）
      if (center) m.jumpTo({ center, zoom: 11.4, pitch: 55 });
      let last = performance.now();
      const step = (now: number) => {
        const dt = now - last;
        if (dt >= 80) { last = now; m.setBearing(m.getBearing() + Math.min(dt, 400) * 0.003); }
        orbit.current = requestAnimationFrame(step);
      };
      orbit.current = requestAnimationFrame(step);
    },
    stopOrbit() { if (orbit.current) cancelAnimationFrame(orbit.current); orbit.current = null; },
    setDraggable(id, onMove) {
      for (const [pid, mk] of markers.current) {
        const on = pid === id;
        mk.m.setDraggable(on);
        mk.m.off('dragend', (mk as { onDrag?: () => void }).onDrag ?? (() => {}));
        mk.el.classList.toggle('is-dragging', on);
        if (on && onMove) {
          const f = () => { const ll = mk.m.getLngLat(); onMove(pid, ll.lng, ll.lat); };
          (mk as { onDrag?: () => void }).onDrag = f;
          mk.m.on('dragend', f);
        }
      }
    },
    topDown(p) { map.current?.flyTo({ center: [p.lng, p.lat], zoom: 18.6, pitch: 0, bearing: 0, duration: prefersReducedMotion() ? 0 : 1600 }); },
    movePin(id, lng, lat) { markers.current.get(id)?.m.setLngLat([lng, lat]); },
  }), []);

  return <div ref={el} className="map" role="region" aria-label={DICTS[props.locale].map3d} />;
});
