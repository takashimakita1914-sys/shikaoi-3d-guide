export type LngLat = { lng: number; lat: number };
const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineM(a: LngLat, b: LngLat): number {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const pt = (c: [number, number]): LngLat => ({ lng: c[0], lat: c[1] });

/** 点と線分の距離（m、局所平面近似） */
export function pointSegmentM(p: LngLat, a: LngLat, b: LngLat): number {
  const k = Math.cos(rad(p.lat)) * 111320, m = 110540;
  const ax = (a.lng - p.lng) * k, ay = (a.lat - p.lat) * m, bx = (b.lng - p.lng) * k, by = (b.lat - p.lat) * m;
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/** 2本のポリラインが buffer_m 以内に近接するか（規制区間との交差判定） */
export function polylinesNear(line: [number, number][], other: [number, number][], bufferM: number): boolean {
  for (const c of line) {
    for (let i = 0; i < other.length - 1; i++) {
      if (pointSegmentM(pt(c), pt(other[i]), pt(other[i + 1])) <= bufferM) return true;
    }
  }
  for (const c of other) {
    for (let i = 0; i < line.length - 1; i++) {
      if (pointSegmentM(pt(c), pt(line[i]), pt(line[i + 1])) <= bufferM) return true;
    }
  }
  return false;
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}
export function formatDuration(sec: number): string {
  const min = Math.max(1, Math.round(sec / 60));
  return min < 60 ? `約${min}分` : `約${Math.floor(min / 60)}時間${min % 60 ? `${min % 60}分` : ''}`;
}
