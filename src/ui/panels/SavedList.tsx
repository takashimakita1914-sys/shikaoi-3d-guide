import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader, PlaceCard, PlaceThumb, StatusBadge } from '../common.tsx';
import { buildListUrl, buildMenuUrl, googleMapsCourseUrl, googleMapsDirUrl, LIST_MAX } from '../../domain/share.ts';
import { evaluateHours } from '../../domain/hours.ts';
import { LOCALES, type Locale } from '../../app/i18n.ts';
import { track } from '../../app/data.ts';

/** 「行きたい所に追加」ボタン（施設詳細などで使う） */
export function SaveButton({ id }: { id: string }) {
  const app = useApp();
  const on = app.saved.includes(id);
  const full = !on && app.saved.length >= LIST_MAX;
  return (
    <button type="button" className={`btn btn-save${on ? ' is-on' : ''}`} aria-pressed={on} disabled={full} title={full ? app.T.savedMax : undefined} data-testid="save-toggle"
      onClick={() => { app.toggleSaved(id); if (!on) track('place_view', { place_id: id, kind: 'saved' }); }}>
      <Icon name={on ? 'heartFill' : 'heart'} /> {on ? app.T.saveRemove : app.T.saveAdd}
    </button>
  );
}

/** 案内端末：行きたい所リスト。QRでスマホへまとめて送る */
export function SavedList() {
  const app = useApp();
  const places = app.saved.map((id) => app.placeById.get(id)).filter((p) => !!p);
  useEffect(() => { app.highlight(places.map((p) => p.id)); return () => app.highlight(null); }, [app.saved.join()]);
  const base = app.bundle.kiosk.public_base_url || location.origin + location.pathname;
  return (
    <div className="panel-scroll" data-testid="saved-list">
      <PanelHeader title={app.T.savedTitle} onBack={() => app.back()} />
      {places.length === 0 ? (
        <div className="empty-state"><Icon name="heart" /><p>{app.T.savedEmpty}</p></div>
      ) : (
        <>
          <div className="list">
            {places.map((p) => (
              <div key={p.id} className="saved-row">
                <PlaceCard p={p} />
                <button type="button" className="btn btn-ghost saved-remove" onClick={() => app.toggleSaved(p.id)} aria-label={`${app.T.saveRemove}：${app.name(p)}`}><Icon name="close" /></button>
              </div>
            ))}
          </div>
          <p className="hint">{app.T.savedMax}</p>
          <button type="button" className="btn btn-primary btn-block" data-testid="saved-qr" onClick={() => {
            track('qr_shown', { kind: 'list', count: places.length });
            app.showQr(buildListUrl(base, places.map((p) => p.id), app.locale), app.T.savedTitle, app.T.savedQrNote);
          }}><Icon name="qr" /> {app.T.savedToPhone}</button>
        </>
      )}
    </div>
  );
}

/** スマホ：QRで受け取った行きたい所リスト（地図を読み込まない軽い画面） */
export function MobileList({ ids, locale, setLocale }: { ids: string[]; locale: Locale; setLocale(l: Locale): void }) {
  const app = useApp();
  const T = app.T;
  const places = ids.map((id) => app.placeById.get(id)).filter((p) => !!p);
  useEffect(() => { track('qr_access', { kind: 'list', count: places.length }); document.title = `${T.savedTitle} | SHIKAOI`; }, []);
  const base = location.origin + location.pathname;
  return (
    <div className="mm" data-testid="mobile-list">
      <header className="mm-top"><span className="mm-brand">SHIKAOI 3D GUIDE</span><span className="mm-top-title">{T.savedTitle}</span></header>
      <div className="mm-langs" role="radiogroup" aria-label="Language・言語">
        {LOCALES.map((l) => (
          <button type="button" key={l.id} role="radio" aria-checked={locale === l.id} lang={l.html} className={locale === l.id ? 'is-on' : ''}
            onClick={() => { setLocale(l.id); history.replaceState(null, '', `#/l/${ids.join(',')}?lang=${l.id}`); }}>{l.label}</button>
        ))}
      </div>
      <div className="mm-body">
        {places.length === 0 ? <p className="hint">{T.destNotFound}</p> : (
          <>
            {places.length > 1 && <a className="btn btn-primary btn-block" href={googleMapsCourseUrl(places, 'car')} target="_blank" rel="noopener" data-testid="list-all"><Icon name="route" /> {T.savedAllInMaps}</a>}
            <ol className="ml-list">
              {places.map((p) => {
                const h = evaluateHours(p.hours, app.now);
                const today = h.todayRanges.map((r) => `${r.open}–${r.close}`).join(' / ');
                return (
                  <li key={p.id} className="ml-item" data-place={p.id}>
                    <PlaceThumb p={p} size="sm" />
                    <div className="ml-body">
                      <h2 className="ml-name">{app.name(p)}</h2>
                      {locale !== 'ja' && <p className="ml-ja" lang="ja">{p.name}</p>}
                      <p className="ml-hours"><StatusBadge h={h} compact /> {today}</p>
                      {p.address && <p className="ml-addr" lang="ja">{p.address}</p>}
                      <div className="ml-actions">
                        <a className="btn btn-ghost" href={googleMapsDirUrl(p, 'car')} target="_blank" rel="noopener"><Icon name="car" /> {T.savedNavigate}</a>
                        {p.menu.length > 0 && <a className="btn btn-ghost" href={buildMenuUrl(base, p.id, locale).replace(/src=qr/, 'src=list')}><Icon name="eat" /> {T.savedOpenMenu}</a>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        <a className="btn btn-ghost btn-block" href="#/">{T.toGuideTop}</a>
      </div>
    </div>
  );
}
