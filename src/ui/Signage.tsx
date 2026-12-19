import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { useApp } from './ctx.tsx';
import { buildPlaylist } from '../domain/signage.ts';
import type { SignageItem } from '../domain/types.ts';

/** 待機画面（S01）：3Dマップのゆっくりした周回カメラ＋ふるさと納税・観光PRのスライド（無音） */
export function Signage({ onStart }: { onStart(target: string | null): void }) {
  const app = useApp();
  const list = useMemo(() => buildPlaylist(app.bundle.signage, app.bundle.kiosk.signage_mix, app.now, { online: app.online, alerts: app.bundle.alerts }), [app.bundle, app.online]);
  const [i, setI] = useState(0);
  const item: SignageItem | undefined = list[i % Math.max(1, list.length)];
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    if (item.focus && app.mapOk) app.map.current?.startOrbit(item.focus);
    const t = setTimeout(() => setI((x) => x + 1), item.seconds * 1000);
    if (item.qr_url) QRCode.toDataURL(item.qr_url, { margin: 1, width: 220, color: { dark: '#173D32', light: '#ffffff' } }).then(setQr).catch(() => setQr(null));
    else setQr(null);
    return () => clearTimeout(t);
  }, [i, item?.id]);
  useEffect(() => () => app.map.current?.stopOrbit(), []);

  return (
    <div className="signage" role="button" tabIndex={0} aria-label={app.T.touchToStart} data-testid="signage"
      onClick={() => onStart(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onStart(null); }}>
      <div className="signage-brand">
        <span className="brand-mark">SHIKAOI 3D GUIDE</span>
        <span className="signage-copy">{app.T.tagline}</span>
      </div>
      {item && (
        <div key={item.id + i} className={`slide slide-${item.kind}`}>
          <span className="slide-kind">{({ furusato: 'ふるさと納税', tourism: '観光', gourmet: 'グルメ', event: 'イベント', alert: '重要なお知らせ' } as Record<string, string>)[item.kind]}</span>
          <h2 className="slide-title">{item.title}</h2>
          <p className="slide-body">{item.body}</p>
          <div className="slide-foot">
            {item.target && <button type="button" className="btn btn-primary btn-xl" onClick={(e) => { e.stopPropagation(); onStart(item.target); }}>詳しく見る</button>}
            {qr && <figure className="slide-qr"><img src={qr} alt="QRコード" width={110} height={110} /><figcaption>スマホで開く</figcaption></figure>}
          </div>
        </div>
      )}
      <div className="signage-cta"><span className="pulse" />{app.T.touchToStart}<span className="cta-en">Touch to start</span></div>
      <div className="signage-dots" aria-hidden="true">{list.slice(0, 14).map((x, k) => <span key={k} className={k === i % list.length ? 'on' : ''} />)}</div>
      {!app.online && <div className="signage-offline">オフライン：キャッシュ済みの情報のみ表示しています</div>}
    </div>
  );
}
