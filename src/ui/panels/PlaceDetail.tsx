import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader, PlaceThumb, SourceNote, StatusBadge } from '../common.tsx';
import { evaluateHours, formatRanges, rangesForDate, jstParts } from '../../domain/hours.ts';
import { formatDistance, haversineM } from '../../domain/geo.ts';
import { AREA_LABEL, ATTR_LABEL, TAG_LABEL, kindMeta } from '../meta.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../../domain/search.ts';
import { track } from '../../app/data.ts';

const WD = ['日', '月', '火', '水', '木', '金', '土'];

export function PlaceDetail({ id }: { id: string }) {
  const app = useApp();
  const p = app.placeById.get(id);
  useEffect(() => { if (p) { app.select(p.id, true); track('place_view', { place_id: p.id }); } return () => app.select(null); }, [id]);
  if (!p) {
    return (
      <div className="panel-scroll">
        <PanelHeader title={app.locale === 'en' ? 'Not found' : '見つかりません'} />
        <p className="hint">{app.locale === 'en' ? 'This place is not published.' : 'この施設は公開されていないか、掲載が終了しました。'}</p>
      </div>
    );
  }
  const h = evaluateHours(p.hours, app.now);
  const meta = kindMeta(p);
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  const today = jstParts(app.now).date;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.parse(today + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    const r = p.hours ? rangesForDate(p.hours, d) : null;
    return { d, wd: WD[new Date(d + 'T00:00:00Z').getUTCDay()], r };
  });
  const relatedEvents = app.bundle.events.filter((e) => e.place_id === p.id && e.publication_status === 'published');
  const nearbyFood = app.bundle.places
    .filter((q) => q.id !== p.id && q.publication_status === 'published' && q.kinds.includes('eat'))
    .map((q) => ({ q, d: haversineM(p, q) }))
    .filter((x) => x.d < 3000).sort((a, b) => a.d - b.d).slice(0, 3);
  const knownAttrs = Object.entries(p.attributes).filter(([, v]) => v !== null);
  return (
    <div className="panel-scroll detail" data-testid="place-detail">
      <PanelHeader title={app.name(p)} kicker={`${app.locale === 'en' ? meta.label_en : meta.label}・${AREA_LABEL[p.area]}`} />
      <PlaceThumb p={p} size="lg" />
      {p.notice && <div className="notice notice-warning" role="note"><Icon name="alert" /> {p.notice}</div>}
      <div className="detail-status">
        <StatusBadge h={h} />
        <span className="dist">{app.T.straight} {formatDistance(haversineM(app.origin, p))}</span>
      </div>
      <p className="lead">{app.summary(p)}</p>

      <div className="detail-actions">
        {!p.walk_only && (
          <button type="button" className="btn btn-route" data-testid="go-here" onClick={() => app.go(`/route/${p.id}`)}>
            <Icon name="route" /> {app.T.goHere}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => app.map.current?.flyToPlace(p)}><Icon name="pin" /> {app.locale === 'en' ? 'Show on map' : '地図で見る'}</button>
      </div>
      {p.walk_only && <p className="hint">{app.locale === 'en' ? 'Not accessible by car.' : '車では行けない場所のため、道案内は表示しません。'}</p>}

      {p.menu.length > 0 && (
        <section className="section">
          <h3 className="section-title">{app.T.menu}</h3>
          <ul className="menu-list">
            {p.menu.map((m) => (
              <li key={m.id}>
                <span>{m.name}</span>
                <span className="menu-tags">{m.food.map((f) => cats.find((c) => c.id === f)?.icon).filter(Boolean).join(' ')}</span>
                <span className="menu-price">{m.price_yen != null ? `¥${m.price_yen.toLocaleString()}` : app.T.priceUnknown}</span>
              </li>
            ))}
          </ul>
          <p className="hint">{app.locale === 'en' ? 'Menu items are those listed by the source; availability may vary.' : '出典に掲載されている料理です。提供状況・価格は店舗にご確認ください。'}</p>
        </section>
      )}

      <section className="section">
        <h3 className="section-title">{app.T.hours}</h3>
        {p.hours ? (
          <>
            <table className="week">
              <tbody>
                {week.map(({ d, wd, r }, i) => (
                  <tr key={d} className={i === 0 ? 'is-today' : ''}>
                    <th>{d.slice(5).replace('-', '/')}（{wd}）</th>
                    <td>{!r ? '—' : r.closedAs ? (r.closedAs === 'regular_holiday' ? '定休日' : r.closedAs === 'no_hours_today' ? '営業なし' : r.reason ?? '休業') : formatRanges(r.ranges)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hours-text">{p.hours.text}</p>
            {p.hours.note && <p className="hint">{p.hours.note}</p>}
            {p.hours.irregular && <p className="hint">{app.locale === 'en' ? 'Irregular closures — please call ahead.' : '不定休があります。来店前に電話でご確認ください。'}</p>}
          </>
        ) : (
          <p className="hint">{app.locale === 'en' ? 'Hours are not registered. Please check with the facility.' : '営業時間は未登録です（要確認）。施設へお問い合わせください。'}</p>
        )}
      </section>

      {p.fees && p.fees.length > 0 && (
        <section className="section">
          <h3 className="section-title">{app.locale === 'en' ? 'Fees' : '料金'}</h3>
          <ul className="fees">{p.fees.map((f) => <li key={f.label}>{f.label} <strong>¥{f.yen.toLocaleString()}</strong></li>)}</ul>
        </section>
      )}

      <section className="section">
        <dl className="facts">
          {p.address && <><dt>{app.T.address}</dt><dd>{p.address}</dd></>}
          {p.phone && <><dt>{app.T.phone}</dt><dd>{p.phone}</dd></>}
          {p.url && <><dt>{app.T.website}</dt><dd className="url">{p.url.replace(/^https?:\/\//, '')}</dd></>}
          <dt>{app.locale === 'en' ? 'Facilities' : '設備・条件'}</dt>
          <dd>{knownAttrs.length ? knownAttrs.map(([k, v]) => `${ATTR_LABEL[k]?.[0] ?? k}：${v ? app.T.yes : app.T.no}`).join('、') : (app.locale === 'en' ? 'Parking, payment etc. unconfirmed' : '駐車場・決済・バリアフリー等は未確認')}</dd>
        </dl>
        {p.tags.length > 0 && <div className="tags">{p.tags.map((t) => TAG_LABEL[t] && <span key={t} className="tag">{TAG_LABEL[t]}</span>)}</div>}
      </section>

      {(relatedEvents.length > 0 || p.furusato_listed) && (
        <section className="section">
          {relatedEvents.map((e) => <button type="button" key={e.id} className="card link-card" onClick={() => app.go(`/event/${e.id}`)}><Icon name="calendar" /> {e.name}</button>)}
          {p.furusato_listed && <button type="button" className="card link-card" onClick={() => app.go('/furusato')}><Icon name="gift" /> {app.locale === 'en' ? 'This business offers Furusato Nozei gifts' : 'この事業者はふるさと納税に出品しています'}</button>}
        </section>
      )}

      {nearbyFood.length > 0 && (
        <section className="section">
          <h3 className="section-title">{app.locale === 'en' ? 'Food nearby' : '周辺のグルメ'}</h3>
          {nearbyFood.map(({ q, d }) => (
            <button type="button" key={q.id} className="card link-card" onClick={() => app.go(`/place/${q.id}`)}>{app.name(q)} <span className="dist">{app.T.straight} {formatDistance(d)}</span></button>
          ))}
        </section>
      )}
      <SourceNote p={p} />
      {p.location_accuracy !== 'field_verified' && <p className="hint">{app.locale === 'en' ? 'Map position is from the source and has not been field-verified.' : '地図上の位置は出典の掲載位置で、入口・駐車場は現地未確認です。'}</p>}
    </div>
  );
}
