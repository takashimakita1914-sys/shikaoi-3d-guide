import type { PublicBundle } from './types.ts';

/**
 * 公開用データの抽出。下書き・レビュー中・アーカイブ・期限切れ・情報解禁前・監修前・受付停止のデータを除外する。
 * サーバーAPIと静的スナップショットの両方でこの関数を通す（公開データへの混入防止）。
 */
export function toPublicBundle(src: PublicBundle, now: Date): PublicBundle {
  const t = now.getTime();
  const live = (s?: string | null, e?: string | null) => (!s || Date.parse(s) <= t) && (!e || Date.parse(e) >= t);
  return {
    ...src,
    places: src.places.filter((p) => p.publication_status === 'published').map((p) => ({ ...p, media: p.media.filter((m) => m.rights === 'approved' || m.rights === 'licensed_open') })),
    events: src.events
      .filter((e) => e.publication_status === 'published')
      .map((e) => ({ ...e, editions: e.editions.filter((x) => x.publication_status === 'published') })),
    gifts: src.gifts.filter((g) => g.publication_status === 'published' && g.accepting === true && g.supervision !== 'pending' && (!g.release_at || Date.parse(g.release_at) <= t) && live(g.accept_from, g.accept_to)),
    signage: src.signage.filter((s) => s.publication_status === 'published' && (!s.end_at || Date.parse(s.end_at) >= t)),
    // モデルコースは確認前（review）も含める：案内画面では ?preview=1 のときだけ表示する（施設はすべて公開中のもの）
    courses: (src.courses ?? []).filter((c) => c.status === 'published' || c.status === 'review'),
    faq: src.faq ?? [],
    alerts: src.alerts.filter((a) => a.publication_status === 'published' && (!a.end_at || Date.parse(a.end_at) >= t)),
    restrictions: src.restrictions.filter((r) => r.publication_status === 'published' && (!r.end_at || Date.parse(r.end_at) >= t)),
  };
}
