import { useEffect, useState, type ReactNode } from 'react';
import type { Place, MenuItem } from '../domain/types.ts';
import type { Locale } from '../app/i18n.ts';
import { evaluateHours, formatRanges, type HoursResult } from '../domain/hours.ts';
import { formatDistance, haversineM } from '../domain/geo.ts';
import { ICONS, kindMeta, kindLabel, areaLabel, statusLabel } from './meta.ts';
import { useApp } from './ctx.tsx';
import { STATIC_TRIAL } from '../app/data.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../domain/search.ts';
import { MARKS, markLabel } from '../domain/marks.ts';
import { isBanner, photoFit } from './photo.ts';
export { isBanner, photoFit };

type MenuLike = Pick<MenuItem, 'name' | 'name_en' | 'i18n'> & Partial<Pick<MenuItem, 'description' | 'description_en' | 'note' | 'note_en' | 'section' | 'section_en'>>;
/** メニューの表示言語の文字列（訳がなければ日本語）。tr＝訳を使ったか */
export function menuText(m: MenuLike, locale: Locale) {
  const ex = locale === 'zh-Hant' || locale === 'zh-Hans' || locale === 'ko' ? m.i18n?.[locale] : undefined;
  const one = (ja?: string, en?: string, x?: string) => (locale === 'ja' ? ja : (x ?? en ?? ja));
  const name = one(m.name, m.name_en, ex?.name) ?? m.name;
  return {
    name, tr: name !== m.name,
    description: one(m.description, m.description_en, ex?.description),
    note: one(m.note, m.note_en, ex?.note),
    section: one(m.section, m.section_en, ex?.section),
  };
}

export const Icon = ({ name, size }: { name: keyof typeof ICONS; size?: number }) => (
  <span className="icon" aria-hidden="true" style={size ? { width: size, height: size } : undefined} dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
);

export function StatusBadge({ h, compact }: { h: HoursResult; compact?: boolean }) {
  const { locale, T } = useApp();
  const cls = h.status === 'open' ? 'ok' : h.status === 'closing_soon' || h.status === 'opening_soon' ? 'soon' : h.status === 'unknown' ? 'unknown' : 'closed';
  return (
    <span className={`status status-${cls}`} title={h.basis}>
      <span className="status-dot" aria-hidden="true" />
      {statusLabel(h, locale)}
      {h.uncertain && h.status !== 'unknown' && !compact && <span className="status-note">{T.irregularShort}</span>}
    </span>
  );
}

export interface PhotoSrc { url: string; thumb?: string | null; w?: number | null; h?: number | null; alt?: string }

/** 写真：比率 ratio の枠に、上下を切らずに表示する。ratio='auto' は写真自身の比率（1〜1.6 に制限） */
export function Photo({ src, ratio = 1.5, large, className, alt, children, onClick, label }: {
  src: PhotoSrc; ratio?: number | 'auto'; large?: boolean; className?: string; alt?: string; children?: ReactNode; onClick?: () => void; label?: string;
}) {
  const known = src.w && src.h ? src.w / src.h : null;
  const [nat, setNat] = useState<number | null>(known);
  useEffect(() => setNat(known), [src.url]);
  const frame = ratio === 'auto' ? Math.min(1.6, Math.max(1, nat ?? 1.5)) : ratio;
  const fit = photoFit(nat, frame);
  const url = large ? src.url : src.thumb ?? src.url;
  const inner = (
    <>
      {fit === 'contain' && <img className="photo-bg" src={url} alt="" aria-hidden="true" draggable={false} />}
      <img className="photo-img" src={url} alt={alt ?? src.alt ?? ''} loading="lazy" draggable={false}
        onLoad={(e) => { if (!known && e.currentTarget.naturalWidth) setNat(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight); }} />
      {children}
    </>
  );
  const cls = `photo photo-${fit}${className ? ` ${className}` : ''}`;
  const style = { aspectRatio: String(frame) };
  return onClick
    ? <button type="button" className={cls} style={style} onClick={onClick} aria-label={label}>{inner}</button>
    : <div className={cls} style={style}>{inner}</div>;
}

/** 施設の代表写真：枠（既定 3:2）にそのまま収まる写真を優先し、横長バナーは後回し */
export function pickPhoto(p: Place, ratio = 1.5) {
  const ph = (p.media ?? []).filter((m) => m.rights === 'approved' || m.rights === 'licensed_open');
  if (!ph.length) return null;
  return ph.find((m) => photoFit(m.w && m.h ? m.w / m.h : null, ratio) === 'cover') ?? ph.find((m) => !isBanner(m)) ?? ph[0];
}

/** 施設の写真を、枠に収まりのよい順に並べる。普通の比率の写真が2枚以上あればバナーは使わない */
export function orderedPhotos(p: Place, ratio = 1.5) {
  const ph = (p.media ?? []).filter((m) => m.rights === 'approved' || m.rights === 'licensed_open');
  const good = (m: (typeof ph)[number]) => photoFit(m.w && m.h ? m.w / m.h : null, ratio) === 'cover';
  const normal = ph.filter((m) => !isBanner(m));
  const list = normal.length >= 2 ? normal : ph;
  return [...list.filter(good), ...list.filter((m) => !good(m))];
}

