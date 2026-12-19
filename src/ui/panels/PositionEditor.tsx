import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader } from '../common.tsx';
import type { Place, PlaceKind } from '../../domain/types.ts';

/** 発注者が位置調整画面で指定し、反映済みの施設（2026-12-19） */
const CONFIRMED = ['torisei-shikaoi', 'shokujidokoro-spot', 'osakaya', 'hayakawa', 'bikkuri-sushi', 'soba-kato', 'michinoeki-urimaku', 'mori-no-kitchen-kawai', 'roadhouse-nest', 'michinoeki-shikaoi'];
const KEY = 'shikaoi.posEdits';
const KEY_OK = 'shikaoi.posOk';

/** 一覧の分け方（最初に当てはまった分類に入れる） */
const GROUPS: { title: string; kinds: PlaceKind[] }[] = [
  { title: 'グルメ', kinds: ['eat'] },
  { title: '道の駅・お土産', kinds: ['roadside_station', 'shop'] },
  { title: '観光・体験', kinds: ['see', 'play', 'event_venue'] },
  { title: '宿泊・温泉・キャンプ', kinds: ['stay', 'onsen', 'camp'] },
];

type Moved = Record<string, { lat: number; lng: number }>;
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };

/**
 * 位置調整（#/pos、管理用）：全施設のピンを確認し、ずれていればドラッグして正しい建物に置く。
 * 「この位置でOK」で確認済みにもできる。結果は文字で書き出して開発担当へ送る。
 * データは変更・送信しない（この端末に一時保存するだけ）。
 */
