import { useEffect, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, Icon, PanelHeader, PlaceCard } from '../common.tsx';
import { currentEdition, editionStatus, EVENT_STATUS_LABEL, mayInviteVisit } from '../../domain/events.ts';
import type { EventInfo } from '../../domain/types.ts';
import { track } from '../../app/data.ts';

const SEASONS = [['all', 'すべて', 'All'], ['spring', '春', 'Spring'], ['summer', '夏', 'Summer'], ['autumn', '秋', 'Autumn'], ['winter', '冬', 'Winter']] as const;
const MONTH_OF: Record<string, number[]> = {}; // typical_period から月を推定しない（カレンダーは確定日程と「例年」表示を分ける）

export function EventsList() {
  const app = useApp();
  const [season, setSeason] = useState<string>('all');
  const list = app.bundle.events.filter((e) => e.publication_status === 'published' && (season === 'all' || e.season === season));
  void MONTH_OF;
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.T.events} onBack={() => app.go('/')} />
      <div className="chips">
        {SEASONS.map(([k, ja, en]) => <Chip key={k} on={season === k} onClick={() => setSeason(k)}>{app.locale === 'en' ? en : ja}</Chip>)}
        <Chip onClick={() => app.go('/calendar')}><Icon name="calendar" /> {app.locale === 'en' ? 'Calendar' : '年間カレンダー'}</Chip>
      </div>
      <div className="list">
        {list.map((e) => <EventCard key={e.id} e={e} />)}
      </div>
    </div>
  );
}

function EventCard({ e }: { e: EventInfo }) {
  const app = useApp();
  const { edition, status } = currentEdition(e, app.now);
  return (
    <button type="button" className={`card event-card ev-feature-${e.feature ?? 'none'}`} onClick={() => app.go(`/event/${e.id}`)} data-event={e.id}>
      <div className="event-card-top">
        {status && <span className={`ev-badge ev-${status}`}>{EVENT_STATUS_LABEL[status]}</span>}
        <span className="ev-season">{SEASONS.find((s) => s[0] === e.season)?.[1]}</span>
      </div>
      <div className="card-title">{app.locale === 'en' && e.name_en ? e.name_en : e.name}</div>
      <div className="card-menu">{edition?.start_date ? `${edition.year}年 ${edition.start_date.slice(5)} 〜 ${edition.end_date?.slice(5) ?? ''}` : edition?.typical_period}</div>
    </button>
  );
}

