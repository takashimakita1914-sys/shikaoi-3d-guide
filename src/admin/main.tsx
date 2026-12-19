import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './admin.css';
import { api, ApiError, setCsrf, ROLE_LABEL, STATUS_LABEL, canPublish, canEditEntity, fmtJst, todayJst, type AdminUser, type Item } from './api.ts';
import { PlaceEditor, EventEditor, SignageEditor, GiftEditor, AlertEditor, RestrictionEditor, template } from './editors.tsx';
import { StatusSel, Row, Text, Num, Sel, DateTime } from './fields.tsx';
import { MapPicker } from './MapPicker.tsx';
import type { KioskSettings, Place } from '../domain/types.ts';

const ENT: Record<string, { label: string; title(d: any): string; sub?(d: any): string }> = {
  places: { label: '施設・お店', title: (d) => d.name, sub: (d) => [d.address, d.phone].filter(Boolean).join(' ／ ') },
  events: { label: 'イベント', title: (d) => d.name, sub: (d) => (d.editions ?? []).map((e: any) => `${e.year}: ${e.start_date ?? '日程未定'}${e.status_override ? `（${({ cancelled: '中止', postponed: '延期', changed: '変更' } as any)[e.status_override]}）` : ''}`).join(' ／ ') },
  signage: { label: '待機画面', title: (d) => d.title, sub: (d) => `${({ furusato: 'ふるさと納税', tourism: '観光', gourmet: 'グルメ', event: 'イベント', alert: 'お知らせ' } as any)[d.kind]} ・ ${d.seconds}秒${d.end_at ? ` ・ 〜${fmtJst(d.end_at)}` : ''}` },
  gifts: { label: '返礼品', title: (d) => d.name, sub: (d) => `${d.provider_name ?? ''} ${d.amount_yen ? d.amount_yen.toLocaleString() + '円' : ''} ・ ${d.supervision === 'pending' ? '監修待ち' : d.supervision === 'approved' ? '監修済み' : '監修不要'} ・ ${d.accepting === true ? '受付中' : d.accepting === false ? '受付停止' : '受付状況未確認'}` },
  alerts: { label: 'お知らせ', title: (d) => d.title, sub: (d) => `${fmtJst(d.start_at)} 〜 ${fmtJst(d.end_at)}` },
  restrictions: { label: '通行規制', title: (d) => d.name, sub: (d) => `${d.verified ? '確認済み' : '未確認（経路案内を停止）'} ・ ${fmtJst(d.start_at)} 〜 ${fmtJst(d.end_at)}` },
};

type Route = { page: string; entity?: string; id?: string };
function parseHash(): Route {
  const [p, entity, id] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const page = p || 'home';
  return page === 'list' || page === 'edit' ? { page, entity, id } : { page };
}
const go = (h: string) => { location.hash = h; };

function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; err: string | null; reload(): void; loading: boolean } {
  const [state, setState] = useState<{ data: T | null; err: string | null; loading: boolean }>({ data: null, err: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then((data) => live && setState({ data, err: null, loading: false }), (e) => live && setState({ data: null, err: e.message, loading: false }));
    return () => { live = false; };
  }, [...deps, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

// ---------------------------------------------------------------- ログイン
function Login({ onDone }: { onDone(u: AdminUser): void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="login-wrap">
      <form className="login" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true); setErr('');
        try {
          const r = await api<{ user: AdminUser; csrf: string }>('POST', 'login', { username: f.get('username'), password: f.get('password') });
          setCsrf(r.csrf); onDone(r.user);
        } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
      }}>
        <h1>SHIKAOI 3D GUIDE<br /><small>情報管理</small></h1>
        <label>ユーザー名<input name="username" autoComplete="username" required autoFocus /></label>
        <label>パスワード<input name="password" type="password" autoComplete="current-password" required /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn-main" disabled={busy}>{busy ? '確認中…' : 'ログイン'}</button>
        <p className="muted">案内端末（公開端末）ではログインしないでください。作業後は必ずログアウトしてください。</p>
      </form>
    </div>
  );
}

function ChangePassword({ forced, onDone }: { forced?: boolean; onDone(): void }) {
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);
  return (
    <form className="card narrow" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (f.get('next') !== f.get('next2')) return setErr('新しいパスワードが一致しません');
      try { await api('POST', 'password', { current: f.get('current'), next: f.get('next') }); setOk(true); setErr(''); onDone(); } catch (x) { setErr((x as Error).message); }
    }}>
      <h2>パスワードの変更</h2>
      {forced && <p className="notice">初回ログインのため、パスワードを変更してください。</p>}
      <label>現在のパスワード<input name="current" type="password" autoComplete="current-password" required /></label>
      <label>新しいパスワード（12文字以上・英字と数字を含む）<input name="next" type="password" autoComplete="new-password" minLength={12} required /></label>
      <label>新しいパスワード（確認）<input name="next2" type="password" autoComplete="new-password" minLength={12} required /></label>
      {err && <p className="err" role="alert">{err}</p>}
      {ok && <p className="ok">変更しました。</p>}
      <button className="btn-main">変更する</button>
    </form>
  );
}

