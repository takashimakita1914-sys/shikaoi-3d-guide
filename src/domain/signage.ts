import type { Alert, SignageItem } from './types.ts';
import { jstParts } from './hours.ts';

export function isItemLive(it: SignageItem, now: Date, online: boolean): boolean {
  if (it.publication_status !== 'published') return false;
  if (it.start_at && Date.parse(it.start_at) > now.getTime()) return false;
  if (it.end_at && Date.parse(it.end_at) < now.getTime()) return false;
  if (it.weekdays?.length && !it.weekdays.includes(jstParts(now).weekday)) return false;
  if (!online && it.requires_fresh) return false;
  return true;
}

/**
 * 時間比率（mix, %）に従ってプレイリストを作る。
 * 1サイクルを cycleSec 秒とし、各 kind に比率分の秒数を割り当て、kind 内は weight と priority 順。
 * 有効な素材がない kind の時間は他の kind に比例配分される。緊急情報（alerts）は先頭に挿入。
 */
export function buildPlaylist(
  items: SignageItem[], mix: Record<string, number>, now: Date, opts: { online: boolean; alerts?: Alert[]; cycleSec?: number } = { online: true },
): SignageItem[] {
  const cycle = opts.cycleSec ?? 300;
  const live = items.filter((i) => isItemLive(i, now, opts.online));
  const byKind = new Map<string, SignageItem[]>();
  for (const it of live) { const a = byKind.get(it.kind) ?? []; a.push(it); byKind.set(it.kind, a); }
  const kinds = Object.keys(mix).filter((k) => k !== 'alert' && (byKind.get(k)?.length ?? 0) > 0);
  const total = kinds.reduce((s, k) => s + mix[k], 0) || 1;

  const queues: { kind: string; slots: SignageItem[] }[] = [];
  for (const k of kinds) {
    const budget = (cycle * mix[k]) / total;
    const list = [...byKind.get(k)!].sort((a, b) => b.priority - a.priority || b.weight - a.weight);
    const wsum = list.reduce((s, i) => s + Math.max(i.weight, 0.01), 0);
    const slots: SignageItem[] = [];
    // 各素材の表示回数 = budget × 重み比 ÷ 表示秒数（最低1回）
    for (const it of list) {
      const n = Math.max(1, Math.round((budget * (Math.max(it.weight, 0.01) / wsum)) / it.seconds));
      for (let i = 0; i < n; i++) slots.push(it);
    }
    queues.push({ kind: k, slots });
  }
  // kind を比率に応じて交互に並べる（滑らかな配分: 最大剰余方式）
  const out: SignageItem[] = [];
  const totalSlots = queues.reduce((s, q) => s + q.slots.length, 0);
  const taken = new Map<string, number>();
  for (let i = 0; i < totalSlots; i++) {
    let best: (typeof queues)[number] | null = null, bestScore = -Infinity;
    for (const q of queues) {
      const t = taken.get(q.kind) ?? 0;
      if (t >= q.slots.length) continue;
      const score = q.slots.length / totalSlots * (i + 1) - t;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) break;
    const t = taken.get(best.kind) ?? 0;
    out.push(best.slots[t]);
    taken.set(best.kind, t + 1);
  }
  // 同一素材の連続を避ける
  for (let i = 1; i < out.length; i++) {
    if (out[i].id === out[i - 1].id) {
      const j = out.findIndex((x, k) => k > i && x.id !== out[i].id);
      if (j > 0) [out[i], out[j]] = [out[j], out[i]];
    }
  }
  const alertSlides: SignageItem[] = (opts.alerts ?? [])
    .filter((a) => a.publication_status === 'published' && Date.parse(a.start_at) <= now.getTime() && (!a.end_at || Date.parse(a.end_at) >= now.getTime()) && a.level !== 'info')
    .map((a) => ({ id: 'alert-' + a.id, kind: 'alert', title: a.title, body: a.body, target: null, qr_url: a.source_url, seconds: 15, weight: 1, priority: 100, visual: 'map', publication_status: 'published' }));
  return [...alertSlides, ...out];
}

/** 実際の時間比率（検証用） */
export function shareByKind(list: SignageItem[]): Record<string, number> {
  const sum = list.reduce((s, i) => s + i.seconds, 0) || 1;
  const out: Record<string, number> = {};
  for (const i of list) out[i.kind] = (out[i.kind] ?? 0) + (i.seconds / sum) * 100;
  return out;
}
