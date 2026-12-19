import type { ReactNode } from 'react';
import type { Place } from '../domain/types.ts';
import { evaluateHours, formatRanges, type HoursResult } from '../domain/hours.ts';
import { formatDistance, haversineM } from '../domain/geo.ts';
import { ICONS, kindMeta, AREA_LABEL, AREA_LABEL_EN } from './meta.ts';
import { useApp } from './ctx.tsx';
import { STATIC_TRIAL } from '../app/data.ts';

export const Icon = ({ name, size }: { name: keyof typeof ICONS; size?: number }) => (
  <span className="icon" aria-hidden="true" style={size ? { width: size, height: size } : undefined} dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
);

export function StatusBadge({ h, compact }: { h: HoursResult; compact?: boolean }) {
  const { locale } = useApp();
  const cls = h.status === 'open' ? 'ok' : h.status === 'closing_soon' || h.status === 'opening_soon' ? 'soon' : h.status === 'unknown' ? 'unknown' : 'closed';
  return (
    <span className={`status status-${cls}`} title={h.basis}>
      <span className="status-dot" aria-hidden="true" />
      {locale === 'en' ? h.label_en : h.label}
      {h.uncertain && h.status !== 'unknown' && !compact && <span className="status-note">{locale === 'en' ? '· irregular closures' : '・不定休あり'}</span>}
    </span>
  );
}

export function PlaceThumb({ p, size = 'md' }: { p: Place; size?: 'sm' | 'md' | 'lg' }) {
  // 権利確認済み写真が未提供のため、国土地理院の航空写真（出典明示で利用可）から施設周辺を表示する
  const z = size === 'lg' ? 17 : 16;
  const n = 2 ** z;
  const x = ((p.lng + 180) / 360) * n;
  const y = ((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tx = Math.floor(x), ty = Math.floor(y);
  const ox = (x - tx) * 256, oy = (y - ty) * 256;
  const meta = kindMeta(p);
  if (STATIC_TRIAL) {
    // 試用版は外部画像を読み込めないため、種別の色とアイコンのみ
    return (
      <div className={`thumb thumb-${size}`} style={{ ['--pin' as string]: meta.color, background: `linear-gradient(135deg, ${meta.color}33, ${meta.color}66)` }} role="img" aria-label={p.name}>
        <span className="thumb-pin" dangerouslySetInnerHTML={{ __html: meta.icon }} />
      </div>
    );
  }
  const tiles = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    tiles.push(<img key={`${dx}${dy}`} alt="" loading="lazy" draggable={false} src={`https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${tx + dx}/${ty + dy}.jpg`} style={{ left: `calc(50% + ${dx * 256 - ox}px)`, top: `calc(50% + ${dy * 256 - oy}px)` }} />);
  }
  return (
    <div className={`thumb thumb-${size}`} style={{ ['--pin' as string]: meta.color }} role="img" aria-label={`${p.name} 周辺の航空写真（国土地理院）`}>
      <div className="thumb-tiles">{tiles}</div>
      <span className="thumb-pin" dangerouslySetInnerHTML={{ __html: meta.icon }} />
      <span className="thumb-credit">航空写真：国土地理院</span>
    </div>
  );
}

export function PlaceCard({ p, extra, onClick, menu }: { p: Place; extra?: ReactNode; onClick?: () => void; menu?: { name: string; price_yen: number | null }[] }) {
  const app = useApp();
  const h = evaluateHours(p.hours, app.now);
  const d = haversineM(app.origin, p);
  const meta = kindMeta(p);
  const area = (app.locale === 'en' ? AREA_LABEL_EN : AREA_LABEL)[p.area];
  return (
    <button type="button" className={`card place-card${app.selectedId === p.id ? ' is-selected' : ''}`} onClick={onClick ?? (() => app.go(`/place/${p.id}`))} data-place={p.id}>
      <PlaceThumb p={p} size="sm" />
      <div className="card-body">
        <div className="card-kicker" style={{ color: meta.color }}>{app.locale === 'en' ? meta.label_en : meta.label}<span className="sep">・</span>{area}</div>
        <div className="card-title">{app.name(p)}</div>
        {menu && menu.length > 0 && <div className="card-menu">{menu.slice(0, 2).map((m) => m.name).join('／')}{menu.length > 2 ? ` ほか${menu.length - 2}品` : ''}</div>}
        <div className="card-meta">
          <StatusBadge h={h} compact />
          <span className="dist" title={app.locale === 'en' ? 'Straight-line distance' : '直線距離（道路距離ではありません）'}>{app.T.straight} {formatDistance(d)}</span>
        </div>
        {extra}
      </div>
    </button>
  );
}

export function PanelHeader({ title, kicker, onBack }: { title: string; kicker?: string; onBack?: () => void }) {
  const app = useApp();
  return (
    <div className="panel-head">
      <button type="button" className="btn-icon" onClick={onBack ?? app.back} aria-label={app.T.back}><Icon name="back" /></button>
      <div>
        {kicker && <div className="panel-kicker">{kicker}</div>}
        <h2 className="panel-title">{title}</h2>
      </div>
    </div>
  );
}

export function Chip({ on, children, onClick, count }: { on?: boolean; children: ReactNode; onClick(): void; count?: number }) {
  return (
    <button type="button" className={`chip${on ? ' is-on' : ''}`} aria-pressed={!!on} onClick={onClick}>
      {children}{count != null && <span className="chip-count">{count}</span>}
    </button>
  );
}

export function SourceNote({ p }: { p: Place }) {
  const app = useApp();
  return (
    <p className="source-note">
      {app.T.source}：<a href={p.source.url} target="_blank" rel="noopener">{p.source.publisher}</a>（{app.T.verified} {p.verified_at}）
      {p.field_verified_at ? ` ／ 現地確認 ${p.field_verified_at}` : ' ／ 現地未確認'}
    </p>
  );
}

export function todayHoursText(p: Place, now: Date): string {
  const h = evaluateHours(p.hours, now);
  return h.todayRanges.length ? formatRanges(h.todayRanges) : '';
}