export function PositionEditor() {
  const app = useApp();
  const [moved, setMoved] = useState<Moved>(() => load<Moved>(KEY, {}));
  const [ok, setOk] = useState<string[]>(() => load<string[]>(KEY_OK, []));
  const [cur, setCur] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const groups = useMemo(() => {
    const used = new Set<string>();
    const all = [...app.placeById.values()].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    const out = GROUPS.map((g) => {
      const items = all.filter((p) => !used.has(p.id) && p.kinds.some((k) => g.kinds.includes(k)));
      for (const p of items) used.add(p.id);
      return { title: g.title, items };
    });
    out.push({ title: '便利情報・その他', items: all.filter((p) => !used.has(p.id)) });
    return out.filter((g) => g.items.length);
  }, [app.placeById]);
  const total = app.placeById.size;

  // 反映済み（データと同じ位置）になったものは一時保存から外す
  useEffect(() => {
    const same = Object.entries(moved).filter(([id, v]) => { const p = app.placeById.get(id); return p && Math.abs(p.lat - v.lat) < 2e-6 && Math.abs(p.lng - v.lng) < 2e-6; });
    if (same.length) setMoved((m) => { const n = { ...m }; for (const [id] of same) delete n[id]; return n; });
  }, []);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(moved)); }, [moved]);
  useEffect(() => { localStorage.setItem(KEY_OK, JSON.stringify(ok)); }, [ok]);
  // 以前に動かした位置を地図に反映
  useEffect(() => { const t = setTimeout(() => { for (const [id, v] of Object.entries(moved)) app.map.current?.movePin(id, v.lng, v.lat); }, 800); return () => clearTimeout(t); }, []);
  useEffect(() => () => { app.map.current?.setDraggable(null); }, []);

  const status = (id: string) => (moved[id] ? 'moved' : ok.includes(id) ? 'ok' : CONFIRMED.includes(id) ? 'done' : 'todo');
  const checked = [...app.placeById.keys()].filter((id) => status(id) !== 'todo').length;

  const pickPlace = (p: Place) => {
    setCur(p.id);
    app.select(p.id);
    const at = moved[p.id] ? { ...p, ...moved[p.id] } : p;
    app.map.current?.topDown(at);
    app.map.current?.setDraggable(p.id, (id, lng, lat) => {
      setMoved((m) => ({ ...m, [id]: { lng: +lng.toFixed(6), lat: +lat.toFixed(6) } }));
      setOk((o) => o.filter((x) => x !== id));
    });
  };
  const reset = (id: string) => {
    const p = app.placeById.get(id); if (!p) return;
    app.map.current?.movePin(id, p.lng, p.lat);
    setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
    setOk((o) => o.filter((x) => x !== id));
  };
  const markOk = (id: string) => {
    reset(id);
    setOk((o) => [...o.filter((x) => x !== id), id]);
    // 次の未確認へ進む
    const flat = groups.flatMap((g) => g.items);
    const next = flat.slice(flat.findIndex((p) => p.id === id) + 1).find((p) => status(p.id) === 'todo' && p.id !== id);
    if (next) pickPlace(next); else { setCur(null); app.map.current?.setDraggable(null); }
  };

  const name = (id: string) => app.placeById.get(id)?.name ?? '';
  const text = [
    ...Object.entries(moved).map(([id, v]) => `${id} ${v.lat},${v.lng}  # ${name(id)}`),
    ...ok.filter((id) => !moved[id]).map((id) => `${id} OK  # ${name(id)}`),
  ].join('\n');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { (document.getElementById('pos-out') as HTMLTextAreaElement | null)?.select(); }
  };

  const LABEL = { moved: '位置を変更', ok: 'この位置でOK', done: '反映済み', todo: '未確認' } as const;
  const row = (p: Place) => {
    const st = status(p.id);
    const on = cur === p.id;
    return (
      <li key={p.id} className={`pos-row is-${st}${on ? ' is-on' : ''}`}>
        <button type="button" className="pos-pick" onClick={() => pickPlace(p)} data-id={p.id}>
          <span className="pos-name">{p.name}</span>
          <span className="pos-state">{st !== 'todo' && <Icon name="check" />}{on && st === 'todo' ? 'ずれていればピンを動かす' : LABEL[st]}</span>
        </button>
        {on && st !== 'moved' && st !== 'ok' && <button type="button" className="pos-okbtn" onClick={() => markOk(p.id)} data-testid="pos-ok">この位置でOK</button>}
        {(st === 'moved' || st === 'ok') && <button type="button" className="pos-reset" onClick={() => reset(p.id)} aria-label={`${p.name}を元に戻す`}>元に戻す</button>}
      </li>
    );
  };

  return (
    <div className="panel-scroll pos-editor" data-testid="pos-editor">
      <PanelHeader title="ピンの位置確認" kicker="管理用" onBack={() => app.go('/')} />
      <ol className="pos-steps">
        <li>一覧から施設を選ぶと、地図が真上からその施設に寄ります。</li>
        <li>ピンが正しければ「この位置でOK」。ずれていれば、ピンを指で押さえたまま正しい建物（入口）の上まで動かして離します。</li>
        <li>終わったら（途中でも）「コピー」を押し、開発担当に送ってください。</li>
      </ol>
      <div className="pos-progress" data-testid="pos-progress">
        <span>確認 <strong>{checked}</strong> / {total} 件</span>
        <span className="pos-bar"><span style={{ width: `${Math.round((checked / Math.max(1, total)) * 100)}%` }} /></span>
      </div>
      <p className="hint">この画面ではデータは書き換わりません（この端末に一時保存するだけです）。途中で閉じても続きから再開できます。</p>
      {groups.map((g) => (
        <section key={g.title} className="pos-group">
          <h3 className="section-title">{g.title}<span className="count">{g.items.filter((p) => status(p.id) !== 'todo').length} / {g.items.length}</span></h3>
          <ul className="pos-list">{g.items.map(row)}</ul>
        </section>
      ))}
      <div className="pos-out">
        <h3 className="section-title">送る内容（{text ? text.split('\n').length : 0}件）</h3>
        <textarea id="pos-out" readOnly value={text || '（まだ確認した施設はありません）'} rows={Math.min(12, Math.max(3, (text ? text.split('\n').length : 0) + 1))} data-testid="pos-out" />
        <button type="button" className="btn btn-primary btn-block" onClick={copy} disabled={!text}><Icon name="check" /> {copied ? 'コピーしました' : 'コピー'}</button>
      </div>
    </div>
  );
}
