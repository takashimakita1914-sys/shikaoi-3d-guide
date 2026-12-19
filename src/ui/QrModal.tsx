import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Icon } from './common.tsx';
import { useApp } from './ctx.tsx';

export function QrModal({ url, title, note, onClose }: { url: string; title: string; note?: string; onClose(): void }) {
  const { T } = useApp();
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 2, width: 560, color: { dark: '#173D32', light: '#ffffff' } }).then(setSrc).catch(() => setErr(true));
    closeRef.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [url]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`${title} — ${T.qrTitle}`} onClick={(e) => e.stopPropagation()} data-testid="qr-modal">
        <button ref={closeRef} type="button" className="btn-icon modal-close" onClick={onClose} aria-label={T.close}><Icon name="close" /></button>
        <p className="modal-kicker">{T.scanQr}</p>
        <h2 className="modal-title">{title}</h2>
        {src && <img className="qr-img" src={src} alt={T.qrTitle} width={280} height={280} />}
        {err && <p className="notice notice-critical">{T.qrError}</p>}
        <p className="qr-url" data-testid="qr-url">{url}</p>
        {note && <p className="hint">{note}</p>}
        <p className="hint">{T.qrPrivacy}</p>
      </div>
    </div>
  );
}
