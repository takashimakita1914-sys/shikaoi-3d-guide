import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    pale: { type: 'raster', tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 18, attribution: '地理院タイル（淡色地図）' },
    photo: { type: 'raster', tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'], tileSize: 256, maxzoom: 18, attribution: '地理院タイル（全国最新写真）' },
  },
  layers: [
    { id: 'photo', type: 'raster', source: 'photo', layout: { visibility: 'none' } },
    { id: 'pale', type: 'raster', source: 'pale' },
  ],
};

/**
 * 座標の指定。mode=point はクリックで1点、mode=line はクリックで頂点を追加。
 * 位置の精度は担当者が航空写真で確認できるよう、写真表示に切り替えられる。
 */
export function MapPicker({ mode, value, onChange, height = 320 }: { mode: 'point' | 'line'; value: [number, number][]; onChange(v: [number, number][]): void; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const cb = useRef(onChange); cb.current = onChange;
  const val = useRef(value); val.current = value;

  useEffect(() => {
    if (!el.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: el.current, style: STYLE, center: value[0] ?? [142.9888, 43.099], zoom: value.length ? 15 : 11, attributionControl: { compact: true } });
    } catch { el.current.textContent = '地図を表示できません（WebGL非対応）。座標を数値で入力してください。'; return; }
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    m.on('click', (e) => {
      const p: [number, number] = [Math.round(e.lngLat.lng * 1e6) / 1e6, Math.round(e.lngLat.lat * 1e6) / 1e6];
      cb.current(mode === 'point' ? [p] : [...val.current, p]);
    });
    m.on('load', () => {
      m.addSource('line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'line', type: 'line', source: 'line', paint: { 'line-color': '#c0392b', 'line-width': 5, 'line-opacity': 0.8 } });
      draw();
    });
    map.current = m;
    return () => { markers.current.forEach((x) => x.remove()); markers.current = []; m.remove(); map.current = null; };
  }, []);

  function draw() {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((x) => x.remove());
    markers.current = value.map((c, i) => {
      const mk = new maplibregl.Marker({ color: mode === 'point' ? '#1f6f5c' : '#c0392b', draggable: true }).setLngLat(c).addTo(m);
      mk.on('dragend', () => { const ll = mk.getLngLat(); const next = [...val.current]; next[i] = [Math.round(ll.lng * 1e6) / 1e6, Math.round(ll.lat * 1e6) / 1e6]; cb.current(next); });
      return mk;
    });
    const src = m.getSource('line') as maplibregl.GeoJSONSource | undefined;
    src?.setData({ type: 'FeatureCollection', features: value.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: value } }] : [] });
  }
  useEffect(draw, [JSON.stringify(value)]);

  const toggle = () => {
    const m = map.current; if (!m) return;
    const on = m.getLayoutProperty('photo', 'visibility') === 'visible';
    m.setLayoutProperty('photo', 'visibility', on ? 'none' : 'visible');
    m.setLayoutProperty('pale', 'visibility', on ? 'visible' : 'none');
  };
  return (
    <div className="picker">
      <div ref={el} style={{ height }} className="picker-map" />
      <div className="picker-bar">
        <button type="button" onClick={toggle}>地図／航空写真</button>
        {mode === 'line' && <><button type="button" onClick={() => onChange(value.slice(0, -1))} disabled={!value.length}>最後の点を取消</button><button type="button" onClick={() => onChange([])} disabled={!value.length}>全消去</button></>}
        {value[0] && <button type="button" onClick={() => map.current?.flyTo({ center: value[0], zoom: 16 })}>位置へ移動</button>}
        <span className="muted">{mode === 'point' ? '地図をクリック（またはピンをドラッグ）で位置を指定' : 'クリックで区間の点を順に追加'}</span>
      </div>
    </div>
  );
}
