import { useEffect, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PlaceThumb, StatusBadge, SourceNote } from '../common.tsx';
import { parseShareHash, googleMapsDirUrl, appleMapsDirUrl } from '../../domain/share.ts';
import { evaluateHours } from '../../domain/hours.ts';
import { track } from '../../app/data.ts';
import type { Mode } from '../../domain/route.ts';

/** QRから開いたスマホ画面（S18）：目的地を復元し、ナビアプリへ引き継ぐ */
export function MobileGo() {
  const app = useApp();
  const params = parseShareHash(location.hash);
  const p = params ? app.placeById.get(params.to) : undefined;
  const [mode, setMode] = useState<Mode>(params?.mode ?? 'car');
  useEffect(() => { if (p) { track('qr_access', { place_id: p.id, mode }); app.select(p.id, true); } }, [p?.id]);
  if (!params || !p) {
    return (
      <div className="panel-scroll mobile-go">
        <h2 className="panel-title">{app.T.destNotFound}</h2>
        <p className="hint">{app.T.destNotFoundNote}</p>
        <button type="button" className="btn btn-primary" onClick={() => app.go('/')}>{app.T.toGuideTop}</button>
      </div>
    );
  }
  const h = evaluateHours(p.hours, app.now);
  return (
    <div className="panel-scroll mobile-go" data-testid="mobile-go">
      <p className="panel-kicker">SHIKAOI 3D GUIDE ／ {app.T.destination}</p>
      <h2 className="panel-title" data-testid="mobile-dest">{app.name(p)}</h2>
      <PlaceThumb p={p} size="lg" />
      <div className="detail-status"><StatusBadge h={h} /></div>
      {p.notice && <div className="notice notice-warning">{p.notice}</div>}
      <div className="seg">
        {(['car', 'walk', 'bike'] as Mode[]).map((m) => <button type="button" key={m} className={mode === m ? 'is-on' : ''} onClick={() => setMode(m)}><Icon name={m} /> {app.T[m]}</button>)}
      </div>
      <a className="btn btn-primary btn-xl" href={googleMapsDirUrl(p, mode)} target="_blank" rel="noopener" data-testid="open-gmaps" onClick={() => track('nav_handoff', { app: 'google', place_id: p.id })}>{app.T.openGoogle}</a>
      <a className="btn btn-ghost btn-xl" href={appleMapsDirUrl(p, mode, p.name)} target="_blank" rel="noopener" onClick={() => track('nav_handoff', { app: 'apple', place_id: p.id })}>{app.T.openApple}</a>
      <p className="hint">{app.T.externalNavNote}</p>
      <button type="button" className="btn btn-ghost" onClick={() => app.go(`/place/${p.id}`)}>{app.T.placeDetails}</button>
      <dl className="facts">
        {p.address && <><dt>{app.T.address}</dt><dd>{p.address}</dd></>}
        {p.phone && <><dt>{app.T.phone}</dt><dd><a href={`tel:${p.phone}`}>{p.phone}</a></dd></>}
      </dl>
      <SourceNote p={p} />
    </div>
  );
}
