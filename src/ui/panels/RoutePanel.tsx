import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader } from '../common.tsx';
import { computeRoute, type Mode } from '../../domain/route.ts';
import { formatDistance, formatDuration } from '../../domain/geo.ts';
import { buildShareUrl, googleMapsDirUrl } from '../../domain/share.ts';
import { loadRoadGraph, track } from '../../app/data.ts';

const MODES: Mode[] = ['car', 'walk', 'bike'];

export function RoutePanel({ id }: { id: string }) {
  const app = useApp();
  const p = app.placeById.get(id);
  const mode = (app.query.get('mode') as Mode) || app.route?.mode || 'car';
  const r = app.route?.placeId === id && app.route.mode === mode ? app.route : null;

  useEffect(() => {
    if (!p) return;
    app.select(p.id);
    app.highlight([p.id]);
    let cancelled = false;
    app.setRoute({ placeId: p.id, mode, result: null, loading: true, playing: false });
    loadRoadGraph()
      .then((g) => {
        if (cancelled) return;
        const result = computeRoute(g, { mode, origin: app.origin, destination: p, now: app.now, restrictions: app.bundle.restrictions });
        app.setRoute({ placeId: p.id, mode, result, loading: false, playing: false });
        track('route_generated', { place_id: p.id, mode, ok: result.ok ? 1 : 0 });
        if (result.ok) setTimeout(() => app.map.current?.fitRoute(result.geometry), 50);
      })
      .catch(() => {
        if (!cancelled) app.setRoute({ placeId: p.id, mode, result: { ok: false, status: 'error', message: app.T.routeLoadError, mode, geometry: [], distance_m: 0, duration_s: 0, snap: null, warnings: [], roads: [], source: '', computed_at: new Date().toISOString(), avoided_restrictions: [] }, loading: false, playing: false });
      });
    return () => { cancelled = true; };
  }, [id, mode]);
  useEffect(() => () => { app.map.current?.stopRoute(); app.setRoute(null); app.select(null); app.highlight(null); }, []);

  if (!p) return null;
  const res = r?.result;
  const base = app.bundle.kiosk.public_base_url || location.origin;
  const share = () => {
    const url = buildShareUrl(base, { to: p.id, mode, lang: app.locale });
    track('qr_shown', { place_id: p.id, mode });
    app.showQr(url, app.name(p), /localhost|127\.0\.0\.1/.test(base)
      ? app.T.qrNoteLan
      : app.T.qrNoteGo);
  };
  return (
    <div className="panel-scroll" data-testid="route-panel">
      <PanelHeader title={app.name(p)} kicker={app.T.routeTitle} onBack={() => app.go(`/place/${p.id}`)} />
      <div className="route-card">
      <div className="route-from"><span><span className="dot-origin" />{app.origin.label}</span><span><span className="dot-dest" />{app.name(p)}</span></div>
      <div className="seg" role="tablist" aria-label={app.T.travelMode}>
        {MODES.map((m) => (
          <button type="button" key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => app.go(`/route/${p.id}?mode=${m}`, { replace: true })}>
            <Icon name={m} /> {app.T[m]}
          </button>
        ))}
      </div>
      </div>
      {(!r || r.loading) && <div className="loading" role="status">{app.T.calculating}</div>}
      {res && res.ok && (
        <>
          <div className="route-summary" data-testid="route-summary">
            <div><span className="big-num">{formatDuration(res.duration_s)}</span><span className="unit">{app.T.estimated}</span></div>
            <div className="route-dist">{app.T.road} {formatDistance(res.distance_m)}</div>
          </div>
          <div className="route-actions">
            <button type="button" className="btn btn-primary btn-xl" data-testid="send-to-phone" onClick={share}><Icon name="qr" /> {app.T.sendToPhone}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { if (r.playing) { app.map.current?.stopRoute(); app.setRoute({ ...r, playing: false }); } else { app.map.current?.playRoute(res.geometry); app.setRoute({ ...r, playing: true }); } }}>
              <Icon name={r.playing ? 'stop_btn' : 'play_btn'} /> {r.playing ? app.T.stop : app.T.play}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { app.map.current?.stopRoute(); app.setRoute({ ...r, playing: false }); app.map.current?.fitRoute(res.geometry); }}>{app.T.overview}</button>
          </div>
          <section className="section">
            <h3 className="section-title">{app.T.roadsUsed}</h3>
            <ul className="roads">{res.roads.slice(0, 4).map((x) => <li key={x.category}>{x.category}<span>{formatDistance(x.distance_m)}</span></li>)}</ul>
          </section>
          <ul className="warnings">{res.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <p className="hint">{app.T.routeOkNote}</p>
          <p className="source-note">{app.T.routeSource}：{res.source}（{app.T.routeSelfNote}）</p>
        </>
      )}
      {res && !res.ok && (
        <div className="notice notice-critical" data-testid="route-failed" role="alert">
          <strong>{app.T.routeUnavailable}</strong>
          <p>{res.message}</p>
          {res.warnings.map((w) => <p key={w}>{w}</p>)}
          <p>{app.T.askStaff}</p>
          {res.status !== 'restriction_undetermined' && res.status !== 'blocked_by_restriction' && (
            <button type="button" className="btn btn-ghost" onClick={() => app.showQr(googleMapsDirUrl(p, mode, app.mode === 'kiosk' ? null : app.origin), app.name(p), app.T.gmapsDestNote)}>
              <Icon name="qr" /> {app.T.openGmapsDest}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
