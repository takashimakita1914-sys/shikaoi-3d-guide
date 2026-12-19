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
        if (!cancelled) app.setRoute({ placeId: p.id, mode, result: { ok: false, status: 'error', message: '道路データを読み込めませんでした。', mode, geometry: [], distance_m: 0, duration_s: 0, snap: null, warnings: [], roads: [], source: '', computed_at: new Date().toISOString(), avoided_restrictions: [] }, loading: false, playing: false });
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
      ? '設置用の公開URLが未設定のため、このQRはこの端末と同じネットワーク内でのみ有効です（管理画面で公開URLを設定してください）。'
      : 'スマートフォンで目的地を開き、Googleマップ等のナビアプリへ引き継げます。外部の地図アプリでは経路が再計算されます。');
  };
  return (
    <div className="panel-scroll" data-testid="route-panel">
      <PanelHeader title={app.name(p)} kicker={app.T.routeTitle} onBack={() => app.go(`/place/${p.id}`)} />
      <div className="route-from"><span className="dot-origin" /> {app.origin.label}<br /><span className="dot-dest" /> {app.name(p)}</div>
      <div className="seg" role="tablist" aria-label="移動手段">
        {MODES.map((m) => (
          <button type="button" key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => app.go(`/route/${p.id}?mode=${m}`, { replace: true })}>
            <Icon name={m} /> {app.T[m]}
          </button>
        ))}
      </div>
      {(!r || r.loading) && <div className="loading" role="status">経路を計算しています…</div>}
      {res && res.ok && (
        <>
          <div className="route-summary" data-testid="route-summary">
            <div><span className="big-num">{formatDuration(res.duration_s)}</span><span className="unit">（推定）</span></div>
            <div className="route-dist">{app.T.road} {formatDistance(res.distance_m)}</div>
          </div>
          <div className="route-actions">
            <button type="button" className="btn btn-primary btn-xl" data-testid="send-to-phone" onClick={share}><Icon name="qr" /> {app.T.sendToPhone}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { if (r.playing) { app.map.current?.stopRoute(); app.setRoute({ ...r, playing: false }); } else { app.map.current?.playRoute(res.geometry); app.setRoute({ ...r, playing: true }); } }}>
              <Icon name={r.playing ? 'stop_btn' : 'play_btn'} /> {r.playing ? app.T.stop : app.T.play}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { app.map.current?.stopRoute(); app.setRoute({ ...r, playing: false }); app.map.current?.fitRoute(res.geometry); }}>{app.locale === 'en' ? 'Overview' : '全体を表示'}</button>
          </div>
          <section className="section">
            <h3 className="section-title">{app.locale === 'en' ? 'Roads used' : '主な経路'}</h3>
            <ul className="roads">{res.roads.slice(0, 4).map((x) => <li key={x.category}>{x.category}<span>{formatDistance(x.distance_m)}</span></li>)}</ul>
          </section>
          <ul className="warnings">{res.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <p className="source-note">経路データ：{res.source}（自前の経路計算。駐車場・入口の位置は現地未確認）</p>
        </>
      )}
      {res && !res.ok && (
        <div className="notice notice-critical" data-testid="route-failed" role="alert">
          <strong>{app.locale === 'en' ? 'Directions unavailable' : '道案内を表示できません'}</strong>
          <p>{res.message}</p>
          {res.warnings.map((w) => <p key={w}>{w}</p>)}
          <p>{app.locale === 'en' ? 'Please ask staff at the information desk.' : 'インフォメーションデスクの職員にお尋ねください。'}</p>
          {res.status !== 'restriction_undetermined' && res.status !== 'blocked_by_restriction' && (
            <button type="button" className="btn btn-ghost" onClick={() => app.showQr(googleMapsDirUrl(p, mode, app.mode === 'kiosk' ? null : app.origin), app.name(p), '目的地の座標をGoogleマップで開きます。経路はGoogleマップ側で計算されます。')}>
              <Icon name="qr" /> {app.locale === 'en' ? 'Open destination in Google Maps' : '目的地だけをGoogleマップで開く'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
