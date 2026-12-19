import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isBanner, photoFit } from '../../src/ui/photo.ts';
import type { PublicBundle } from '../../src/domain/types.ts';

const pub = JSON.parse(readFileSync('public/data/bundle.json', 'utf8')) as PublicBundle;

describe('写真の表示ルール（上下を切らない）', () => {
  it('枠より縦長の写真は切り取らずに収める', () => {
    expect(photoFit(1.0, 1.5)).toBe('contain');
    expect(photoFit(0.75, 1.5)).toBe('contain');
    expect(photoFit(1.33, 1.5)).toBe('contain');
  });
  it('枠とほぼ同じ比率の写真だけ枠いっぱいに表示する', () => {
    expect(photoFit(1.5, 1.5)).toBe('cover');
    expect(photoFit(1.6, 1.5)).toBe('cover');
  });
  it('極端に横長の写真や比率不明の写真も切り取らない', () => {
    expect(photoFit(3.2, 1.5)).toBe('contain');
    expect(photoFit(null, 1.5)).toBe('contain');
  });
  it('横長バナーを判定する', () => {
    expect(isBanner({ w: 1600, h: 500 })).toBe(true);
    expect(isBanner({ w: 750, h: 500 })).toBe(false);
  });
  it('料理写真にはバナー画像を使わない', () => {
    const menuPhotos = pub.places.flatMap((p) => p.menu.filter((m) => m.photo));
    expect(menuPhotos.length).toBeGreaterThan(0);
    for (const m of menuPhotos) {
      expect(m.photo_w && m.photo_h, m.id).toBeTruthy();
      expect(isBanner({ w: m.photo_w, h: m.photo_h }), m.id).toBe(false);
    }
  });
});
