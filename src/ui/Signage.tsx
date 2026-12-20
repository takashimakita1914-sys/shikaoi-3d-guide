import { AREAS } from '../map/style.ts';
import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { useApp } from './ctx.tsx';
import { buildPlaylist } from '../domain/signage.ts';
import type { SignageItem } from '../domain/types.ts';
import { STATIC_TRIAL } from '../app/data.ts';
import { Photo, pickPhoto } from './common.tsx';

/** 待機画面（S01）：3Dマップのゆっくりした周回カメラ＋ふるさと納税・観光PRのスライド（無音） */
export function Signage({ onStart }: { onStart(target: string | null): void }) {
  const app = useApp();
  const list = useMemo(() => {
    // おすすめ返礼品（公開・受付中のもの）を「ふるさと納税」枠のスライドとして加える
    const gifts: SignageItem[] = app.bundle.gifts
      .filter((g) => g.featured && g.publication_status === 'published' && g.accepting === true && g.supervision !== 'pending')
      .map((g) => ({
        id: `gift-${g.id}`, kind: 'furusato', title: g.name,
        body: `${g.provider_name}${g.amount_yen != null ? `・寄附額 ${g.amount_yen.toLocaleString()}円` : ''}`,
        target: `#/furusato?gift=${g.id}`, qr_url: g.links[0]?.url ?? null, seconds: 12, weight: 0.6, priority: 0,
        visual: 'image', image_url: g.media.find((m) => m.rights === 'approved' || m.rights === 'licensed_open')?.url ?? null, publication_status: 'published',
        gift_amount: g.amount_yen, credit: g.media[0]?.credit,
      } as SignageItem & { gift_amount: number | null; credit?: string }));
    // 非表示にしたスポットへ案内するスライドは出さない
    const shown = app.bundle.signage.filter((sg) => { const m = sg.target?.match(/^#\/place\/([\w-]+)/); return !m || app.placeById.has(m[1]); });
    return buildPlaylist([...shown, ...gifts], app.bundle.kiosk.signage_mix, app.now, { online: app.online, alerts: app.bundle.alerts });
  }, [app.bundle, app.online, app.placeById]);
  const [i, setI] = useState(0);
  const item: SignageItem | undefined = list[i % Math.max(1, list.length)];
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    const t = setTimeout(() => setI((x) => x + 1), item.seconds * 1000);
    if (item.qr_url) QRCode.toDataURL(item.qr_url, { margin: 1, width: 220, color: { dark: '#173D32', light: '#ffffff' } }).then(setQr).catch(() => setQr(null));
    else setQr(null);
    return () => clearTimeout(t);
  }, [i, item?.id]);
  // 地図はスライドごとに移動させず、町全体を1か所からゆっくり回す（読み込みを1回で済ませ、表示を安定させる）
  useEffect(() => {
    if (app.mapOk) app.map.current?.startOrbit(AREAS.all.center);
    return () => app.map.current?.stopOrbit();
  }, [app.mapOk]);
  const placeId = item?.target?.match(/^#\/place\/([\w-]+)/)?.[1];
  const placePhoto = placeId ? app.placeById.get(placeId) : undefined;
  const picked = placePhoto ? pickPhoto(placePhoto) : null;
  const image = STATIC_TRIAL ? null : item?.image_url ? { url: item.image_url } : picked ? { url: picked.url, w: picked.w, h: picked.h } : null;
  const tr = item?.i18n?.[app.locale as 'ko'];
  const isGift = !!item?.id.startsWith('gift-');
  const amount = (item as { gift_amount?: number | null } | undefined)?.gift_amount;
  const title = item ? (app.locale === 'ja' || isGift ? item.title : tr?.title ?? item.title) : '';
  const body = !item ? '' : isGift && app.locale !== 'ja'
    ? `${item.body.split('・')[0]}${amount != null ? ` ｜ ${app.T.donation} ${amount.toLocaleString()} ${app.T.yen}` : ''}`
    : app.locale === 'ja' ? item.body : tr?.body ?? item.body;

  return (
    <div className="signage" role="button" tabIndex={0} aria-label={app.T.touchToStart} data-testid="signage"
      onClick={() => onStart(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onStart(null); }}>
      <div className="signage-brand">
        <span className="brand-mark">SHIKAOI 3D GUIDE</span>
        <span className="signage-copy">{app.T.tagline}</span>
      </div>
      {item && (
        <div key={item.id + i} className={`slide slide-${item.kind}${image ? ' has-photo' : ''}`}>
          {image && <div className="slide-photo"><Photo src={image} ratio="auto" large alt="" /><span className="photo-credit">{isGift ? (item as { credit?: string }).credit ?? '' : '写真：鹿追町観光協会'}</span></div>}
          <div className="slide-text">
          <span className="slide-kind">{app.T[({ furusato: 'kindFurusato', tourism: 'kindTourism', gourmet: 'kindGourmet', event: 'kindEvent', alert: 'kindAlert' } as const)[item.kind]]}{item.id.startsWith('gift-') ? `｜${app.T.recommendedGifts}` : ''}</span>
          <h2 className="slide-title">{title}</h2>
          <p className="slide-body">{body}</p>
          <div className="slide-foot">
            {item.target && <button type="button" className="btn btn-primary btn-xl" onClick={(e) => { e.stopPropagation(); onStart(item.target); }}>{app.T.seeMore}</button>}
            {qr && <figure className="slide-qr"><img src={qr} alt={app.T.qrTitle} width={110} height={110} /><figcaption>{app.T.openOnPhone}</figcaption></figure>}
          </div>
          </div>
        </div>
      )}
      <div className="signage-cta"><span className="pulse" />{app.T.touchToStart}<span className="cta-en">Touch to start</span></div>
      <div className="signage-dots" aria-hidden="true">{list.slice(0, 14).map((x, k) => <span key={k} className={k === i % list.length ? 'on' : ''} />)}</div>
      {!app.online && <div className="signage-offline">{app.T.signageOffline}</div>}
    </div>
  );
}
