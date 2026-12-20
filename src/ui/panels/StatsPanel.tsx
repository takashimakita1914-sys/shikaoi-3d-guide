import { useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { PanelHeader } from '../common.tsx';
import { STATS_KEY, type DayStats } from '../../app/data.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../../domain/search.ts';

const RANGES = [{ d: 1, label: '今日' }, { d: 7, label: '7日' }, { d: 30, label: '30日' }, { d: 90, label: '90日' }] as const;
const LANG: Record<string, string> = { ja: '日本語', en: '英語', 'zh-Hant': '繁体字', 'zh-TW': '繁体字', 'zh-Hans': '簡体字', 'zh-CN': '簡体字', ko: '韓国語' };

/**
 * 利用状況（#/stats、管理用・リンクなし）：この端末で数えた回数だけを表示する。
 * 個人情報・検索した言葉・位置は記録していない。
 */
export function StatsPanel() {
  const app = useApp();
  const [days, setDays] = useState<number>(7);
  const [ver, setVer] = useState(0);
  const all = useMemo(() => { try { return JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') as Record<string, DayStats>; } catch { return {}; } }, [ver]);
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const since = new Date(Date.parse(today) - (days - 1) * 86400_000).toISOString().slice(0, 10);
  const dayKeys = Object.keys(all).filter((d) => d >= since && d <= today).sort();
  const sum = (pred: (k: string) => boolean) => { const m = new Map<string, number>(); for (const d of dayKeys) for (const [k, v] of Object.entries(all[d])) if (pred(k)) m.set(k, (m.get(k) ?? 0) + v); return m; };
  const t = sum((k) => k.startsWith('t:'));
  const n = (type: string) => t.get(`t:${type}`) ?? 0;
  const top = (prefix: string, label: (id: string) => string, max = 10) => [...sum((k) => k.startsWith(prefix))].map(([k, v]) => ({ id: k.slice(prefix.length), label: label(k.slice(prefix.length)), v })).sort((a, b) => b.v - a.v).slice(0, max);
  const place = (id: string) => app.allPlaceById.get(id)?.name ?? id;
  const places = top('p:place_view:', place);
  const menus = top('p:menu_view:', place);
  const cats = top('c:', (id) => DEFAULT_FOOD_CATEGORIES.find((c) => c.id === id)?.label ?? id);
  const langs = top('l:session_start:', (id) => LANG[id] ?? id, 8);
  const perDay = dayKeys.map((d) => ({ d, v: all[d]['t:session_start'] ?? 0 }));
  const maxDay = Math.max(1, ...perDay.map((x) => x.v));

  const csv = () => {
    const rows = [['日付', '項目', '回数']];
    for (const d of dayKeys) for (const [k, v] of Object.entries(all[d])) rows.push([d, k, String(v)]);
    return rows.map((r) => r.join(',')).join('\n');
  };
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(csv()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* 手動で選択 */ } };
  const clear = () => { if (confirm('この端末の集計をすべて消します。よろしいですか？')) { localStorage.removeItem(STATS_KEY); setVer((v) => v + 1); } };

  const List = ({ title, items, unit = '回' }: { title: string; items: { id: string; label: string; v: number }[]; unit?: string }) => (
    <section className="section">
      <h3 className="section-title">{title}</h3>
      {items.length === 0 ? <p className="hint">まだ記録がありません。</p> : (
        <ol className="stats-list">{items.map((x) => <li key={x.id}><span>{x.label}</span><b>{x.v.toLocaleString()}{unit}</b></li>)}</ol>
      )}
    </section>
  );

  return (
    <div className="panel-scroll stats" data-testid="stats">
      <PanelHeader title="利用状況" kicker="管理用" onBack={() => app.go('/')} />
      <p className="hint">この端末で数えた回数です（個人情報・検索した言葉・位置は記録していません）。90日分を保存します。</p>
      <div className="chips" role="radiogroup" aria-label="期間">
        {RANGES.map((r) => <button key={r.d} type="button" role="radio" aria-checked={days === r.d} className={`chip${days === r.d ? ' is-on' : ''}`} onClick={() => setDays(r.d)}>{r.label}</button>)}
      </div>
      <div className="stats-cards">
        <div><b data-testid="stats-sessions">{n('session_start').toLocaleString()}</b><span>利用（画面にタッチ）</span></div>
        <div><b>{n('place_view').toLocaleString()}</b><span>施設を見た</span></div>
        <div><b>{(n('qr_shown')).toLocaleString()}</b><span>QRを表示</span></div>
        <div><b>{n('route_generated').toLocaleString()}</b><span>道案内</span></div>
        <div><b>{(n('search') + n('category_search')).toLocaleString()}</b><span>料理・言葉で探した</span></div>
        <div><b>{n('shop_kiosk_view').toLocaleString()}</b><span>お店のタブレット</span></div>
      </div>
      {perDay.length > 1 && (
        <section className="section">
          <h3 className="section-title">日ごとの利用</h3>
          <ol className="stats-days">{perDay.map((x) => <li key={x.d}><span>{x.d.slice(5).replace('-', '/')}</span><span className="bar"><span style={{ width: `${(x.v / maxDay) * 100}%` }} /></span><b>{x.v}</b></li>)}</ol>
        </section>
      )}
      <List title="よく見られた施設" items={places} />
      <List title="よく選ばれた料理" items={cats} />
      <List title="利用開始時の言語" items={langs} />
      <List title="メニューの表示（この端末で）" items={menus} />
      <div className="stats-actions">
        <button type="button" className="btn btn-primary" onClick={copy}>{copied ? 'コピーしました' : '集計をコピー（表計算用）'}</button>
        <button type="button" className="btn btn-ghost" onClick={clear}>集計を消す</button>
      </div>
    </div>
  );
}
