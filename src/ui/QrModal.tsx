import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Icon } from './common.tsx';

export function QrModal({ url, title, note, onClose }: { url: string; title: string; note?: string; onClose(): void }) {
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
      <div className="modal" role="dialog" aria-modal="true" aria-label={`${title} のQRコード`} onClick={(e) => e.stopPropagation()} data-testid="qr-modal">
        <button ref={closeRef} type="button" className="btn-icon modal-close" onClick={onClose} aria-label="閉じる"><Icon name="close" /></button>
        <p className="modal-kicker">スマートフォンで読み取ってください</p>
        <h2 className="modal-title">{title}</h2>
        {src && <img className="qr-img" src={src} alt="QRコード" width={280} height={280} />}
        {err && <p className="notice notice-critical">QRコードを生成できませんでした。職員にお尋ねください。</p>}
        <p className="qr-url" data-testid="qr-url">{url}</p>
        {note && <p className="hint">{note}</p>}
        <p className="hint">QRコードには施設IDと移動手段のみが含まれ、個人情報は含まれません。</p>
      </div>
    </div>
  );
}
