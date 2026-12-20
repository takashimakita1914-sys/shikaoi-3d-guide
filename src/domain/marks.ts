import type { MenuMark } from './types.ts';
import type { Locale } from '../app/i18n.ts';

/** 主な食材・注意（目安）の表示名。[ja, en, zh-Hant, zh-Hans, ko] */
export const MARKS: Record<MenuMark, { icon: string; label: [string, string, string, string, string] }> = {
  pork: { icon: '🐖', label: ['豚肉', 'Pork', '豬肉', '猪肉', '돼지고기'] },
  beef: { icon: '🐄', label: ['牛肉', 'Beef', '牛肉', '牛肉', '소고기'] },
  chicken: { icon: '🐔', label: ['鶏肉', 'Chicken', '雞肉', '鸡肉', '닭고기'] },
  lamb: { icon: '🐑', label: ['羊肉', 'Lamb', '羊肉', '羊肉', '양고기'] },
  venison: { icon: '🦌', label: ['鹿肉', 'Venison', '鹿肉', '鹿肉', '사슴고기'] },
  seafood: { icon: '🐟', label: ['魚介', 'Seafood', '海鮮', '海鲜', '해산물'] },
  alcohol: { icon: '🍺', label: ['お酒', 'Alcohol', '含酒精', '含酒精', '주류'] },
  spicy: { icon: '🌶️', label: ['辛い', 'Spicy', '辣', '辣', '매운맛'] },
  soba: { icon: '🌾', label: ['そば粉', 'Buckwheat', '蕎麥', '荞麦', '메밀'] },
};
const IDX: Record<Locale, number> = { ja: 0, en: 1, 'zh-Hant': 2, 'zh-Hans': 3, ko: 4 } as Record<Locale, number>;
export const markLabel = (m: MenuMark, locale: Locale) => MARKS[m].label[IDX[locale] ?? 1];
