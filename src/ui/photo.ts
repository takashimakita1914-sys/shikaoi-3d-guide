// 写真の表示ルール（React に依存しない純粋関数。単体試験の対象）

/**
 * 写真の表示方法。枠の比率に対して写真が縦長（上下が切れる）か、極端に横長のときは
 * 切り取らずに全体を収め、余白はぼかした同じ写真で埋める。
 */
export function photoFit(r: number | null | undefined, ratio: number): 'cover' | 'contain' {
  if (!r) return 'contain';
  return r >= ratio * 0.95 && r <= ratio * 1.3 ? 'cover' : 'contain';
}

/** 横長バナー（比 2.2 以上）：元画像の上下が切り取られていることが多い */
export const isBanner = (m: { w?: number | null; h?: number | null }) => !!(m.w && m.h && m.w / m.h >= 2.2);

