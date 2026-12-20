import { useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Chip, PanelHeader } from '../common.tsx';
import { ISSUE_LABEL, placeIssues, type IssueKey } from '../../domain/freshness.ts';

/**
 * 情報の点検（#/fresh、管理用・リンクなし）：確認日が古い施設や未確認の項目を一覧にする。
 * 定期的な確認の電話・訪問の段取りに使う。データは変更しない。
 */
export function FreshnessPanel() {
  const app = useApp();
  const days = app.bundle.kiosk.freshness_days || 180;
  const [only, setOnly] = useState<IssueKey | null>(null);
  const [eatOnly, setEatOnly] = useState(false);
  const rows = useMemo(() => [...app.placeById.values()].filter((p) => !p.kinds.every((k) => k === 'service' || k === 'info')).map((p) => placeIssues(p, app.now, days))
    .sort((a, b) => b.issues.length - a.issues.length || (b.ageDays ?? 1e9) - (a.ageDays ?? 1e9)), [app.placeById, days]);
  const count = (k: IssueKey) => rows.filter((r) => r.issues.some((i) => i.key === k)).length;
  const shown = rows.filter((r) => (!only || r.issues.some((i) => i.key === only)) && (!eatOnly || r.place.kinds.includes('eat')));
  const csv = () => [['施設ID', '施設名', '電話', '確認日', '要確認の項目'].join(','),
    ...shown.map((r) => [r.place.id, r.place.name, r.place.phone ?? '', r.place.verified_at?.slice(0, 10) ?? '', r.issues.map((i) => ISSUE_LABEL[i.key] + (i.detail ? `(${i.detail})` : '')).join(' / ')].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
  const [copied, setCopied] = useState(false);
  return (
    <div className="panel-scroll fresh" data-testid="fresh">
      <PanelHeader title="情報の点検" kicker="管理用" onBack={() => app.go('/')} />
      <p className="hint">確認日が{days}日より前、または未確認の項目がある施設です（表示中の{rows.length}施設）。この画面はデータを変更しません。</p>
      <div className="chips">
        <Chip on={!only} onClick={() => setOnly(null)} count={rows.filter((r) => r.issues.length).length}>すべて</Chip>
        {(Object.keys(ISSUE_LABEL) as IssueKey[]).map((k) => count(k) > 0 && <Chip key={k} on={only === k} onClick={() => setOnly(only === k ? null : k)} count={count(k)}>{ISSUE_LABEL[k]}</Chip>)}
      </div>
      <label className="toggle"><input type="checkbox" checked={eatOnly} onChange={(e) => setEatOnly(e.target.checked)} /> 飲食店だけ</label>
      <ul className="fresh-list">
        {shown.map((r) => (
          <li key={r.place.id} className={r.issues.length ? '' : 'is-ok'} data-place={r.place.id}>
            <button type="button" className="fresh-name" onClick={() => app.go(`/place/${r.place.id}`)}>{r.place.name}</button>
            <span className="fresh-meta">確認日 {r.place.verified_at?.slice(0, 10) ?? '—'}{r.place.phone ? `・☎ ${r.place.phone}` : ''}</span>
            <span className="fresh-issues">{r.issues.length ? r.issues.map((i) => <span key={i.key} className={`fi fi-${i.key}`}>{ISSUE_LABEL[i.key]}{i.detail && i.key !== 'no_hours' ? `（${i.detail}）` : ''}</span>) : <span className="fi fi-ok">問題なし</span>}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary btn-block" onClick={async () => { try { await navigator.clipboard.writeText(csv()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* noop */ } }}>{copied ? 'コピーしました' : '一覧をコピー（表計算用）'}</button>
    </div>
  );
}
