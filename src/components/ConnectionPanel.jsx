import { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RefreshCw, WifiOff, X } from 'lucide-react';
import { connectionState, subscribeConnection, wake } from '../services/connection';
import './connection.css';

export default function ConnectionPanel() {
  const {phase,attempt,started} = useSyncExternalStore(subscribeConnection,connectionState);
  const [visible,setVisible] = useState(false);
  const [dismissed,setDismissed] = useState(null);
  const ready = phase === 'ready';
  const failed = phase === 'failed';
  const offline = phase === 'offline';

  useEffect(()=>{
    if (phase === 'idle') return;
    const delay = ready ? 1450 : failed || offline ? 0 : Math.max(0,started + 1800 - Date.now());
    const timer = setTimeout(()=>setVisible(!ready),delay);
    return ()=>clearTimeout(timer);
  },[phase,started,ready,failed,offline]);

  if (!visible || dismissed === started || phase === 'idle') return null;
  const heading = ready ? 'You’re connected' : failed ? 'Connection unavailable'
    : offline ? 'You’re offline' : 'Connecting to Next7Gen';
  const detail = ready ? 'The server is ready.' : failed ? 'Check your internet, then reconnect.'
    : offline ? 'We’ll reconnect when you’re back online.'
    : 'The first visit can take a minute. You can keep browsing.';
  return (
    <aside className="connection-panel" aria-label="Server connection">
      <div className="connection-icon" aria-hidden="true">
        {ready ? <Check/> : offline || failed ? <WifiOff/> : <span>N</span>}
      </div>
      <div>
        <div role="status" aria-live="polite">
          <strong>{heading}</strong>
          <p>{detail}</p>
        </div>
        {!ready && !failed && !offline && <div className="connection-meter" aria-hidden="true">
          <div><i/></div><span>{attempt>1 ? 'Checking again · '+attempt : 'Starting up'}</span>
        </div>}
        {failed && <button className="connection-retry" onClick={()=>wake(true)}><RefreshCw size={15}/>Reconnect</button>}
      </div>
      <button className="connection-close" aria-label="Dismiss connection status" onClick={()=>setDismissed(started)}><X size={18}/></button>
    </aside>
  );
}
