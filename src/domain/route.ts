import type { RoadRestriction } from './types.ts';
import { haversineM, pointSegmentM, pt, type LngLat } from './geo.ts';

export type Mode = 'car' | 'walk' | 'bike';

export interface RoadGraphJson {
  source: string; source_url: string; built_at: string;
  speeds_kmh: Record<string, number>;
  categories: string[]; widths: string[];
  nodes: [number, number][];
  edges: [number, number, number, number, number][]; // a, b, length_m, cat, width
  component: number[]; main_component: number;
}

export interface RoadGraph {
  json: RoadGraphJson;
  offsets: Int32Array; // CSR
  targets: Int32Array;
  edgeOf: Int32Array;
  grid: Map<string, number[]>;
}

export interface RouteResult {
  ok: boolean;
  status: 'ok' | 'no_route' | 'not_on_road' | 'blocked_by_restriction' | 'restriction_undetermined' | 'error';
  message: string;
  mode: Mode;
  geometry: [number, number][];
  distance_m: number;
  duration_s: number;
  snap: { origin_m: number; destination_m: number } | null;
  warnings: string[];
  roads: { category: string; distance_m: number }[];
  source: string;
  computed_at: string;
  avoided_restrictions: string[];
}

const GRID = 0.005; // 約400m
const cellKey = (lng: number, lat: number) => `${Math.floor(lng / GRID)}:${Math.floor(lat / GRID)}`;

export function buildGraph(json: RoadGraphJson): RoadGraph {
  const n = json.nodes.length;
  const deg = new Int32Array(n + 1);
  for (const [a, b] of json.edges) { deg[a + 1]++; deg[b + 1]++; }
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const offsets = deg.slice();
  const fill = deg.slice();
  const targets = new Int32Array(json.edges.length * 2);
  const edgeOf = new Int32Array(json.edges.length * 2);
  json.edges.forEach(([a, b], i) => {
    targets[fill[a]] = b; edgeOf[fill[a]++] = i;
    targets[fill[b]] = a; edgeOf[fill[b]++] = i;
  });
  const grid = new Map<string, number[]>();
  json.nodes.forEach(([lng, lat], i) => {
    if (json.component[i] !== json.main_component) return;
    const k = cellKey(lng, lat);
    const arr = grid.get(k);
    if (arr) arr.push(i); else grid.set(k, [i]);
  });
  return { json, offsets, targets, edgeOf, grid };
}

/** 主連結成分の最寄りノード（maxM を超える場合は null） */
export function nearestNode(g: RoadGraph, p: LngLat, maxM = 1500): { node: number; m: number } | null {
  const cx = Math.floor(p.lng / GRID), cy = Math.floor(p.lat / GRID);
  let best = -1, bestM = Infinity;
  for (let r = 0; r <= 4; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      for (const i of g.grid.get(`${cx + dx}:${cy + dy}`) ?? []) {
        const [lng, lat] = g.json.nodes[i];
        const m = haversineM(p, { lng, lat });
        if (m < bestM) { bestM = m; best = i; }
      }
    }
    if (best >= 0 && bestM < r * GRID * 80000) break;
  }
  return best >= 0 && bestM <= maxM ? { node: best, m: bestM } : null;
}

const WALK_KMH = 4.5, BIKE_KMH = 14;

function edgeSeconds(g: RoadGraph, e: number, mode: Mode): number {
  const [, , len, cat] = g.json.edges[e];
  const catName = g.json.categories[cat];
  if (mode === 'walk') return catName === '高速自動車国道等' ? Infinity : len / (WALK_KMH / 3.6);
  if (mode === 'bike') return catName === '高速自動車国道等' ? Infinity : len / (BIKE_KMH / 3.6);
  const kmh = g.json.speeds_kmh[catName] ?? 30;
  return len / (kmh / 3.6);
}

