import { StrictMode, Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './ui/App.tsx';
import { loadBundle, refreshBundle, type LoadedBundle } from './app/data.ts';

class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error(err); }
  render() {
    if (this.state.err) {
      return (
        <div className="fatal" role="alert">
          <h1>SHIKAOI 3D GUIDE</h1>
          <p>表示中に問題が発生しました。画面をタッチすると再読み込みします。</p>
          <p className="hint">An error occurred. Touch to reload.</p>
          <button type="button" className="btn btn-primary btn-xl" onClick={() => location.reload()}>再読み込み</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const REFRESH_MS = 60_000;
/** 公開データを1分ごとに確認し、管理画面の更新（臨時休業・イベント中止など）を再起動なしで反映する */
function Root({ initial }: { initial: LoadedBundle }) {
  const [state, setState] = useState(initial);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const r = await refreshBundle();
      if (stop || !r) return;
      // 初回確認は起動時に取得したものと同一内容なら差し替えない
      if ((r as { firstCheck?: boolean }).firstCheck && initial.from === 'api' && JSON.stringify(r.bundle) === JSON.stringify(initial.bundle)) return;
      setState(r);
    };
    const t = setInterval(tick, REFRESH_MS);
    const t0 = setTimeout(tick, 5000);
    addEventListener('online', tick);
    return () => { stop = true; clearInterval(t); clearTimeout(t0); removeEventListener('online', tick); };
  }, []);
  return <App bundle={state.bundle} from={state.from} syncedAt={state.syncedAt} />;
}

const root = createRoot(document.getElementById('root')!);
loadBundle()
  .then(({ bundle, from, syncedAt }) => {
    root.render(<StrictMode><ErrorBoundary><Root initial={{ bundle, from, syncedAt }} /></ErrorBoundary></StrictMode>);
  })
  .catch(() => {
    root.render(<div className="fatal" role="alert"><h1>SHIKAOI 3D GUIDE</h1><p>観光データを読み込めませんでした。通信状態を確認してください。</p><button type="button" className="btn btn-primary btn-xl" onClick={() => location.reload()}>再試行</button></div>);
    setTimeout(() => location.reload(), 30000);
  });

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_STATIC !== '1') {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* SW 非対応環境は無視 */ });
}
