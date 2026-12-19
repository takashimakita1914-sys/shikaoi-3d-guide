import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader } from '../common.tsx';
import type { Place } from '../../domain/types.ts';

/** ご指摘のあった施設（2026-12-19）。一覧の先頭に出す */
const REPORTED = ['torisei-shikaoi', 'shokujidokoro-spot', 'osakaya', 'hayakawa', 'bikkuri-sushi', 'soba-kato', 'michinoeki-urimaku', 'mori-no-kitchen-kawai', 'roadhouse-nest', 'michinoeki-shikaoi'];
const KEY = 'shikaoi.posEdits';

type Moved = Record<string, { lat: number; lng: number }>;

/**
 * 位置調整（#/pos）：ピンをドラッグして正しい建物に置き、座標を文字で書き出す。
 * データは変更・送信しない（この端末に一時保存するだけ）。書き出した文字を開発担当へ送り、出典付きで反映する。
 */
export function PositionEditor() {
  const app = useApp();
  const [moved, setMoved] = useState<Moved>(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Moved; } catch { return {}; } });
  const [cur, setCur] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const places = useMemo(() => {
    const all = [...app.placeById.values()];
    const rep = REPORTED.map((id) => app.placeById.get(id)).filter(Boolean) as Place[];
    const rest = all.filter((p) => !REPORTED.includes(p.id) && p.kinds.some((k) => k === 'eat' || k === 'roadside_station' || k === 'shop')).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    return { rep, rest };
  }, [app.placeById]);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(moved)); }, [moved]);
  // 以前に動かした位置を地図に反映
  useEffect(() => { const t = setTimeout(() => { for (const [id, v] of Object.entries(moved)) app.map.current?.movePin(id, v.lng, v.lat); }, 800); return () => clearTimeout(t); }, []);
  useEffect(() => () => { app.map.current?.setDraggable(null); }, []);

  const pickPlace = (p: Place) => {
    setCur(p.id);
    app.select(p.id);
    const at = moved[p.id] ? { ...p, ...moved[p.id] } : p;
    app.map.current?.topDown(at);
    app.map.current?.setDraggable(p.id, (id, lng, lat) => setMoved((m) => ({ ...m, [id]: { lng: +lng.toFixed(6), lat: +lat.toFixed(6) } })));
  };
  const reset = (id: string) => {
    const p = app.placeById.get(id); if (!p) return;
    app.map.current?.movePin(id, p.lng, p.lat);
    setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
  };

  const text = Object.entries(moved).map(([id, v]) => `${id} ${v.lat},${v.lng}  # ${app.placeById.get(id)?.name ?? ''}`).join('\n');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { (document.getElementById('pos-out') as HTMLTextAreaElement | null)?.select(); }
  };

  const row = (p: Place) => (
    <li key={p.id} className={`pos-row${cur === p.id ? ' is-on' : ''}${moved[p.id] ? ' is-moved' : ''}`}>
      <button type="button" className="pos-pick" onClick={() => pickPlace(p)} data-id={p.id}>
        <span className="pos-name">{p.name}</span>
        <span className="pos-state">{moved[p.id] ? <><Icon name="check" /> 調整済み</> : cur === p.id ? 'ピンを動かしてください' : '選ぶ'}</span>
      </button>
      {moved[p.id] && <button type="button" className="pos-reset" onClick={() => reset(p.id)} aria-label={`${p.name}を元に戻す`}>元に戻す</button>}
    </li>
  );

  return (
    <div className="panel-scroll pos-editor" data-testid="pos-editor">
      <PanelHeader title="ピンの位置調整" kicker="管理用" onBack={() => app.go('/')} />
      <ol className="pos-steps">
        <li>下の一覧からお店を選ぶと、地図がそのお店に寄ります。</li>
        <li>地図上のピンを指で押さえたまま、正しい建物（入口）の上まで動かして離します。</li>
        <li>全部終わったら「コピー」を押し、開発担当に送ってください。</li>
      </ol>
      <p className="hint">この画面ではデータは書き換わりません（この端末に一時保存するだけです）。送っていただいた位置を確認して反映します。</p>
      <h3 className="section-title">ご指摘のお店</h3>
      <ul className="pos-list">{places.rep.map(row)}</ul>
      <details className="pos-more"><summary>そのほかのお店・施設</summary><ul className="pos-list">{places.rest.map(row)}</ul></details>
      <div className="pos-out">
        <h3 className="section-title">送る内容（{Object.keys(moved).length}件）</h3>
        <textarea id="pos-out" readOnly value={text || '（まだ調整したお店はありません）'} rows={Math.min(12, Math.max(3, Object.keys(moved).length + 1))} data-testid="pos-out" />
        <button type="button" className="btn btn-primary btn-block" onClick={copy} disabled={!text}><Icon name="check" /> {copied ? 'コピーしました' : 'コピー'}</button>
      </div>
    </div>
  );
}
