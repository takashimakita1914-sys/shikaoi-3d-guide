// data/curation/menus.json を元の書式（品目は1行1件）のまま読み書きする
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MENUS_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/curation/menus.json');

const inline = (v) => Array.isArray(v) ? `[${v.map(inline).join(', ')}]`
  : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }`
  : JSON.stringify(v);

export function serializeMenus(d) {
  const ind = (n) => '  '.repeat(n);
  const place = (e) => {
    const lines = Object.entries(e).map(([k, v]) => k === 'items'
      ? `${ind(3)}"items": [\n${v.map((it) => ind(4) + inline(it)).join(',\n')}\n${ind(3)}]`
      : `${ind(3)}${JSON.stringify(k)}: ${inline(v)}`);
    return `{\n${lines.join(',\n')}\n${ind(2)}}`;
  };
  const top = Object.entries(d).map(([k, v]) => k === 'places'
    ? `${ind(1)}"places": {\n${Object.entries(v).map(([id, e]) => `${ind(2)}${JSON.stringify(id)}: ${place(e)}`).join(',\n')}\n${ind(1)}}`
    : `${ind(1)}${JSON.stringify(k)}: ${inline(v)}`);
  return `{\n${top.join(',\n')}\n}\n`;
}

export const readMenus = () => JSON.parse(fs.readFileSync(MENUS_PATH, 'utf8'));
export const writeMenus = (d) => fs.writeFileSync(MENUS_PATH, serializeMenus(d));
