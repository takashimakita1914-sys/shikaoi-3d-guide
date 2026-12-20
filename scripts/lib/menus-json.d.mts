export const MENUS_PATH: string;
export function serializeMenus(d: unknown): string;
export function readMenus(): { places: Record<string, unknown> } & Record<string, unknown>;
export function writeMenus(d: unknown): void;