// ---------------------------------------------------------------- ダッシュボード
function Home({ user }: { user: AdminUser }) {
  const places = useAsync(() => api<{ items: Item<Place>[] }>('GET', 'content/places'), []);
  const props = useAsync(() => api<{ items: any[] }>('GET', 'proposals'), []);
  const kiosk = useAsync(() => api<KioskSettings>('GET', 'settings/kiosk'), []);
  const events = useAsync(() => api<{ items: Item[] }>('GET', 'content/events'), []);
  const fresh = kiosk.data?.freshness_days ?? 180;
  const checks = useMemo(() => {
    const ps = (places.data?.items ?? []).filter((x) => x.publication_status === 'published').map((x) => x.data);
    const old = ps.filter((p) => !p.verified_at || (Date.now() - Date.parse(p.verified_at)) / 864e5 > fresh);
    const noHours = ps.filter((p) => p.kinds.includes('eat') && (!p.hours || !p.hours.rules.length));
    const noPrice = ps.filter((p) => p.menu.length && p.menu.every((m) => m.price_yen == null));
    const estimated = ps.filter((p) => p.location_accuracy !== 'field_verified');
    return { total: ps.length, old, noHours, noPrice, estimated };
  }, [places.data, fresh]);
  const tbd = (events.data?.items ?? []).filter((e) => e.publication_status === 'published' && !e.data.editions.some((x: any) => x.start_date && x.end_date && x.end_date >= todayJst()));
  return (
    <div className="page">
      <h2>ようこそ、{user.display_name} さん <small className="muted">（{ROLE_LABEL[user.role]}）</small></h2>
      {!canPublish(user) && <p className="notice">公開中の情報を変更すると「承認待ち」になり、観光協会・町職員の承認後に案内端末へ反映されます。</p>}
      <div className="tiles">
        {(['places', 'events', 'signage', 'gifts', 'alerts', 'restrictions'] as const).filter((e) => user.role !== 'business' || e === 'places').map((e) => (
          <a key={e} className="tile" href={`#/list/${e}`}><b>{ENT[e].label}</b><span>一覧・編集</span></a>
        ))}
      </div>
      {!!props.data?.items.length && (
        <section className="card">
          <h3>承認待ち（{props.data.items.length}件）</h3>
          <Proposals items={props.data.items} user={user} reload={props.reload} />
        </section>
      )}
      <section className="card">
        <h3>情報の点検</h3>
        <ul className="checks">
          <li><b>{checks.old.length}</b> 件：確認から{fresh}日以上経過した施設 {checks.old.slice(0, 8).map((p) => <a key={p.id} href={`#/edit/places/${p.id}`}>{p.name}</a>)}</li>
          <li><b>{checks.noHours.length}</b> 件：営業時間が未登録の飲食店 {checks.noHours.slice(0, 8).map((p) => <a key={p.id} href={`#/edit/places/${p.id}`}>{p.name}</a>)}</li>
          <li><b>{checks.noPrice.length}</b> 件：メニュー価格が未確認の施設（検索の「予算」で除外されます）</li>
          <li><b>{checks.estimated.length}</b> / {checks.total} 件：位置が現地未確認（出典の地図ピン等）</li>
          <li><b>{tbd.length}</b> 件：今後の日程が未登録のイベント {tbd.map((e) => <a key={e.data.id} href={`#/edit/events/${e.data.id}`}>{e.data.name}</a>)}</li>
        </ul>
      </section>
      <section className="card">
        <h3>案内端末で確認</h3>
        <p><a href="/?kiosk=1" target="_blank" rel="noopener">案内端末の画面を開く</a>（別タブ）・<a href="/?kiosk=1&now=2027-02-10T11:00:00%2B09:00" target="_blank" rel="noopener">2027年2月10日11時として表示</a></p>
        <Preview />
      </section>
    </div>
  );
}

function Preview() {
  const [at, setAt] = useState<string | null>(null);
  const r = useAsync(() => api<any>('GET', 'preview' + (at ? `?at=${encodeURIComponent(at)}` : '')), [at]);
  return (
    <div className="preview">
      <Row label="この日時に公開される件数"><DateTime v={at} on={setAt} /></Row>
      {r.data && <p>施設 {r.data.counts.places} ／ イベント {r.data.counts.events} ／ 返礼品 {r.data.counts.gifts} ／ 待機画面 {r.data.counts.signage} ／ お知らせ {r.data.counts.alerts} ／ 通行規制 {r.data.counts.restrictions}</p>}
    </div>
  );
}

