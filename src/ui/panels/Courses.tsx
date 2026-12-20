import { useEffect, useMemo, useState } from 'react';
import { Chip } from '../common.tsx';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader, PlaceThumb } from '../common.tsx';
import type { Course } from '../../domain/types.ts';
import type { Locale } from '../../app/i18n.ts';
import { computeRoute, type RouteResult } from '../../domain/route.ts';
import { evaluateHours } from '../../domain/hours.ts';
import { googleMapsCourseUrl } from '../../domain/share.ts';
import { loadRoadGraph, track } from '../../app/data.ts';
import { tagLabel } from '../meta.ts';

const IDX: Record<Locale, number> = { ja: 0, en: 1, 'zh-Hant': 2, 'zh-Hans': 3, ko: 4 };
const tx = (t: readonly string[] | undefined, l: Locale) => (t ? t[IDX[l] ?? 1] || t[1] || t[0] : '');
const PREVIEW_KEY = 'shikaoi.preview';

/** ?preview=1 で確認前（review）のコースも表示する（?preview=0 で解除）。この端末に記憶 */
function usePreview(): boolean {
  return useMemo(() => {
    const q = new URLSearchParams(location.search).get('preview') ?? new URLSearchParams(location.hash.split('?')[1] ?? '').get('preview');
    try {
      if (q === '1') localStorage.setItem(PREVIEW_KEY, '1');
      if (q === '0') localStorage.removeItem(PREVIEW_KEY);
      return localStorage.getItem(PREVIEW_KEY) === '1';
    } catch { return q === '1'; }
  }, []);
}

function useCourses() {
  const app = useApp();
  const preview = usePreview();
  return (app.bundle.courses ?? []).filter((c) => (c.status === 'published' || (preview && c.status === 'review')) && c.stops.every((s) => app.placeById.has(s.place_id)));
}