export function PlaceThumb({ p, size = 'md' }: { p: Place; size?: 'sm' | 'md' | 'lg' }) {
  const meta = kindMeta(p);
  const photo = pickPhoto(p);
  const app = useApp();
  if (photo && !STATIC_TRIAL) {
    return (
      <Photo src={photo} large={size === 'lg'} alt={photo.alt || p.name} className={`thumb thumb-${size} thumb-photo`}>
        <span className="thumb-pin" style={{ ['--pin' as string]: meta.color }} dangerouslySetInnerHTML={{ __html: meta.icon }} />
      </Photo>
    );
  }
  // 写真がない施設は、国土地理院の航空写真（出典明示で利用可）から施設周辺を表示する
  const z = size === 'lg' ? 17 : 16;
  const n = 2 ** z;
  const x = ((p.lng + 180) / 360) * n;
  const y = ((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tx = Math.floor(x), ty = Math.floor(y);
  const ox = (x - tx) * 256, oy = (y - ty) * 256;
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
    <div className={`thumb thumb-${size}`} style={{ ['--pin' as string]: meta.color }} role="img" aria-label={`${p.name} — ${app.T.aerialPhoto}`}>
      <div className="thumb-tiles">{tiles}</div>
      <span className="thumb-pin" dangerouslySetInnerHTML={{ __html: meta.icon }} />
      <span className="thumb-credit">{app.T.aerialPhoto}</span>
    </div>
  );
}

/** 一覧の紹介文：要約の最初の1文（長い場合は CSS で2行に省略） */
function catchCopy(text: string): string {
  const m = text.match(/^.+?[。．.!！?？](?=\s|$|[^」』）)])/u);
  return (m ? m[0] : text).trim();
}

export function PlaceCard({ p, extra, onClick, menu }: { p: Place; extra?: ReactNode; onClick?: () => void; menu?: (MenuLike & { price_yen: number | null; food?: string[] })[] }) {
  const app = useApp();
  const h = evaluateHours(p.hours, app.now);
  const d = haversineM(app.origin, p);
  const meta = kindMeta(p);
  const area = areaLabel(p.area, app.locale);
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  // 料理で検索したときは一致したメニューを、それ以外は写真付き・先頭のメニューを「名物」として見せる
  const dishes = (menu && menu.length ? menu : [...p.menu].sort((a, b) => Number(!!b.photo) - Number(!!a.photo))).slice(0, 2);
  // 一覧ではラストオーダーを省いて短く（詳細画面に表示）
  const today = h.todayRanges.length ? h.todayRanges.map((r) => `${r.open}–${r.close}`).join(' / ') : '';
  const summary = app.summary(p);
  return (
    <button type="button" className={`card place-card${app.selectedId === p.id ? ' is-selected' : ''}`} onClick={onClick ?? (() => app.go(`/place/${p.id}`))} data-place={p.id}>
      <PlaceThumb p={p} size="sm" />
      <div className="card-body">
        <div className="card-kicker" style={{ color: meta.color }}>{kindLabel(meta.kind, app.locale)}<span className="sep">・</span>{area}</div>
        <div className="card-title">{app.name(p)}</div>
        {summary && <p className="card-catch">{catchCopy(summary)}</p>}
      </div>
      <div className="card-foot">
        <StatusBadge h={h} compact />
        {today && <span className="card-hours">{app.T.todayShort} {today}</span>}
        <span className="dist" title={app.T.straight}>{app.T.straight} {formatDistance(d)}</span>
      </div>
      {dishes.length > 0 && (
        <div className="card-dishes">
          {dishes.map((m) => {
            const icon = (m.food ?? []).map((f) => cats.find((c) => c.id === f)?.icon).find(Boolean);
            return <span key={m.name} className="dish">{icon && <span aria-hidden="true">{icon}</span>}{menuText(m, app.locale).name}{m.price_yen != null && <b>¥{m.price_yen.toLocaleString()}</b>}</span>;
          })}
          {(menu?.length ?? p.menu.length) > 2 && <span className="dish-more">+{(menu?.length ?? p.menu.length) - 2}</span>}
        </div>
      )}
      {extra}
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
      {p.field_verified_at ? ` ／ ${app.T.fieldVerified} ${p.field_verified_at}` : ` ／ ${app.T.fieldUnverified}`}
    </p>
  );
}

export function todayHoursText(p: Place, now: Date): string {
  const h = evaluateHours(p.hours, now);
  return h.todayRanges.length ? formatRanges(h.todayRanges) : '';
}

/** 主な食材・注意（目安）のマーク */
export function Marks({ m, locale }: { m: { marks?: import('../domain/types.ts').MenuMark[] }; locale: import('../app/i18n.ts').Locale }) {
  if (!m.marks?.length) return null;
  return <span className="marks">{m.marks.map((k) => <span key={k} className={`mark mark-${k}`} title={markLabel(k, locale)}><span aria-hidden="true">{MARKS[k].icon}</span>{markLabel(k, locale)}</span>)}</span>;
}
