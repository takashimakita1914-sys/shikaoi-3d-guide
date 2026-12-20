import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, PanelHeader } from '../common.tsx';
import type { Place, PlaceKind } from '../../domain/types.ts';

/** 発注者が位置確認画面で確認し、データに反映済みの施設 */
const CONFIRMED = [
  // 2026-12-19 位置を指定
  'torisei-shikaoi', 'shokujidokoro-spot', 'osakaya', 'hayakawa', 'bikkuri-sushi', 'soba-kato', 'michinoeki-urimaku', 'mori-no-kitchen-kawai', 'roadhouse-nest', 'michinoeki-shikaoi',
  // 2026-12-20 位置を指定
  'cafe-mahalo', 'cafe-oshaberi-shashinkan', 'shikaoi-roku', 'country-home-fukei', 'snack-urara', 'bouzuyama', 'country-papa', 'hananeko-bakery', 'izakaya-shinmachi', 'kuma-sakaba', 'kamokudo', 'yamabe-en', 'tokachi-shikaoi-soba', 'yakiniku-maruyoshi', 'daisougen-no-chiisana-ie', 'a-coop-shikaoi', 'bell-veggy', 'yukiakari-kurobuta', 'shikaoi-sausage-factory', 'shikaoi-cheese', 'shikaoi-gama', 'nishikami-keiei-kumiai', 'fujita-farm', 'great-fishing-shikaribetsu', 'kotan-venue', 'boreal-forest', 'my-stable', 'riding-park', 'kanda-nissho-museum', 'ougigahara-observatory', 'shikaribetsu-nature-center', 'pika-shikaoi', 'tomaru-cafe', 'kanno-onsen', 'shikaribetsukyo-campsite', 'shikaribetsu-north-campsite', 'hokuren-gs-shikaoi', 'tourist-info-desk',
  // 2026-12-20（2回目）位置を指定
  'calcal-machinaka', 'hot-air',
  // 2026-12-20 この位置でOK
  'cafe-mubanchi', 'hareruya', 'cafe-enju', 'shinki-itten', 'nizen', 'asano-seika', 'shikaribetsu-river-park-golf', 'mushing-works', 'wild-west-riders-club', 'lake-shikaribetsu', 'shinonome-ko', 'fukuhara-art-museum', 'shirakaba-to-kaze', 'shikaribetsu-onsen', 'hotel-fusui', 'hirayama-ryokan', 'shikaoi-town-office',
];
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
 * スポットの管理（#/pos、管理用）：表示・非表示の切り替えと、全施設のピンの確認。ずれていればドラッグして正しい建物に置く。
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
    const all = [...app.allPlaceById.values()].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    const out = GROUPS.map((g) => {
      const items = all.filter((p) => !used.has(p.id) && p.kinds.some((k) => g.kinds.includes(k)));
      for (const p of items) used.add(p.id);
      return { title: g.title, items };
    });
    out.push({ title: '便利情報・その他', items: all.filter((p) => !used.has(p.id)) });
    return out.filter((g) => g.items.length);
  }, [app.allPlaceById]);

  // 反映済み（データと同じ位置）になったものは一時保存から外す
  useEffect(() => {
    const same = Object.entries(moved).filter(([id, v]) => { const p = app.allPlaceById.get(id); return p && Math.abs(p.lat - v.lat) < 2e-6 && Math.abs(p.lng - v.lng) < 2e-6; });
    if (same.length) setMoved((m) => { const n = { ...m }; for (const [id] of same) delete n[id]; return n; });
  }, []);
  useEffect(() => { setOk((o) => (o.some((id) => CONFIRMED.includes(id)) ? o.filter((id) => !CONFIRMED.includes(id)) : o)); }, []);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(moved)); }, [moved]);
  useEffect(() => { localStorage.setItem(KEY_OK, JSON.stringify(ok)); }, [ok]);
  // 以前に動かした位置を地図に反映
  useEffect(() => { const t = setTimeout(() => { for (const [id, v] of Object.entries(moved)) app.map.current?.movePin(id, v.lng, v.lat); }, 800); return () => clearTimeout(t); }, []);
  useEffect(() => () => { app.map.current?.setDraggable(null); }, []);

  const status = (id: string) => (moved[id] ? 'moved' : ok.includes(id) ? 'ok' : CONFIRMED.includes(id) ? 'done' : 'todo');
  // 進み具合は表示中のスポットだけで数える（非表示のものは位置の確認を求めない）
  const shownIds = [...app.allPlaceById.keys()].filter((id) => !app.isHidden(id));
  const total = shownIds.length;
  const checked = shownIds.filter((id) => status(id) !== 'todo').length;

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
    const p = app.allPlaceById.get(id); if (!p) return;
    app.map.current?.movePin(id, p.lng, p.lat);
    setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
    setOk((o) => o.filter((x) => x !== id));
  };
  const markOk = (id: string) => {
    reset(id);
    setOk((o) => [...o.filter((x) => x !== id), id]);
    // 次の未確認へ進む
    const flat = groups.flatMap((g) => g.items);
    const next = flat.slice(flat.findIndex((p) => p.id === id) + 1).find((p) => status(p.id) === 'todo' && p.id !== id && !app.isHidden(p.id));
    if (next) pickPlace(next); else { setCur(null); app.map.current?.setDraggable(null); }
  };

  const name = (id: string) => app.allPlaceById.get(id)?.name ?? '';
  // 表示の切り替え（この端末ではすぐに反映。データへの反映は「送る内容」で）
  const vis = Object.entries(app.visOverride).filter(([id]) => app.allPlaceById.has(id));
  const hiddenCount = [...app.allPlaceById.keys()].filter((id) => app.isHidden(id)).length;
  const text = [
    ...Object.entries(moved).map(([id, v]) => `${id} ${v.lat},${v.lng}  # ${name(id)}`),
    ...ok.filter((id) => !moved[id]).map((id) => `${id} OK  # ${name(id)}`),
    ...vis.map(([id, shown]) => `${id} ${shown ? '表示' : '非表示'}  # ${name(id)}`),
  ].join('\n');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { (document.getElementById('pos-out') as HTMLTextAreaElement | null)?.select(); }
  };

  const LABEL = { moved: '位置を変更', ok: 'この位置でOK', done: '反映済み', todo: '未確認' } as const;
  const row = (p: Place) => {
    const st = status(p.id);
    const on = cur === p.id;
    const hidden = app.isHidden(p.id);
    const changed = app.visOverride[p.id] !== undefined;
    return (
      <li key={p.id} className={`pos-row is-${st}${on ? ' is-on' : ''}${hidden ? ' is-hidden' : ''}`}>
        <button type="button" role="switch" aria-checked={!hidden} className={`pos-vis${changed ? ' is-changed' : ''}`} data-testid="pos-vis" data-id={p.id}
          onClick={() => app.setShown(p.id, hidden)} aria-label={`${p.name}を${hidden ? '表示する' : '非表示にする'}`}>
          <span className="pos-vis-knob" aria-hidden="true" /><span className="pos-vis-label">{hidden ? '非表示' : '表示'}</span>
        </button>
        <button type="button" className="pos-pick" onClick={() => pickPlace(p)} data-id={p.id}>
          <span className="pos-name">{p.name}</span>
          <span className="pos-state">{st !== 'todo' && <Icon name="check" />}{on && st === 'todo' ? 'ずれていれば動かす' : LABEL[st]}</span>
        </button>
        {on && st !== 'moved' && st !== 'ok' && <button type="button" className="pos-okbtn" onClick={() => markOk(p.id)} data-testid="pos-ok">この位置でOK</button>}
        {(st === 'moved' || st === 'ok') && <button type="button" className="pos-reset" onClick={() => reset(p.id)} aria-label={`${p.name}を元に戻す`}>元に戻す</button>}
      </li>
    );
  };

  return (
    <div className="panel-scroll pos-editor" data-testid="pos-editor">
      <PanelHeader title="スポットの管理（位置・表示）" kicker="管理用" onBack={() => app.go('/')} />
      <ol className="pos-steps">
        <li>一覧から施設を選ぶと、地図が真上からその施設に寄ります。</li>
        <li>ピンが正しければ「この位置でOK」。ずれていれば、ピンを指で押さえたまま正しい建物（入口）の上まで動かして離します。</li>
        <li>案内画面に出したくないスポットは、左のスイッチで「非表示」にします。</li>
        <li>終わったら（途中でも）「コピー」を押し、開発担当に送ってください。</li>
      </ol>
      <div className="pos-progress" data-testid="pos-progress">
        <span>確認 <strong>{checked}</strong> / {total} 件（表示中のスポット）</span>
        <span className="pos-bar"><span style={{ width: `${Math.round((checked / Math.max(1, total)) * 100)}%` }} /></span>
      </div>
      <p className="hint">位置はこの端末に一時保存するだけで、データは書き換わりません。表示・非表示はこの端末ではすぐに反映されます（ほかの端末には、送っていただいた内容をデータに反映してから）。途中で閉じても続きから再開できます。</p>
      <p className="pos-vis-sum" data-testid="pos-vis-sum">表示 <strong>{app.allPlaceById.size - hiddenCount}</strong> 件 ／ 非表示 <strong>{hiddenCount}</strong> 件</p>
      {groups.map((g) => (
        <section key={g.title} className="pos-group">
          <h3 className="section-title">{g.title}<span className="count">{g.items.filter((p) => !app.isHidden(p.id) && status(p.id) !== 'todo').length} / {g.items.filter((p) => !app.isHidden(p.id)).length}</span></h3>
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