export function EventDetail({ id }: { id: string }) {
  const app = useApp();
  const e = app.bundle.events.find((x) => x.id === id && x.publication_status === 'published');
  useEffect(() => { if (e) track('event_view', { event_id: e.id }); }, [id]);
  if (!e) return <div className="panel-scroll"><PanelHeader title="—" /><p className="hint">このイベントは公開されていません。</p></div>;
  const { edition, status } = currentEdition(e, app.now);
  const venue = e.place_id ? app.placeById.get(e.place_id) : null;
  const invite = mayInviteVisit(e, app.now);
  return (
    <div className={`panel-scroll event-detail feature-${e.feature ?? 'none'}`} data-testid="event-detail">
      <PanelHeader title={e.name} kicker={app.T.events} />
      {e.feature && (
        <div className={`feature-hero feature-hero-${e.feature}`}>
          <span className="feature-label">{e.feature === 'kotan' ? '冬季特設' : '秋季特設'}</span>
          <strong>{e.feature === 'kotan' ? '凍った湖の上の、幻の村' : '1年に1度だけの、紅葉の庭園'}</strong>
        </div>
      )}
      <div className="detail-status">
        {status && <span className={`ev-badge ev-${status}`} data-testid="event-status">{EVENT_STATUS_LABEL[status]}</span>}
        <span>{edition?.start_date ? `${edition.start_date} 〜 ${edition.end_date ?? ''}${edition.open_time ? ` ${edition.open_time}〜${edition.close_time ?? ''}` : ''}` : edition?.typical_period}</span>
      </div>
      {edition?.status_note && <div className={`notice ${status === 'cancelled' || status === 'postponed' ? 'notice-critical' : 'notice-info'}`} role="note">{edition.status_note}</div>}
      {!invite && (e.feature === 'fukuhara' || status === 'cancelled' || status === 'postponed') && (
        <div className="notice notice-warning" data-testid="no-entry-notice" role="alert">
          {status === 'cancelled' ? 'このイベントは中止です。来場しないでください。' : status === 'postponed' ? 'このイベントは延期されています。公式発表をご確認ください。' : '現在は公開期間外です。期間外は入場できません。'}
        </div>
      )}
      <p className="lead">{e.summary}</p>
      {edition?.details?.length ? <ul className="bullets">{edition.details.map((d) => <li key={d}>{d}</li>)}</ul> : (
        <p className="hint">当年の実施内容（{e.feature === 'kotan' ? 'アイスバー・氷上露天風呂・会場図・予約など' : e.feature === 'fukuhara' ? '公開時間・紅葉状況・園内図・散策ルート・駐車場など' : '時間・会場・料金など'}）は公式発表後に掲載します。</p>
      )}
      {edition?.safety?.length ? (
        <section className="section">
          <h3 className="section-title">安全・注意事項</h3>
          <ul className="bullets warn">{edition.safety.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
      ) : null}
      {e.feature === 'fukuhara' && !e.place_id && <p className="hint">福原山荘の位置・駐車場は公式情報で確認中のため、地図・道案内は表示していません。インフォメーションデスクでご案内します。</p>}
      {venue && invite && <PlaceCard p={venue} />}
      {venue && !invite && e.feature !== 'fukuhara' && (
        <section className="section">
          <h3 className="section-title">会場周辺</h3>
          <PlaceCard p={venue} />
        </section>
      )}
      {e.official_url && <button type="button" className="btn btn-ghost" onClick={() => app.showQr(e.official_url!, e.name, '最新の開催情報・中止情報は公式サイトでご確認ください。')}><Icon name="qr" /> 公式サイトをスマホで開く</button>}
      {e.contact && <p className="hint">お問い合わせ：{e.contact}</p>}
      {edition?.source && <p className="source-note">出典：<a href={edition.source.url} target="_blank" rel="noopener">{edition.source.publisher}</a>（確認日 {edition.verified_at ?? edition.source.retrieved_at}）</p>}
    </div>
  );
}

export function EventCalendar() {
  const app = useApp();
  const year = Number(new Date(app.now.getTime() + 9 * 3600_000).toISOString().slice(0, 4));
  const rows = app.bundle.events.filter((e) => e.publication_status === 'published').map((e) => {
    const eds = e.editions.filter((x) => x.publication_status === 'published' && (x.year === year || x.year === year + 1));
    return { e, eds };
  });
  return (
    <div className="panel-scroll">
      <PanelHeader title={app.locale === 'en' ? 'Event calendar' : '年間カレンダー'} onBack={() => app.go('/events')} />
      <p className="hint">確定した日程のみ日付で表示します。「例年」は目安で、今年の開催を保証するものではありません。</p>
      <table className="cal">
        <thead><tr><th>イベント</th><th>開催回</th><th>状態</th></tr></thead>
        <tbody>
          {rows.flatMap(({ e, eds }) => eds.map((x) => {
            const s = editionStatus(x, app.now);
            return (
              <tr key={x.id} onClick={() => app.go(`/event/${e.id}`)}>
                <td>{e.name}</td>
                <td>{x.start_date ? `${x.start_date} 〜 ${x.end_date ?? ''}` : `${x.year}年：${x.typical_period}`}</td>
                <td><span className={`ev-badge ev-${s}`}>{EVENT_STATUS_LABEL[s]}</span></td>
              </tr>
            );
          }))}
        </tbody>
      </table>
    </div>
  );
}