function Proposals({ items, user, reload }: { items: any[]; user: AdminUser; reload(): void }) {
  const [msg, setMsg] = useState('');
  return (
    <>
      {msg && <p className="notice">{msg}</p>}
      <table className="tbl">
        <thead><tr><th>日時</th><th>種別</th><th>対象</th><th>提案者</th><th /></tr></thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>{fmtJst(p.created_at)}</td><td>{ENT[p.entity]?.label ?? p.entity}</td>
              <td><a href={`#/edit/${p.entity}/${p.entity_id}`}>{ENT[p.entity]?.title(p.data) ?? p.entity_id}</a>{p.note && <small className="muted"> {p.note}</small>}<ProposalDiff p={p} /></td>
              <td>{p.username}</td>
              <td className="nowrap">{canPublish(user) ? <>
                <button className="btn-main sm" onClick={async () => { try { await api('POST', `proposals/${p.id}/approve`); setMsg('承認して公開しました'); reload(); } catch (e) { setMsg((e as Error).message); } }}>承認して公開</button>
                <button className="btn-sub sm" onClick={async () => { if (!confirm('この提案を却下しますか？')) return; await api('POST', `proposals/${p.id}/reject`); reload(); }}>却下</button>
              </> : '承認待ち'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function ProposalDiff({ p }: { p: any }) {
  const cur = useAsync(() => api<Item>('GET', `content/${p.entity}/${p.entity_id}`).catch(() => null), [p.id]);
  if (!cur.data) return null;
  const diff = Object.keys({ ...cur.data.data, ...p.data }).filter((k) => k !== 'version' && JSON.stringify(cur.data!.data[k]) !== JSON.stringify(p.data[k]));
  return <details><summary>変更点 {diff.length}項目</summary><Diff before={cur.data.data} after={p.data} keys={diff} /></details>;
}
function Diff({ before, after, keys }: { before: any; after: any; keys: string[] }) {
  const show = (v: unknown) => (v == null ? '（なし）' : typeof v === 'string' ? v : JSON.stringify(v, null, 1));
  return (
    <table className="tbl diff">
      <tbody>{keys.map((k) => <tr key={k}><th>{k}</th><td className="before"><pre>{show(before?.[k])}</pre></td><td className="after"><pre>{show(after?.[k])}</pre></td></tr>)}</tbody>
    </table>
  );
}

// ---------------------------------------------------------------- 一覧
function List({ entity, user }: { entity: string; user: AdminUser }) {
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [deleted, setDeleted] = useState(false);
  const r = useAsync(() => api<{ items: Item[] }>('GET', `content/${entity}${deleted ? '?deleted=1' : ''}`), [entity, deleted]);
  const meta = ENT[entity];
  if (!meta) return <p>不明な種別です</p>;
  const items = (r.data?.items ?? []).filter((x) => (!st || x.publication_status === st) && (!q || JSON.stringify(x.data).includes(q)));
  const canCreate = canEditEntity(user, entity) && user.role !== 'business';
  return (
    <div className="page">
      <div className="page-head">
        <h2>{meta.label}</h2>
        {canCreate && <button className="btn-main" onClick={() => { const id = prompt('新しいID（英小文字・数字・ハイフン）を入力してください'); if (id && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) go(`#/edit/${entity}/${id}?new`); else if (id) alert('IDは英小文字・数字・ハイフンで入力してください'); }}>＋ 新規登録</button>}
      </div>
      <div className="filters">
        <input type="search" placeholder="名前・住所などで絞り込み" value={q} onChange={(e) => setQ(e.target.value)} aria-label="絞り込み" />
        <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="公開状態"><option value="">すべての状態</option>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label className="check"><input type="checkbox" checked={deleted} onChange={(e) => setDeleted(e.target.checked)} /> 削除済みも表示</label>
        <span className="muted">{items.length}件</span>
      </div>
      {r.err && <p className="err">{r.err}</p>}
      <ul className="list" data-testid="admin-list">
        {items.map((x) => (
          <li key={x.data.id} className={x.deleted_at ? 'deleted' : ''}>
            <a href={`#/edit/${entity}/${x.data.id}`}>
              <span className={`badge st-${x.publication_status}`}>{x.deleted_at ? '削除済み' : STATUS_LABEL[x.publication_status]}</span>
              <b>{meta.title(x.data) || x.data.id}</b>
              {!!x.pending && <span className="badge pend">承認待ち{x.pending}</span>}
              <small>{meta.sub?.(x.data)}</small>
              <small className="muted">更新 {fmtJst(x.updated_at)}</small>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- 編集
function Edit({ entity, id, user }: { entity: string; id: string; user: AdminUser }) {
  const isNew = location.hash.endsWith('?new');
  const cleanId = id.replace(/\?new$/, '');
  const [item, setItem] = useState<Item | null>(null);
  const [d, setD] = useState<any>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err' | 'notice'; text: string; errors?: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const places = useAsync(() => (entity === 'events' || entity === 'gifts' ? api<{ items: Item<Place>[] }>('GET', 'content/places') : Promise.resolve({ items: [] })), [entity]);
  const placeOpts = useMemo(() => (places.data?.items ?? []).map((x) => [x.data.id, x.data.name] as [string, string]), [places.data]);
  const load = useCallback(async () => {
    setMsg(null);
    if (isNew) { setItem(null); setD(template(entity, cleanId)); return; }
    try { const r = await api<Item>('GET', `content/${entity}/${cleanId}`); setItem(r); setD(r.data); } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  }, [entity, cleanId, isNew]);
  useEffect(() => { void load(); }, [load]);
  const dirty = !!d && JSON.stringify(d) !== JSON.stringify(item?.data ?? (isNew ? null : d));
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h);
  }, [dirty]);
  if (!d) return <div className="page">{msg ? <p className="err">{msg.text}</p> : '読み込み中…'}</div>;
  const editable = canEditEntity(user, entity) && !item?.deleted_at;
  const set = (fn: (x: any) => any) => setD((x: any) => fn(x));

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api<any>('PUT', `content/${entity}/${cleanId}`, { data: d, version: item?.version ?? null });
      if (r.proposal_id) { setMsg({ kind: 'notice', text: r.message }); }
      else { setItem(r); setD(r.data); setMsg({ kind: 'ok', text: `保存しました（版 ${r.version}）。${r.publication_status === 'published' ? '案内端末には1分程度で反映されます。' : '公開状態ではないため、案内端末には表示されません。'}` }); if (isNew) history.replaceState(null, '', `#/edit/${entity}/${cleanId}`); }
    } catch (e) {
      const x = e as ApiError;
      setMsg({ kind: 'err', text: x.message, errors: x.body?.errors });
    } finally { setBusy(false); }
  };
  const del = async () => {
    if (!item || !confirm('削除しますか？（論理削除。履歴から復元できます）')) return;
    try { await api('DELETE', `content/${entity}/${cleanId}?version=${item.version}`); go(`#/list/${entity}`); } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  };
  const Editor = { places: PlaceEditor, events: EventEditor, signage: SignageEditor, gifts: GiftEditor, alerts: AlertEditor, restrictions: RestrictionEditor }[entity] as (p: any) => ReactNode;
  return (
    <div className="page edit">
      <div className="page-head sticky">
        <a href={`#/list/${entity}`} className="back">← {ENT[entity]?.label}一覧</a>
        <h2>{ENT[entity]?.title(d) || cleanId} {isNew && <small>（新規）</small>}</h2>
        <StatusSel v={d.publication_status} on={(v) => set((x) => ({ ...x, publication_status: v }))} canPublish={canPublish(user)} />
        <div className="actions">
          {item && <a className="btn-sub" href={`#/history/${entity}/${cleanId}`}>変更履歴</a>}
          {item && canPublish(user) && editable && <button className="btn-sub danger" onClick={del}>削除</button>}
          {editable && <button className="btn-main" onClick={save} disabled={busy || (!dirty && !isNew)} data-testid="save">{busy ? '保存中…' : dirty || isNew ? '保存する' : '保存済み'}</button>}
        </div>
      </div>
      {msg && (
        <div className={'msg ' + msg.kind} role={msg.kind === 'err' ? 'alert' : 'status'}>
          {msg.text}
          {msg.errors && <ul>{msg.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          {msg.kind === 'err' && /他の人/.test(msg.text) && <button className="btn-sub sm" onClick={load}>最新を読み込む（入力中の内容は破棄）</button>}
        </div>
      )}
      {item?.deleted_at && <p className="notice">このデータは削除されています（{fmtJst(item.deleted_at)}）。<a href={`#/history/${entity}/${cleanId}`}>履歴から復元</a>できます。</p>}
      {!editable && !item?.deleted_at && <p className="notice">閲覧のみです。</p>}
      <fieldset disabled={!editable} className="ed">
        <Editor d={d} set={set} isNew={isNew} places={placeOpts} />
      </fieldset>
    </div>
  );
}

// ---------------------------------------------------------------- 履歴
function History({ entity, id, user }: { entity?: string; id?: string; user: AdminUser }) {
  const r = useAsync(() => api<{ items: any[] }>('GET', `audit?limit=200${entity ? `&entity=${entity}` : ''}${id ? `&id=${encodeURIComponent(id)}` : ''}`), [entity, id]);
  const [open, setOpen] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const ACT: Record<string, string> = { create: '新規', update: '更新', delete: '削除', restore: '復元', approve: '承認', propose: '提案', reject: '却下', import: 'CSV取込', export: 'CSV書出', settings: '設定', login: 'ログイン', login_failed: 'ログイン失敗', password: 'パスワード変更', user_create: 'ユーザー作成', user_update: 'ユーザー変更', seed: '初期投入' };
  return (
    <div className="page">
      <div className="page-head"><h2>変更履歴{id && <small>：{id}</small>}</h2>{id && <a className="btn-sub" href={`#/edit/${entity}/${id}`}>編集画面へ</a>}</div>
      {msg && <p className="notice">{msg}</p>}
      <table className="tbl">
        <thead><tr><th>日時</th><th>操作</th><th>担当</th><th>対象</th><th /></tr></thead>
        <tbody>
          {(r.data?.items ?? []).map((a) => (
            <tr key={a.id}>
              <td className="nowrap">{fmtJst(a.at)}</td><td>{ACT[a.action] ?? a.action}</td><td>{a.username}</td>
              <td>{a.entity && ENT[a.entity] ? <a href={`#/history/${a.entity}/${a.entity_id}`}>{ENT[a.entity].label}：{a.entity_id}</a> : `${a.entity ?? ''} ${a.entity_id ?? ''}`}</td>
              <td className="nowrap">
                {(a.has_before || a.has_after) && ENT[a.entity] && <button className="btn-sub sm" onClick={async () => setOpen(await api('GET', `audit/${a.id}`))}>内容</button>}
                {a.has_before && ENT[a.entity] && ['admin', 'staff', 'association'].includes(user.role) && <button className="btn-sub sm" onClick={async () => {
                  if (!confirm('この変更の「変更前」の内容に戻しますか？（新しい版として保存）')) return;
                  try { const e = await api<any>('GET', `audit/${a.id}`); if (!e.before) return; await api('POST', `audit/${a.id}/restore`); setMsg('復元しました'); r.reload(); } catch (e) { setMsg((e as Error).message); }
                }}>この変更前に戻す</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && (
        <div className="modal" onClick={() => setOpen(null)}>
          <div className="modal-body" onClick={(e) => e.stopPropagation()}>
            <h3>{ACT[open.action] ?? open.action}：{open.entity_id}（{fmtJst(open.at)}・{open.username}）</h3>
            {(() => { const b = open.before ? JSON.parse(open.before) : {}; const af = open.after ? JSON.parse(open.after) : {}; const keys = Object.keys({ ...b, ...af }).filter((k) => k !== 'version' && JSON.stringify(b[k]) !== JSON.stringify(af[k])); return <Diff before={b} after={af} keys={keys} />; })()}
            <button className="btn-main" onClick={() => setOpen(null)}>閉じる</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 端末設定
function Settings({ user }: { user: AdminUser }) {
  const r = useAsync(() => api<KioskSettings>('GET', 'settings/kiosk'), []);
  const [d, setD] = useState<KioskSettings | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; errors?: string[] } | null>(null);
  useEffect(() => { if (r.data) setD(r.data); }, [r.data]);
  if (!d) return <div className="page">読み込み中…</div>;
  const editable = canEditEntity(user, 'settings');
  const up = <K extends keyof KioskSettings>(k: K, v: KioskSettings[K]) => setD({ ...d, [k]: v });
  const localhost = /localhost|127\.0\.0\.1/.test(d.public_base_url);
  return (
    <div className="page">
      <div className="page-head"><h2>案内端末の設定</h2>{editable && <button className="btn-main" onClick={async () => { try { setD(await api('PUT', 'settings/kiosk', d)); setMsg({ ok: true, text: '保存しました' }); } catch (e) { setMsg({ ok: false, text: (e as Error).message, errors: (e as ApiError).body?.errors }); } }}>保存する</button>}</div>
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')}>{msg.text}{msg.errors && <ul>{msg.errors.map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
      <fieldset disabled={!editable} className="ed">
        <section className="ed-sec"><header><h3>QRコード</h3></header>
          <Row label="公開URL（スマートフォンで開くアドレス）" wide hint="QRコードに載せる本番URL。個人情報・トークンは含めない"><Text v={d.public_base_url} on={(v) => up('public_base_url', v ?? '')} type="url" /></Row>
          {localhost && <p className="notice">現在はローカルアドレスです。スマートフォンからは開けません。本番公開後のURLを設定してください。</p>}
        </section>
        <section className="ed-sec"><header><h3>案内の起点（端末の設置場所）</h3></header>
          <div className="grid2">
            <Row label="設置場所の名称"><Text v={d.location_name} on={(v) => up('location_name', v ?? '')} /></Row>
            <Row label="位置の確かさ"><Sel v={d.origin.accuracy} on={(v) => up('origin', { ...d.origin, accuracy: v ?? 'source_pin' })} opts={[['source_pin', '出典の地図ピン'], ['field_verified', '現地確認済み']]} /></Row>
            <Row label="補足" wide><Text v={d.origin.note} on={(v) => up('origin', { ...d.origin, note: v ?? '' })} /></Row>
          </div>
          <MapPicker mode="point" value={[[d.origin.lng, d.origin.lat]]} onChange={(v) => v[0] && up('origin', { ...d.origin, lng: v[0][0], lat: v[0][1] })} />
        </section>
        <section className="ed-sec"><header><h3>待機画面</h3></header>
          <div className="grid2">
            <Row label="無操作で待機画面に戻るまで（秒）"><Num v={d.idle_seconds} on={(v) => up('idle_seconds', v ?? 90)} min={30} max={900} step={5} /></Row>
            <Row label="戻る前の確認表示（秒）"><Num v={d.idle_warning_seconds} on={(v) => up('idle_warning_seconds', v ?? 15)} min={5} step={1} /></Row>
            {(['furusato', 'tourism', 'gourmet', 'event'] as const).map((k) => (
              <Row key={k} label={`表示時間の比率：${({ furusato: 'ふるさと納税', tourism: '観光', gourmet: 'グルメ', event: 'イベント' })[k]}（%）`}><Num v={d.signage_mix[k]} on={(v) => up('signage_mix', { ...d.signage_mix, [k]: v ?? 0 })} min={0} max={100} step={5} /></Row>
            ))}
            <Row label="最初の言語"><Sel v={d.default_locale} on={(v) => up('default_locale', v ?? 'ja')} opts={[['ja', '日本語'], ['en', 'English']]} /></Row>
            <Row label="情報の鮮度の目安（日）"><Num v={d.freshness_days} on={(v) => up('freshness_days', v ?? 180)} min={7} max={730} step={1} /></Row>
          </div>
        </section>
      </fieldset>
    </div>
  );
}

// ---------------------------------------------------------------- CSV
function Csv({ user }: { user: AdminUser }) {
  const [kind, setKind] = useState<'places' | 'menu'>('places');
  const [text, setText] = useState('');
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState('');
  const run = async (commit: boolean) => {
    setErr('');
    try { setRes(await api('POST', `import/${kind}${commit ? '?commit=1' : ''}`, undefined, text)); if (commit) setText(''); } catch (e) { setErr((e as Error).message); setRes((e as ApiError).body?.items ? (e as ApiError).body : null); }
  };
  return (
    <div className="page">
      <h2>CSVでまとめて更新</h2>
      <section className="card">
        <h3>1. 書き出し</h3>
        <p><a className="btn-sub" href="/api/admin/export/places.csv" download>施設の基本情報（places.csv）</a> <a className="btn-sub" href="/api/admin/export/menu.csv" download>メニュー・価格（menu.csv）</a></p>
        <p className="muted">Excelで開いて編集し、CSV（UTF-8）で保存してください。<code>version</code> 列は変更しないでください（他の人の更新との衝突検出に使います）。</p>
      </section>
      <section className="card">
        <h3>2. 取り込み（確認してから反映）</h3>
        <Row label="種類"><Sel v={kind} on={(v) => { setKind(v ?? 'places'); setRes(null); }} opts={[['places', '施設の基本情報'], ['menu', 'メニュー・価格（施設ごとに全メニューを置き換え）']]} /></Row>
        <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setRes(null); } }} />
        {text && <p className="muted">{text.split(/\r?\n/).filter(Boolean).length - 1} 行を読み込みました。</p>}
        <div className="actions">
          <button className="btn-sub" disabled={!text} onClick={() => run(false)}>内容を確認</button>
          <button className="btn-main" disabled={!text || !res?.preview || res.errors > 0 || !res.changed} onClick={() => run(true)}>{canPublish(user) ? '反映する' : '承認依頼として送る'}</button>
        </div>
        {err && <p className="err">{err}</p>}
        {res && (
          <>
            <p><b>{res.preview ? '確認結果' : '反映しました'}</b>：{res.rows}行・変更 {res.changed}件・誤り {res.errors}件{res.errors ? '（誤りがあるため反映できません。1件でも誤りがあれば全件反映しません）' : ''}</p>
            <table className="tbl">
              <thead><tr><th>行</th><th>ID</th><th>変更項目</th><th>誤り</th></tr></thead>
              <tbody>{res.items.filter((x: any) => x.changed.length || x.errors.length).map((x: any) => <tr key={x.id + x.line} className={x.errors.length ? 'bad' : ''}><td>{x.line}</td><td>{x.id}</td><td>{x.changed.join(', ')}</td><td>{x.errors.join(' ／ ')}</td></tr>)}</tbody>
            </table>
          </>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- 分析
function Analytics() {
  const [days, setDays] = useState(30);
  const r = useAsync(() => api<any>('GET', `analytics?days=${days}`), [days]);
  const places = useAsync(() => api<{ items: Item<Place>[] }>('GET', 'content/places'), []);
  const nameOf = (id: string) => places.data?.items.find((x) => x.data.id === id)?.data.name ?? id;
  const T: Record<string, string> = { session_start: '利用開始', search: 'キーワード検索', category_search: '料理から探す', search_zero: '該当なし', place_view: '施設詳細', event_view: 'イベント詳細', route_generated: '道案内', qr_shown: 'QR表示', qr_access: 'QRからスマホで開いた', nav_handoff: '地図アプリへ', gift_link: 'ふるさと納税', language: '言語切替', error: '表示エラー' };
  const Bars = ({ rows, label }: { rows: any[]; label(r: any): string }) => {
    const max = Math.max(1, ...rows.map((x) => x.n));
    return <table className="tbl bars"><tbody>{rows.map((x, i) => <tr key={i}><th>{label(x)}</th><td><span className="bar" style={{ width: `${(x.n / max) * 100}%` }} />{x.n}</td></tr>)}</tbody></table>;
  };
  return (
    <div className="page">
      <div className="page-head"><h2>利用状況</h2><Sel v={String(days)} on={(v) => setDays(Number(v))} opts={[['7', '直近7日'], ['30', '直近30日'], ['90', '直近90日'], ['365', '直近1年']]} /></div>
      <p className="muted">個人を特定する情報・検索語・位置は記録していません（施設ID・料理カテゴリ・操作種別のみ）。</p>
      {r.data && <div className="grid2">
        <section className="card"><h3>操作の種類</h3><Bars rows={r.data.by_type} label={(x) => T[x.type] ?? x.type} /></section>
        <section className="card"><h3>よく見られた施設</h3><Bars rows={r.data.top_places} label={(x) => nameOf(x.place_id)} /></section>
        <section className="card"><h3>選ばれた料理・項目</h3><Bars rows={r.data.top_categories} label={(x) => x.category} /></section>
        <section className="card"><h3>該当なしになった条件</h3><Bars rows={r.data.zero_results} label={(x) => x.detail ?? '（条件なし）'} /><p className="muted">店舗情報の追加・メニュー登録の参考にしてください。</p></section>
        <section className="card"><h3>時間帯別の利用開始</h3><Bars rows={r.data.by_hour} label={(x) => `${x.hour}時`} /></section>
        <section className="card"><h3>日別の利用開始</h3><Bars rows={r.data.by_day} label={(x) => x.day} /></section>
      </div>}
    </div>
  );
}

// ---------------------------------------------------------------- ユーザー
function Users({ me }: { me: AdminUser }) {
  const r = useAsync(() => api<{ items: AdminUser[] }>('GET', 'users'), []);
  const [msg, setMsg] = useState('');
  return (
    <div className="page">
      <h2>ユーザー管理</h2>
      {msg && <p className="notice">{msg}</p>}
      <table className="tbl">
        <thead><tr><th>ユーザー名</th><th>表示名</th><th>権限</th><th>担当施設</th><th>最終ログイン</th><th>状態</th><th /></tr></thead>
        <tbody>
          {(r.data?.items ?? []).map((u) => (
            <tr key={u.id} className={u.disabled ? 'deleted' : ''}>
              <td>{u.username}</td><td>{u.display_name}</td>
              <td><select value={u.role} disabled={u.id === me.id} onChange={async (e) => { await api('PUT', `users/${u.id}`, { role: e.target.value }); r.reload(); }}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
              <td>{u.role === 'business' ? <input defaultValue={u.place_ids.join(',')} placeholder="施設ID（カンマ区切り）" onBlur={async (e) => { await api('PUT', `users/${u.id}`, { place_ids: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }); r.reload(); }} /> : '—'}</td>
              <td>{fmtJst(u.last_login_at)}</td>
              <td>{u.disabled ? '停止中' : u.must_change_password ? '初回変更待ち' : '有効'}</td>
              <td className="nowrap">
                {u.id !== me.id && <button className="btn-sub sm" onClick={async () => { await api('PUT', `users/${u.id}`, { disabled: !u.disabled }); r.reload(); }}>{u.disabled ? '再開' : '停止'}</button>}
                <button className="btn-sub sm" onClick={async () => { const pw = prompt('仮パスワード（12文字以上・英字と数字）。本人へは対面または電話で伝えてください'); if (!pw) return; try { await api('PUT', `users/${u.id}`, { password: pw }); setMsg(`${u.username} のパスワードを再設定しました（次回ログイン時に変更が必要）`); } catch (e) { setMsg((e as Error).message); } }}>パスワード再設定</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="card narrow" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await api('POST', 'users', { username: f.get('username'), display_name: f.get('display_name'), role: f.get('role'), password: f.get('password'), place_ids: String(f.get('place_ids') ?? '').split(',').map((x) => x.trim()).filter(Boolean) });
          (e.target as HTMLFormElement).reset(); setMsg('ユーザーを追加しました（初回ログイン時にパスワード変更が必要）'); r.reload();
        } catch (x) { setMsg((x as Error).message); }
      }}>
        <h3>ユーザーを追加</h3>
        <label>ユーザー名（英小文字・数字）<input name="username" required pattern="[a-z0-9_.\-]{3,64}" /></label>
        <label>表示名<input name="display_name" required /></label>
        <label>権限<select name="role" defaultValue="staff">{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>担当施設ID（事業者のみ・カンマ区切り）<input name="place_ids" /></label>
        <label>仮パスワード（12文字以上・英字と数字）<input name="password" type="password" minLength={12} required autoComplete="new-password" /></label>
        <button className="btn-main">追加する</button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- 全体
function App() {
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);
  const [route, setRoute] = useState<Route>(parseHash());
  const [histArgs, setHistArgs] = useState<string[]>([]);
  useEffect(() => {
    const h = () => { setRoute(parseHash()); setHistArgs(location.hash.replace(/^#\/?/, '').split('/').slice(1)); };
    h();
    addEventListener('hashchange', h);
    const un = () => setUser(null);
    addEventListener('admin:unauthorized', un);
    api<{ user: AdminUser; csrf: string }>('GET', 'me').then((r) => { setCsrf(r.csrf); setUser(r.user); }, () => setUser(null));
    return () => { removeEventListener('hashchange', h); removeEventListener('admin:unauthorized', un); };
  }, []);
  // 30分操作がなければ自動ログアウト（サーバー側でも失効）
  useEffect(() => {
    if (!user) return;
    let t = setTimeout(logout, 30 * 60e3);
    const reset = () => { clearTimeout(t); t = setTimeout(logout, 30 * 60e3); };
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, reset);
    return () => { clearTimeout(t); for (const ev of ['pointerdown', 'keydown']) removeEventListener(ev, reset); };
  }, [user?.id]);
  async function logout() { try { await api('POST', 'logout'); } catch { /* ignore */ } setCsrf(''); setUser(null); location.hash = ''; }

  if (user === undefined) return <div className="login-wrap">読み込み中…</div>;
  if (!user) return <Login onDone={setUser} />;
  if (user.must_change_password) return <div className="login-wrap"><ChangePassword forced onDone={() => setUser({ ...user, must_change_password: 0 })} /></div>;
  const nav: [string, string, boolean][] = [
    ['#/', 'ホーム', true],
    ['#/list/places', '施設・お店', true],
    ['#/list/events', 'イベント', user.role !== 'business'],
    ['#/list/signage', '待機画面', user.role !== 'business'],
    ['#/list/gifts', '返礼品', user.role !== 'business'],
    ['#/list/alerts', 'お知らせ', user.role !== 'business'],
    ['#/list/restrictions', '通行規制', user.role !== 'business'],
    ['#/settings', '端末設定', user.role !== 'business'],
    ['#/csv', 'CSV一括更新', user.role !== 'viewer'],
    ['#/analytics', '利用状況', ['admin', 'staff', 'association', 'viewer'].includes(user.role)],
    ['#/history', '変更履歴', user.role !== 'business'],
    ['#/users', 'ユーザー', user.role === 'admin'],
    ['#/password', 'パスワード変更', true],
  ];
  const cur = location.hash || '#/';
  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">SHIKAOI 3D GUIDE<small>情報管理</small></div>
        {nav.filter((n) => n[2]).map(([h, l]) => <a key={h} href={h} className={cur === h || (h !== '#/' && cur.startsWith(h.replace('list', 'edit').replace(/\/$/, ''))) || (h !== '#/' && cur.startsWith(h)) ? 'on' : ''}>{l}</a>)}
        <div className="who">{user.display_name}<small>{ROLE_LABEL[user.role]}</small><button onClick={logout} data-testid="logout">ログアウト</button></div>
      </nav>
      <main>
        {route.page === 'home' && <Home user={user} />}
        {route.page === 'list' && route.entity && <List entity={route.entity} user={user} />}
        {route.page === 'edit' && route.entity && route.id && <Edit key={route.entity + route.id} entity={route.entity} id={route.id} user={user} />}
        {route.page === 'history' && <History entity={histArgs[0]} id={histArgs[1]} user={user} />}
        {route.page === 'settings' && <Settings user={user} />}
        {route.page === 'csv' && <Csv user={user} />}
        {route.page === 'analytics' && <Analytics />}
        {route.page === 'users' && user.role === 'admin' && <Users me={user} />}
        {route.page === 'password' && <div className="page"><ChangePassword onDone={() => {}} /></div>}
      </main>
    </div>
  );
}

createRoot(document.getElementById('admin-root')!).render(<StrictMode><App /></StrictMode>);