const hm = (d: Date) => d.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' });
const mins = (s: number) => Math.max(1, Math.round(s / 60));
const dur = (m: number, l: Locale) => (l === 'ja' || l.startsWith('zh') ? (m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`).replace('時間', l === 'ja' ? '時間' : '小時').replace('分', l === 'ja' ? '分' : '分鐘') : l === 'ko' ? (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60 ? `${m % 60}분` : ''}` : `${m}분`) : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}` : `${m} min`);

export function Courses({ id }: { id?: string }) {
  const app = useApp();
  const list = useCourses();
  if (id) {
    const c = list.find((x) => x.id === id);
    return c ? <CourseDetail c={c} /> : <div className="panel-scroll"><PanelHeader title={app.T.notFound} onBack={() => app.go('/courses')} /></div>;
  }
  if (list.length === 0) {
    return (
      <div className="panel-scroll">
        <PanelHeader title={app.T.courses} onBack={() => app.go('/')} />
        <div className="empty-state">
          <Icon name="route" />
          <h3>{app.T.coursesPending}</h3>
          <p>{app.T.coursesHint}</p>
          <button type="button" className="btn btn-primary" onClick={() => app.go('/explore')}><Icon name="see" /> {app.T.explore}</button>
        </div>
      </div>
    );
  }
  return <CourseList list={list} />;
}

const TAGS = [['short', 'courseTagShort'], ['rainy', 'courseTagRainy'], ['family', 'courseTagFamily'], ['winter', 'courseTagWinter']] as const;
const monthsText = (ms: number[], l: Locale) => {
  const a = Math.min(...ms), b = Math.max(...ms);
  return l === 'en' ? `${new Date(2026, a - 1).toLocaleString('en', { month: 'short' })}–${new Date(2026, b - 1).toLocaleString('en', { month: 'short' })}` : l === 'ko' ? `${a}~${b}월` : `${a}〜${b}月`;
};

function CourseList({ list }: { list: Course[] }) {
  const app = useApp();
  const [tag, setTag] = useState<string | null>(null);
  const month = Number(app.now.toLocaleString('en', { month: 'numeric', timeZone: 'Asia/Tokyo' }));
  const inSeason = (c: Course) => !c.months?.length || c.months.includes(month);
  // 今の季節のコースを上に。季節限定で今が旬のものをいちばん上に
  const shown = list.filter((c) => !tag || c.tags?.includes(tag as 'short')).map((c, i) => ({ c, i }))
    .sort((a, b) => Number(!inSeason(a.c)) - Number(!inSeason(b.c)) || Number(!a.c.months?.length) - Number(!b.c.months?.length) || a.i - b.i).map((x) => x.c);
  const tags = TAGS.filter(([k]) => list.some((c) => c.tags?.includes(k)));
  return (
    <div className="panel-scroll" data-testid="courses">
      <PanelHeader title={app.T.courses} onBack={() => app.go('/')} />
      {tags.length > 0 && (
        <div className="chips" role="group" aria-label={app.T.filters}>
          <Chip on={!tag} onClick={() => setTag(null)}>{app.T.courseAll}</Chip>
          {tags.map(([k, label]) => <Chip key={k} on={tag === k} onClick={() => setTag(tag === k ? null : k)}>{app.T[label]}</Chip>)}
        </div>
      )}
      <ul className="course-list">
        {shown.map((c) => {
          const stops = c.stops.map((s) => app.placeById.get(s.place_id)!);
          return (
            <li key={c.id}>
              <button type="button" className="course-card" onClick={() => app.go(`/courses/${c.id}`)} data-course={c.id}>
                <span className="course-thumbs">{stops.slice(0, 3).map((p) => <PlaceThumb key={p.id} p={p} />)}</span>
                <span className="course-body">
                  <span className="course-badges">
                    {c.status === 'review' && <span className="badge badge-draft">{app.T.courseDraft}</span>}
                    {!!c.months?.length && (inSeason(c) ? <span className="badge badge-season" data-testid="in-season">{app.T.courseInSeason}</span> : <span className="badge badge-off">{app.T.courseMonths} {monthsText(c.months, app.locale)}</span>)}
                  </span>
                  <span className="course-title">{tx(c.title, app.locale)}</span>
                  <span className="course-summary">{tx(c.summary, app.locale)}</span>
                  <span className="course-meta">{stops.length} {app.T.courseStops}・{stops.map((p) => app.name(p)).join(' → ')}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CourseDetail({ c }: { c: Course }) {
  const app = useApp();
  const stops = c.stops.map((s) => ({ ...s, p: app.placeById.get(s.place_id)! }));
  const [legs, setLegs] = useState<RouteResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    app.highlight(stops.map((s) => s.p.id));
    loadRoadGraph().then((g) => {
      if (off) return;
      const pts: { lng: number; lat: number }[] = [app.origin, ...stops.map((s) => s.p)];
      const rs = pts.slice(1).map((to, i) => computeRoute(g, { mode: c.mode, origin: pts[i], destination: to, now: app.now, restrictions: app.bundle.restrictions }));
      setLegs(rs);
      track('course_view', { course: c.id, ok: rs.every((r) => r.ok) ? 1 : 0 });
      const geom = rs.filter((r) => r.ok).flatMap((r) => r.geometry);
      if (geom.length > 1) {
        const last = stops[stops.length - 1].p.id;
        app.setRoute({ placeId: last, mode: c.mode, loading: false, playing: false, result: { ...rs[0], ok: true, geometry: geom } });
        setTimeout(() => app.map.current?.fitRoute(geom), 300);
      }
    }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [c.id]);
  useEffect(() => () => { app.map.current?.stopRoute(); app.setRoute(null); app.highlight(null); }, []);

  const allOk = !!legs && legs.every((r) => r.ok);
  // 出発は今から10分単位で切り上げ
  const start = new Date(Math.ceil(app.now.getTime() / 600_000) * 600_000);
  let t = start.getTime();
  const rows = stops.map((s, i) => {
    const leg = legs?.[i];
    const driveMin = leg?.ok ? mins(leg.duration_s) : null;
    if (driveMin != null) t += driveMin * 60_000;
    const arrive = new Date(t);
    t += s.stay_min * 60_000;
    const st = evaluateHours(s.p.hours, arrive).status;
    const closed = ['closed_now', 'regular_holiday', 'seasonal_closed', 'temporary_closed', 'no_hours_today'].includes(st);
    return { ...s, leg, driveMin, arrive, closed };
  });
  const totalMin = Math.round((t - start.getTime()) / 60_000);
  const qrUrl = googleMapsCourseUrl(stops.map((s) => s.p), c.mode, app.origin);
  const warnings = [...new Set((legs ?? []).flatMap((r) => r.warnings))];

  return (
    <div className="panel-scroll course-detail" data-testid="course-detail">
      <PanelHeader title={tx(c.title, app.locale)} kicker={app.T.courses} onBack={() => app.go('/courses')} />
      {c.status === 'review' && <p className="notice notice-info" data-testid="course-draft">{app.T.courseDraft}</p>}
      <p className="lead">{tx(c.summary, app.locale)}</p>
      <div className="course-total" data-testid="course-total">
        <span>{app.T.courseTotal}</span>
        <b>{legs ? (allOk ? dur(totalMin, app.locale) : '—') : '…'}</b>
      </div>
      {(failed || (legs && !allOk)) && <p className="notice notice-warning">{app.T.courseRouteFail}</p>}
      <ol className="course-timeline">
        <li className="tl-start"><span className="tl-time">{hm(start)}</span><span className="tl-name">{app.T.courseDepart}：{app.origin.label}</span></li>
        {rows.map((r) => (
          <li key={r.place_id} className={r.closed ? 'is-closed' : ''}>
            <span className="tl-drive"><Icon name="route" /> {app.T.courseDrive} {r.driveMin != null ? dur(r.driveMin, app.locale) : '—'}</span>
            <button type="button" className="tl-stop" onClick={() => app.go(`/place/${r.p.id}`)}>
              <span className="tl-time">{legs && allOk ? hm(r.arrive) : ''}</span>
              <PlaceThumb p={r.p} />
              <span className="tl-body">
                <span className="tl-name">{app.name(r.p)}</span>
                <span className="tl-meta">{app.T.courseStay} {dur(r.stay_min, app.locale)}{r.p.tags.includes('reservation_required') ? `・${tagLabel('reservation_required', app.locale)}` : ''}</span>
                {r.note && <span className="tl-note">{tx(r.note, app.locale)}</span>}
                {r.closed && allOk && <span className="tl-warn">{app.T.courseOutOfHours}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="hint">{app.T.courseRouteNote}</p>
      {warnings.length > 0 && <ul className="course-warnings">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <button type="button" className="btn btn-primary btn-block" data-testid="course-qr" onClick={() => { track('qr_shown', { kind: 'course', course: c.id }); app.showQr(qrUrl, tx(c.title, app.locale), app.T.courseQrNote); }}>
        <Icon name="qr" /> {app.T.courseQr}
      </button>
    </div>
  );
}

