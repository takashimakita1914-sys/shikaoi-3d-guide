import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../app/i18n.ts';
import { track } from '../../app/data.ts';
import { MobileMenu } from './MobileMenu.tsx';

const IDLE_MS = 120_000;

/**
 * お店に置くタブレット用（?kiosk=1&shop=<施設ID>）：そのお店の多言語メニューだけを表示する。
 * 2分間操作がなければ、最初の言語・先頭に戻す（前の人の操作を残さない）。
 */
export function ShopKiosk({ id, locale, setLocale, home }: { id: string; locale: Locale; setLocale(l: Locale): void; home: Locale }) {
  const [round, setRound] = useState(0);
  const timer = useRef<number>(0);
  useEffect(() => { track('shop_kiosk_view', { place_id: id }); }, [id]);
  useEffect(() => {
    const arm = () => {
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { setLocale(home); setRound((r) => r + 1); }, IDLE_MS);
    };
    const evs = ['pointerdown', 'keydown', 'scroll', 'wheel'] as const;
    for (const e of evs) window.addEventListener(e, arm, { passive: true, capture: true });
    arm();
    return () => { clearTimeout(timer.current); for (const e of evs) window.removeEventListener(e, arm, { capture: true }); };
  }, [home, setLocale]);
  return <div className="shop-kiosk" data-testid="shop-kiosk"><MobileMenu key={round} id={id} locale={locale} setLocale={setLocale} /></div>;
}
