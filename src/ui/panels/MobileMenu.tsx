import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Icon, Marks, Photo, StatusBadge, menuText, pickPhoto } from '../common.tsx';
import { evaluateHours } from '../../domain/hours.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../../domain/search.ts';
import { isPlaceId } from '../../domain/share.ts';
import { LOCALES, pick, type Locale } from '../../app/i18n.ts';
import { track } from '../../app/data.ts';
import type { MenuItem } from '../../domain/types.ts';

/** お店の人に見せる日本語の定型文（表示言語にかかわらず日本語で出す） */
const STAFF_JA = 'この料理をお願いします。';

function price(m: MenuItem, locale: Locale, ask: string, from: string): string {
  if (m.price_yen == null) return ask;
  const yen = `¥${m.price_yen.toLocaleString()}`;
  return m.price_from ? (locale === 'en' ? `from ${yen}` : `${yen}${from}`) : yen;
}

/**
 * スマートフォン用の多言語メニュー（店舗のQRから開く）。
 * 地図を読み込まず軽く表示する。訳は確認前の下書きであることを明示し、日本語の品名を必ず併記する。
 */
export function MobileMenu({ id, locale, setLocale }: { id: string; locale: Locale; setLocale(l: Locale): void }) {
  const app = useApp();
  const T = app.T;
  const p = isPlaceId(id) ? app.placeById.get(id) : undefined;
  const [staff, setStaff] = useState<MenuItem | null>(null);
  const cats = app.bundle.food_categories?.length ? app.bundle.food_categories : DEFAULT_FOOD_CATEGORIES;
  useEffect(() => { if (p) track('menu_view', { place_id: p.id, locale }); }, [p?.id, locale]);
  useEffect(() => { document.title = p ? `${app.name(p)} ${T.menu} | SHIKAOI` : 'SHIKAOI 3D GUIDE'; }, [p?.id, locale]);

  useEffect(() => { document.querySelector('.mm-langs .is-on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [locale]);

  const groups = useMemo(() => {
    const out: { key: string; items: MenuItem[] }[] = [];
    for (const m of p?.menu ?? []) {
      const key = m.section ?? '';
      const g = out.find((x) => x.key === key);
      if (g) g.items.push(m); else out.push({ key, items: [m] });
    }
    return out;
  }, [p]);

  const langBar = (
    <div className="mm-langs" role="radiogroup" aria-label="Language・言語">
      {LOCALES.map((l) => (
        <button type="button" key={l.id} role="radio" aria-checked={locale === l.id} lang={l.html} className={locale === l.id ? 'is-on' : ''} data-lang={l.id}
          onClick={() => { setLocale(l.id); history.replaceState(null, '', `#/m/${id}?lang=${l.id}`); }}>{l.label}</button>
      ))}
    </div>
  );

  if (!p) {
    return (
      <div className="mm" data-testid="mobile-menu">
        <header className="mm-top"><span className="mm-brand">SHIKAOI 3D GUIDE</span></header>
        {langBar}
        <div className="mm-body"><h1 className="mm-title">{T.destNotFound}</h1><a className="btn btn-primary btn-block" href="#/">{T.toGuideTop}</a></div>
      </div>
    );
  }

  const h = evaluateHours(p.hours, app.now);
  const today = h.todayRanges.map((r) => `${r.open}–${r.close}`).join(' / ');
  const hero = pickPhoto(p, 1.6);
  const draft = locale !== 'ja' && p.menu.some((m) => m.tr_status === 'draft' && menuText(m, locale).tr);
  const checked = [...new Set(p.menu.map((m) => m.price_checked_at).filter(Boolean))].sort().pop();
  const src = p.menu.find((m) => m.source_url)?.source_url;
  const localName = app.name(p);

  return (
    <div className="mm" data-testid="mobile-menu">
      <header className="mm-top">
        <span className="mm-brand">SHIKAOI 3D GUIDE</span>
        <span className="mm-top-title">{T.menu}</span>
      </header>
      {langBar}
      {hero && (
        <div className="mm-hero">
          <Photo src={hero} ratio={1.6} alt="" />
        </div>
      )}
      <div className="mm-body">
        <h1 className="mm-title" data-testid="mm-title">{localName}</h1>
        {localName !== p.name && <p className="mm-title-ja" lang="ja">{p.name}</p>}
        <div className="mm-status">
          <StatusBadge h={h} compact />
          {today && <span>{T.todayShort} {today}</span>}
        </div>
        {p.notice && <div className="notice notice-warning">{p.notice}</div>}
        {p.menu.some((m) => m.draft) && <p className="mm-draft" data-testid="mm-menu-draft"><Icon name="info" /> {T.menuDraft}</p>}
        {draft && <p className="mm-draft" data-testid="mm-draft"><Icon name="info" /> {T.menuTrDraft}</p>}
        {p.menu.some((m) => m.marks?.length) && <p className="mm-draft mm-marks-note" data-testid="mm-marks-note"><Icon name="info" /> {T.marksNote}</p>}

        {groups.length > 1 && (
          <nav className="mm-sections" aria-label={T.menu}>
            {groups.map((g, i) => <a key={g.key || '_'} href={`#/m/${id}?lang=${locale}`} onClick={(e) => { e.preventDefault(); document.getElementById(`mm-sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{g.key ? menuText(g.items[0], locale).section : T.menu}</a>)}
          </nav>
        )}

        {p.menu.length === 0 && <p className="mm-empty">{T.noMenu}</p>}

        {groups.map((g, i) => (
          <section key={g.key || '_'} id={`mm-sec-${i}`} className="mm-section">
            {g.key && <h2 className="mm-section-title">{menuText(g.items[0], locale).section}</h2>}
            <ul className="mm-items">
              {g.items.map((m) => {
                const t = menuText(m, locale);
                const tags = m.food.map((f) => cats.find((c) => c.id === f)).filter(Boolean).slice(0, 2);
                return (
                  <li key={m.id}>
                    <button type="button" className={`mm-item${m.photo ? ' has-photo' : ''}`} onClick={() => { setStaff(m); track('menu_show_staff', { place_id: p.id, detail: m.id }); }} data-item={m.id}>
                      {m.photo && <Photo src={{ url: m.photo, w: m.photo_w, h: m.photo_h }} ratio={1.5} alt="" className="mm-item-photo" />}
                      <span className="mm-item-body">
                        <span className="mm-item-name">{t.name}</span>
                        {t.tr && <span className="mm-item-ja" lang="ja">{m.name}</span>}
                        {(t.description || t.note) && <span className="mm-item-note">{[t.description, t.note].filter(Boolean).join(' ')}</span>}
                        <Marks m={m} locale={locale} />
                        <span className="mm-item-foot">
                          <span className="mm-tags">{tags.map((c) => <span key={c!.id} className="mm-tag">{c!.icon} {pick(locale, c!.label, c!.label_en, c!.label_i18n)}</span>)}</span>
                          <span className={`mm-price${m.price_yen == null ? ' is-unknown' : ''}`}>{price(m, locale, T.priceAsk, T.priceFrom)}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <div className="mm-foot">
          <p>{T.menuNote}</p>
          {checked && <p>{T.menuOfficial}（{T.verified} {checked}）</p>}
          {src && <p>{T.source}：<a href={src} target="_blank" rel="noopener">{src.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></p>}
          {p.media.length > 0 && <p>{p.media[0].credit}</p>}
        </div>
        <div className="mm-actions">
          <a className="btn btn-primary btn-block" href={`#/go?to=${p.id}&lang=${locale}`}><Icon name="route" /> {T.goHere}</a>
          <a className="btn btn-ghost btn-block" href={`#/?lang=${locale}`}><Icon name="see" /> {T.exploreShikaoi}</a>
        </div>
      </div>

      {staff && (
        <div className="mm-staff" role="dialog" aria-modal="true" aria-label={T.showStaff} data-testid="mm-staff" onClick={() => setStaff(null)}>
          <div className="mm-staff-card" onClick={(e) => e.stopPropagation()}>
            <p className="mm-staff-note">{T.showStaffNote}</p>
            {staff.photo && <Photo src={{ url: staff.photo_large ?? staff.photo, w: staff.photo_w, h: staff.photo_h }} ratio={1.5} alt="" />}
            <p className="mm-staff-name" lang="ja">{staff.name}</p>
            <p className="mm-staff-phrase" lang="ja">{STAFF_JA}</p>
            {locale !== 'ja' && <p className="mm-staff-local">{menuText(staff, locale).name}</p>}
            <p className={`mm-staff-price${staff.price_yen == null ? ' is-unknown' : ''}`}>{price(staff, locale, T.priceAsk, T.priceFrom)}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => setStaff(null)}><Icon name="close" /> {T.close}</button>
          </div>
        </div>
      )}
    </div>
  );
}