export const isRestrictionActive = (r: RoadRestriction, now: Date) =>
  r.publication_status === 'published' &&
  (!r.start_at || Date.parse(r.start_at) <= now.getTime()) &&
  (!r.end_at || Date.parse(r.end_at) >= now.getTime());

/** 規制区間に近接するエッジを列挙（区間ジオメトリ±buffer_m） */
export function edgesNearRestriction(g: RoadGraph, r: RoadRestriction): Set<number> {
  const out = new Set<number>();
  const geo = r.geometry;
  if (geo.length === 0) return out;
  const lngs = geo.map((c) => c[0]), lats = geo.map((c) => c[1]);
  const pad = r.buffer_m / 80000 + GRID;
  const [w, e, s, n] = [Math.min(...lngs) - pad, Math.max(...lngs) + pad, Math.min(...lats) - pad, Math.max(...lats) + pad];
  g.json.edges.forEach(([a, b], i) => {
    const A = g.json.nodes[a], B = g.json.nodes[b];
    if (A[0] < w || A[0] > e || A[1] < s || A[1] > n) return;
    const mid: LngLat = { lng: (A[0] + B[0]) / 2, lat: (A[1] + B[1]) / 2 };
    for (let k = 0; k < geo.length - (geo.length > 1 ? 1 : 0); k++) {
      const P = pt(geo[k]), Q = pt(geo[Math.min(k + 1, geo.length - 1)]);
      if (pointSegmentM(mid, P, Q) <= r.buffer_m || pointSegmentM(pt(A), P, Q) <= r.buffer_m || pointSegmentM(pt(B), P, Q) <= r.buffer_m) { out.add(i); break; }
    }
  });
  return out;
}

class MinHeap {
  k: number[] = []; v: number[] = [];
  push(key: number, val: number) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop(): [number, number] | undefined {
    const k = this.k, v = this.v; if (!k.length) return undefined;
    const top: [number, number] = [k[0], v[0]]; const lk = k.pop()!, lv = v.pop()!;
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; }
    }
    return top;
  }
  get size() { return this.k.length; }
}

export interface RouteRequest {
  mode: Mode;
  origin: LngLat;
  destination: LngLat;
  now: Date;
  restrictions: RoadRestriction[];
  seasonalCaution?: { test: (p: LngLat, now: Date) => string | null };
}

