export const MARK_JA: Record<string, string>;
export const HEADER: string[];
export const EXTRA_ROWS: number;
export interface ConfirmRow { line: number; itemId: string | null; keep: boolean; price: number | null; tax: 'included' | 'excluded' | null | undefined; rename: string; section?: string; marks?: string[]; memo: string }
export function readConfirmRows(rows: string[][]): { shops: Map<string, { rows: ConfirmRow[] }>; errors: string[] };
