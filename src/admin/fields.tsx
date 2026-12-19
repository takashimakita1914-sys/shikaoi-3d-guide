import type { ReactNode } from 'react';
import { isoToLocal, localToIso, STATUS_LABEL } from './api.ts';

export const DAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function Row({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={'f-row' + (wide ? ' wide' : '')}>
      <span className="f-label">{label}</span>
      <span className="f-ctl">{children}</span>
      {hint && <span className="f-hint">{hint}</span>}
    </label>
  );
}

export function Text({ v, on, ph, max, type = 'text', req }: { v: string | null | undefined; on(v: string | null): void; ph?: string; max?: number; type?: string; req?: boolean }) {
  return <input type={type} value={v ?? ''} placeholder={ph} maxLength={max} required={req} onChange={(e) => on(e.target.value === '' ? (req ? '' : null) : e.target.value)} />;
}
export function Area({ v, on, rows = 3, max }: { v: string | null | undefined; on(v: string): void; rows?: number; max?: number }) {
  return <textarea rows={rows} value={v ?? ''} maxLength={max} onChange={(e) => on(e.target.value)} />;
}
export function Num({ v, on, min, max, step, ph }: { v: number | null | undefined; on(v: number | null): void; min?: number; max?: number; step?: number; ph?: string }) {
  return <input type="number" inputMode="decimal" value={v ?? ''} min={min} max={max} step={step ?? 'any'} placeholder={ph} onChange={(e) => on(e.target.value === '' ? null : Number(e.target.value))} />;
}
export function Sel<T extends string>({ v, on, opts, allowNull }: { v: T | null | undefined; on(v: T | null): void; opts: [T, string][]; allowNull?: string }) {
  return (
    <select value={v ?? ''} onChange={(e) => on((e.target.value || null) as T | null)}>
      {allowNull !== undefined && <option value="">{allowNull}</option>}
      {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}
/** true/false/未確認 の3値。未確認を「いいえ」と混同しない */
export function Tri({ v, on }: { v: boolean | null | undefined; on(v: boolean | null): void }) {
  const cur = v === true ? 'y' : v === false ? 'n' : 'u';
  return (
    <span className="tri" role="radiogroup">
      {([['y', 'あり'], ['n', 'なし'], ['u', '未確認']] as const).map(([k, l]) => (
        <button type="button" key={k} className={cur === k ? 'on' : ''} aria-pressed={cur === k} onClick={() => on(k === 'y' ? true : k === 'n' ? false : null)}>{l}</button>
      ))}
    </span>
  );
}
export function Check({ v, on, label }: { v: boolean | undefined | null; on(v: boolean): void; label: string }) {
  return <label className="check"><input type="checkbox" checked={!!v} onChange={(e) => on(e.target.checked)} /> {label}</label>;
}
export function DateTime({ v, on }: { v: string | null | undefined; on(v: string | null): void }) {
  return <input type="datetime-local" value={isoToLocal(v)} onChange={(e) => on(localToIso(e.target.value))} />;
}
export function DateIn({ v, on }: { v: string | null | undefined; on(v: string | null): void }) {
  return <input type="date" value={v ?? ''} onChange={(e) => on(e.target.value || null)} />;
}
export function Days({ v, on }: { v: number[] | null | undefined; on(v: number[]): void }) {
  const set = new Set(v ?? []);
  return (
    <span className="days">
      {DAYS.map((d, i) => (
        <button type="button" key={i} className={set.has(i) ? 'on' : ''} aria-pressed={set.has(i)} onClick={() => { const s = new Set(set); s.has(i) ? s.delete(i) : s.add(i); on([...s].sort()); }}>{d}</button>
      ))}
    </span>
  );
}
export function Multi({ v, on, opts }: { v: string[] | null | undefined; on(v: string[]): void; opts: [string, string][] }) {
  const set = new Set(v ?? []);
  return (
    <span className="multi">
      {opts.map(([k, l]) => (
        <button type="button" key={k} className={set.has(k) ? 'on' : ''} aria-pressed={set.has(k)} onClick={() => { const s = new Set(set); s.has(k) ? s.delete(k) : s.add(k); on(opts.map(([x]) => x).filter((x) => s.has(x))); }}>{l}</button>
      ))}
    </span>
  );
}
/** 1行1項目のリスト */
export function Lines({ v, on, rows = 3 }: { v: string[] | null | undefined; on(v: string[]): void; rows?: number }) {
  return <textarea rows={rows} value={(v ?? []).join('\n')} onChange={(e) => on(e.target.value.split('\n'))} onBlur={(e) => on(e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))} />;
}
export function StatusSel({ v, on, canPublish }: { v: string; on(v: string): void; canPublish: boolean }) {
  return (
    <span className="status-sel">
      {(['draft', 'review', 'published', 'archived'] as const).map((k) => (
        <button type="button" key={k} className={`st-${k} ${v === k ? 'on' : ''}`} aria-pressed={v === k} onClick={() => on(k)}>
          {STATUS_LABEL[k]}{k === 'published' && !canPublish ? '（承認依頼）' : ''}
        </button>
      ))}
    </span>
  );
}
export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="ed-sec">
      <header><h3>{title}</h3>{right}</header>
      {children}
    </section>
  );
}
