#!/usr/bin/env node
// 国土地理院 最適化ベクトルタイル（optimal_bvmap-v1, z14）の道路中心線（RdCL）から
// 経路探索用の道路グラフを作る。描画用データとは別に保持する（仕様 §7）。
//
// 出典: 国土地理院ベクトルタイル（https://maps.gsi.go.jp/development/vt.html）
//   利用規約: 国土地理院コンテンツ利用規約（出典明示で複製・加工可）
// 使い方: node scripts/build-road-graph.mjs [--cache <dir>]
// 出力: public/data/roads.json （ノード座標・エッジ・道路種別）
import fs from 'node:fs';
import path from 'node:path';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader as Pbf } from 'pbf';

const Z = 14;
const BBOX = { w: 142.90, s: 43.05, e: 143.20, n: 43.35 }; // 鹿追町の主要施設（市街地〜瓜幕〜然別湖・然別峡）を包含
const URL = (x, y) => `https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/${Z}/${x}/${y}.pbf`;
const cacheArg = process.argv.indexOf('--cache');
const CACHE = cacheArg > 0 ? process.argv[cacheArg + 1] : path.resolve('.cache/gsi-tiles');
fs.mkdirSync(CACHE, { recursive: true });

const lng2x = (lng) => Math.floor(((lng + 180) / 360) * 2 ** Z);
const lat2y = (lat) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tile(x, y) {
  const f = path.join(CACHE, `${Z}-${x}-${y}.pbf`);
  if (fs.existsSync(f)) return fs.readFileSync(f);
  for (let i = 0; i < 4; i++) {
    const res = await fetch(URL(x, y), { headers: { 'user-agent': 'shikaoi-3d-guide-build/0.1' } });
    if (res.status === 404) { fs.writeFileSync(f, ''); return Buffer.alloc(0); }
    if (res.ok) { const b = Buffer.from(await res.arrayBuffer()); fs.writeFileSync(f, b); await sleep(120); return b; }
    await sleep(1000 * 2 ** i);
  }
  throw new Error(`tile fetch failed ${x}/${y}`);
}

// 道路種別ごとの想定速度（km/h）。推定値であり、実際の所要時間は天候・交通で変動する。
const SPEED = { 国道: 50, 都道府県道: 45, 市区町村道等: 35, 高速自動車国道等: 80, その他: 25 };

const nodes = new Map(); // key -> index
const coords = [];
const edges = []; // [a, b, lengthM, catIdx, widthIdx, geom index]
const cats = [];
const widths = [];
const idx = (arr, v) => { let i = arr.indexOf(v); if (i < 0) { arr.push(v); i = arr.length - 1; } return i; };
const SNAP = 1e-5 * 1.5; // 約1.5m 単位でスナップ（タイル境界で切れた線を接続）
const key = (lng, lat) => `${Math.round(lng / SNAP)}:${Math.round(lat / SNAP)}`;
function node(lng, lat) {
  const k = key(lng, lat);
  let i = nodes.get(k);
  if (i === undefined) { i = coords.length; coords.push([+lng.toFixed(6), +lat.toFixed(6)]); nodes.set(k, i); }
  return i;
}
const R = 6371008.8, rad = (d) => (d * Math.PI) / 180;
const dist = (a, b) => {
  const dLat = rad(b[1] - a[1]), dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const x0 = lng2x(BBOX.w), x1 = lng2x(BBOX.e), y0 = lat2y(BBOX.n), y1 = lat2y(BBOX.s);
console.log(`tiles x ${x0}-${x1}, y ${y0}-${y1} (${(x1 - x0 + 1) * (y1 - y0 + 1)} tiles)`);
let features = 0;
const seen = new Set();
for (let x = x0; x <= x1; x++) {
  for (let y = y0; y <= y1; y++) {
    const buf = await tile(x, y);
    if (!buf.length) continue;
    const vt = new VectorTile(new Pbf(buf));
    const layer = vt.layers.RdCL;
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      const p = f.properties;
      const gj = f.toGeoJSON(x, y, Z);
      const lines = gj.geometry.type === 'MultiLineString' ? gj.geometry.coordinates : [gj.geometry.coordinates];
      const cat = idx(cats, String(p.vt_rdctg ?? 'その他'));
      const width = idx(widths, String(p.vt_rnkwidth ?? '不明'));
      for (const line of lines) {
        features++;
        // 各頂点をノード化し、隣接頂点間をエッジにする（交差点で確実に接続するため）
        for (let k = 0; k < line.length - 1; k++) {
          const a = node(line[k][0], line[k][1]);
          const b = node(line[k + 1][0], line[k + 1][1]);
          if (a === b) continue;
          const ek = a < b ? `${a}-${b}` : `${b}-${a}`;
          if (seen.has(ek)) continue;
          seen.add(ek);
          edges.push([a, b, Math.round(dist(coords[a], coords[b]) * 10) / 10, cat, width]);
        }
      }
    }
  }
}

// 次数2のノードはそのまま（表示用に形状保持）。連結成分を計算して小さな孤立成分を報告する。
const adj = Array.from({ length: coords.length }, () => []);
edges.forEach(([a, b], i) => { adj[a].push(i); adj[b].push(i); });
const comp = new Int32Array(coords.length).fill(-1);
const sizes = [];
for (let s = 0; s < coords.length; s++) {
  if (comp[s] >= 0) continue;
  const c = sizes.length; let n = 0; const st = [s]; comp[s] = c;
  while (st.length) { const u = st.pop(); n++; for (const ei of adj[u]) { const e = edges[ei]; const v = e[0] === u ? e[1] : e[0]; if (comp[v] < 0) { comp[v] = c; st.push(v); } } }
  sizes.push(n);
}
const main = sizes.indexOf(Math.max(...sizes));
const out = {
  source: '国土地理院ベクトルタイル（最適化ベクトルタイル optimal_bvmap-v1 / 道路中心線 RdCL, z14）',
  source_url: 'https://maps.gsi.go.jp/development/vt.html',
  license: '国土地理院コンテンツ利用規約に基づき出典を明示して加工利用',
  built_at: new Date().toISOString(),
  bbox: BBOX,
  speeds_kmh: SPEED,
  categories: cats,
  widths,
  nodes: coords,
  edges,
  component: Array.from(comp),
  main_component: main,
};
const dest = path.resolve('public/data/roads.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
const mainShare = (sizes[main] / coords.length * 100).toFixed(1);
console.log(`features ${features}, nodes ${coords.length}, edges ${edges.length}, components ${sizes.length}, main component ${sizes[main]} nodes (${mainShare}%)`);
console.log('categories', cats.join(', '), '| widths', widths.join(', '));
console.log('size', (fs.statSync(dest).size / 1e6).toFixed(2), 'MB');
