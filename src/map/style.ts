import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export type BaseStyle = 'tourism' | 'photo' | 'simple' | 'flat';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

const GSI = 'https://cyberjapandata.gsi.go.jp/xyz';
export const ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">出典：国土地理院（地理院タイル・ベクトルタイル・標高タイル）</a>';

// 季節演出（航空写真の色調補正。実際の積雪・紅葉状況ではない）
const SEASON_TONE: Record<Season, { sat: number; hue: number; bmin: number; bmax: number; con: number }> = {
  spring: { sat: 0.15, hue: -6, bmin: 0.06, bmax: 1, con: 0.02 },
  summer: { sat: 0.2, hue: 0, bmin: 0.02, bmax: 1, con: 0.06 },
  autumn: { sat: 0.25, hue: 22, bmin: 0.04, bmax: 1, con: 0.08 },
  winter: { sat: -0.4, hue: -4, bmin: 0.16, bmax: 1, con: 0.04 },
};

const BUILDING_HEIGHT = ['match', ['get', 'vt_code'], 3102, 10, 3103, 24, 3111, 4, 5] as unknown as number;

export function buildStyle(base: BaseStyle, season: Season, opts: { terrain: boolean }): StyleSpecification {
  const tone = SEASON_TONE[season];
  const layers: LayerSpecification[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': '#EDE7DB' } },
  ];
  if (base === 'tourism' || base === 'photo') {
    layers.push({
      id: 'photo', type: 'raster', source: 'gsi-photo',
      paint: base === 'photo'
        ? { 'raster-fade-duration': 200 }
        : { 'raster-saturation': tone.sat, 'raster-hue-rotate': tone.hue, 'raster-brightness-min': tone.bmin, 'raster-brightness-max': tone.bmax, 'raster-contrast': tone.con, 'raster-fade-duration': 200 },
    });
  } else if (base === 'simple') {
    layers.push({ id: 'pale', type: 'raster', source: 'gsi-pale', paint: { 'raster-saturation': -0.2 } });
  } else {
    layers.push({ id: 'std', type: 'raster', source: 'gsi-std' });
  }
  if (base !== 'flat') {
    layers.push({
      id: 'hillshade', type: 'hillshade', source: 'gsi-dem-hs',
      paint: { 'hillshade-shadow-color': '#173D32', 'hillshade-highlight-color': '#F7F8F6', 'hillshade-accent-color': '#26332F', 'hillshade-exaggeration': base === 'simple' ? 0.55 : 0.28, 'hillshade-illumination-direction': 315 },
    });
  }
  // 道路（描画用。経路計算用のグラフとは別データ）
  if (base !== 'flat') {
    layers.push(
      { id: 'road-casing', type: 'line', source: 'gsi-vt', 'source-layer': 'RdCL', minzoom: 11,
        filter: ['in', ['get', 'vt_rdctg'], ['literal', ['国道', '都道府県道']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': 'rgba(23,61,50,0.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 16, 9] } },
      { id: 'road-minor', type: 'line', source: 'gsi-vt', 'source-layer': 'RdCL', minzoom: 13,
        filter: ['!', ['in', ['get', 'vt_rdctg'], ['literal', ['国道', '都道府県道']]]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': base === 'simple' ? '#ffffff' : 'rgba(247,248,246,0.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 17, 4] } },
      { id: 'road-major', type: 'line', source: 'gsi-vt', 'source-layer': 'RdCL', minzoom: 9,
        filter: ['in', ['get', 'vt_rdctg'], ['literal', ['国道', '都道府県道']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['match', ['get', 'vt_rdctg'], '国道', '#F6D58E', '#FFFFFF'], 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 16, 6], 'line-opacity': 0.92 } },
    );
    layers.push({
      id: 'buildings-3d', type: 'fill-extrusion', source: 'gsi-vt', 'source-layer': 'BldA', minzoom: 14.5,
      paint: {
        'fill-extrusion-color': season === 'winter' ? '#E9ECEA' : '#EDE7DB',
        'fill-extrusion-height': BUILDING_HEIGHT,
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.5, 0.92, 17, 0.8, 18.5, 0.55],
        'fill-extrusion-vertical-gradient': true,
      },
    });
  }
  return {
    version: 8,
    sources: {
      'gsi-photo': { type: 'raster', tiles: [`${GSI}/seamlessphoto/{z}/{x}/{y}.jpg`], tileSize: 256, maxzoom: 18, attribution: ATTRIBUTION },
      'gsi-pale': { type: 'raster', tiles: [`${GSI}/pale/{z}/{x}/{y}.png`], tileSize: 256, maxzoom: 18, attribution: ATTRIBUTION },
      'gsi-std': { type: 'raster', tiles: [`${GSI}/std/{z}/{x}/{y}.png`], tileSize: 256, maxzoom: 18, attribution: ATTRIBUTION },
      'gsi-vt': { type: 'vector', tiles: [`${GSI}/optimal_bvmap-v1/{z}/{x}/{y}.pbf`], minzoom: 4, maxzoom: 16, attribution: ATTRIBUTION },
      'gsi-dem': { type: 'raster-dem', tiles: ['gsidem://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium', attribution: ATTRIBUTION },
      'gsi-dem-hs': { type: 'raster-dem', tiles: ['gsidem://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium' },
    },
    layers,
    terrain: opts.terrain && base !== 'flat' ? { source: 'gsi-dem', exaggeration: 1 } : undefined,
    sky: {
      'sky-color': season === 'winter' ? '#cfdde6' : '#8fc3e0',
      'horizon-color': '#F7F8F6',
      'fog-color': '#F7F8F6',
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.7,
      'fog-ground-blend': 0.2,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 12, 0.6, 15, 0],
    },
  } as StyleSpecification;
}

export const AREAS = {
  all: { center: [143.045, 43.17] as [number, number], zoom: 10.6, pitch: 52, bearing: -18, label: '町全体', label_en: 'Whole town', label_i18n: { 'zh-Hant': '全町', 'zh-Hans': '全町', ko: '마을 전체' } },
  town: { center: [142.9885, 43.1005] as [number, number], zoom: 14.6, pitch: 58, bearing: -20, label: '鹿追市街地', label_en: 'Town center', label_i18n: { 'zh-Hant': '鹿追市區', 'zh-Hans': '鹿追市区', ko: '시카오이 시가지' } },
  urimaku: { center: [143.03, 43.172] as [number, number], zoom: 13.4, pitch: 56, bearing: -10, label: '瓜幕', label_en: 'Urimaku', label_i18n: { 'zh-Hant': '瓜幕', 'zh-Hans': '瓜幕', ko: '우리마쿠' } },
  shikaribetsu: { center: [143.108, 43.262] as [number, number], zoom: 12.6, pitch: 62, bearing: 20, label: '然別湖', label_en: 'Lake Shikaribetsu', label_i18n: { 'zh-Hant': '然別湖', 'zh-Hans': '然别湖', ko: '시카리베쓰호' } },
};
export type AreaKey = keyof typeof AREAS;

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