export function computeRoute(g: RoadGraph, req: RouteRequest): RouteResult {
  const base = {
    mode: req.mode, geometry: [] as [number, number][], distance_m: 0, duration_s: 0, snap: null, warnings: [] as string[], roads: [],
    source: g.json.source, computed_at: new Date().toISOString(), avoided_restrictions: [] as string[],
  };
  const o = nearestNode(g, req.origin), d = nearestNode(g, req.destination);
  if (!o || !d) {
    return { ...base, ok: false, status: 'not_on_road', message: '出発地または目的地の近くに経路計算できる道路が見つかりません。' };
  }

  // 規制: 公開・有効期間内のものを対象。未確認（verified=false）の規制が経路近くにあれば安全側で停止する。
  const active = req.restrictions.filter((r) => isRestrictionActive(r, req.now) && r.modes.includes(req.mode));
  const blocked = new Set<number>();
  const undetermined: { r: RoadRestriction; edges: Set<number> }[] = [];
  for (const r of active) {
    const es = edgesNearRestriction(g, r);
    if (r.verified) es.forEach((e) => blocked.add(e));
    else undetermined.push({ r, edges: es });
  }

  const n = g.json.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const prevEdge = new Int32Array(n).fill(-1);
  const heap = new MinHeap();
  dist[o.node] = 0;
  const target = d.node;
  const tgt = g.json.nodes[target];
  const maxKmh = req.mode === 'car' ? 80 : req.mode === 'bike' ? BIKE_KMH : WALK_KMH;
  const h = (i: number) => haversineM({ lng: g.json.nodes[i][0], lat: g.json.nodes[i][1] }, { lng: tgt[0], lat: tgt[1] }) / (maxKmh / 3.6);
  const fScore = new Float64Array(n).fill(Infinity);
  fScore[o.node] = h(o.node);
  heap.push(fScore[o.node], o.node);
  while (heap.size) {
    const [f, u] = heap.pop()!;
    if (f > fScore[u]) continue;
    if (u === target) break;
    for (let j = g.offsets[u]; j < g.offsets[u + 1]; j++) {
      const e = g.edgeOf[j];
      if (blocked.has(e)) continue;
      const w = edgeSeconds(g, e, req.mode);
      if (!Number.isFinite(w)) continue;
      const v = g.targets[j];
      const nd = dist[u] + w;
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; prevEdge[v] = e; fScore[v] = nd + h(v); heap.push(fScore[v], v); }
    }
  }
  if (!Number.isFinite(dist[target])) {
    return { ...base, ok: false, status: blocked.size ? 'blocked_by_restriction' : 'no_route', message: blocked.size ? '通行規制を避けた経路が見つかりません。公式の道路情報を確認してください。' : '道路で結ばれた経路が見つかりません。' };
  }
  const nodesPath: number[] = [];
  const edgePath: number[] = [];
  for (let v = target; v !== -1; v = prev[v]) { nodesPath.push(v); if (prevEdge[v] >= 0) edgePath.push(prevEdge[v]); }
  nodesPath.reverse(); edgePath.reverse();

  for (const u of undetermined) {
    if (edgePath.some((e) => u.edges.has(e))) {
      return { ...base, ok: false, status: 'restriction_undetermined', message: `経路上に位置・期間が確認できていない通行規制「${u.r.name}」があるため、安全のため道案内を停止しました。公式の道路情報を確認してください。`, warnings: [u.r.reason] };
    }
  }

  let distance = 0;
  const byCat = new Map<string, number>();
  for (const e of edgePath) {
    const [, , len, cat] = g.json.edges[e];
    distance += len;
    const c = g.json.categories[cat];
    byCat.set(c, (byCat.get(c) ?? 0) + len);
  }
  const warnings: string[] = [];
  if (o.m > 150) warnings.push(`出発地から道路まで約${Math.round(o.m)}mあります。`);
  if (d.m > 150) warnings.push(`目的地は道路から約${Math.round(d.m)}m離れています。入口・駐車場は現地の案内に従ってください。`);
  if (req.mode !== 'car') warnings.push('歩道・自転車道の有無はデータに含まれていません。車道を含む経路です。');
  const caution = (req.seasonalCaution ?? winterCaution).test(req.destination, req.now);
  if (caution) warnings.push(caution);
  if (blocked.size) warnings.push('登録済みの通行規制区間を避けた経路です。');
  warnings.push('所要時間は道路種別ごとの想定速度による推定値で、天候・交通・季節で変動します。');
  return {
    ...base,
    ok: true, status: 'ok', message: '道路に沿った経路です。',
    geometry: nodesPath.map((i) => g.json.nodes[i]),
    distance_m: Math.round(distance),
    duration_s: Math.round(dist[target]),
    snap: { origin_m: Math.round(o.m), destination_m: Math.round(d.m) },
    warnings,
    roads: [...byCat.entries()].map(([category, distance_m]) => ({ category, distance_m: Math.round(distance_m) })).sort((a, b) => b.distance_m - a.distance_m),
    avoided_restrictions: active.filter((r) => r.verified).map((r) => r.name),
  };
}

/** 然別湖周辺など、冬期に道路状況の確認が必要な地域の注意（推定ではなく確認を促す） */
export const winterCaution = {
  test(p: LngLat, now: Date): string | null {
    const md = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(5, 10);
    const winter = md >= '11-01' || md <= '04-30';
    if (winter && p.lat > 43.2) return '冬期は然別湖・然別峡方面の路面凍結や通行規制に注意し、出発前に公式の道路情報を確認してください。';
    return null;
  },
};
