import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { payments } from '../services/api';
import './fees.css';

const money = n => (n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'});
const keyPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function receipt(data,row) {
  const text = ['Next7Gen • Verified fee receipt',row.receipt,'',data.student,data.course,
    data.plan+' · Payment '+(row.step+1),money(row.amount),'UTR '+row.utr,'Paid to '+row.receiver,
    'Verified '+new Date(row.reviewed).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST'].join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  link.download = 'Next7Gen-'+row.receipt+'.txt';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function FeePanel({id}) {
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(true);
  const [version,refresh] = useState(0);

  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    (async()=>{
      try {
        const result = await payments(id,'fees','GET',undefined,signal);
        if (!signal.aborted) setData(result);
      } catch (e) {
        if (!signal.aborted) setError(e.status===403?'Invalid fee link. Check your admission email.':e.message);
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    })();
    return ()=>controller.abort();
  },[id,version]);

  function reload() {
    setBusy(true);
    setError('');
    setData(null);
    refresh(v=>v+1);
  }

  async function submit(e) {
    e.preventDefault();
    const utr = new FormData(e.currentTarget).get('utr');
    setBusy(true);
    setError('');
    try {
      await payments(id,'fees','POST',{utr,step:data.step,vpa:data.vpa});
      reload();
    } catch (err) {
      setBusy(false);
      setError(err.status===409?'UTR already submitted or payment status changed. Refresh before trying again. Do not pay again.':err.message);
    }
  }

  return <section className="fee-box" aria-busy={busy}>
    <div className="fee-line"><h2>Course fees</h2><button disabled={busy} onClick={reload}>Refresh status</button></div>
    {busy && <p role="status">Please wait…</p>}
    {error && <p role="alert">{error}</p>}
    {data && <>
      <p>{data.student} · {data.course}</p>
      <p>{data.plan}{data.discount>0 && ' · Saved '+money(data.discount)}</p>
      {data.rows.map(row=><div className="fee-row" key={row.step}>
        <div className="fee-line"><b>Payment {row.step+1} · {money(row.amount)}</b><strong>{row.status}</strong></div>
        {row.utr && <p>UTR {row.utr}</p>}
        {row.status==='Pending' && <p role="status">Pending bank verification. Do not pay again.</p>}
        {row.reason && <p>Review note · {row.reason}. Check your UTR before resubmitting.</p>}
        {row.receipt && <button onClick={()=>receipt(data,row)}>Download receipt</button>}
      </div>)}
      {data.step>=0 && (data.qr ? <div className="fee-grid">
        <div className="text-center">
          <img width="240" height="240" className="mx-auto max-w-full rounded-xl" alt="UPI payment QR" src={'data:image/png;base64,'+data.qr}/>
          <b>{data.receiver}</b><p>{data.vpa}</p>
          <a className="fee-pay" href={data.uri}>Open UPI app · {money(data.rows[data.step].amount)}</a>
        </div>
        <form onSubmit={submit}>
          <h3>Pay {money(data.rows[data.step].amount)}</h3>
          <p>Check the recipient and amount in your UPI app. Already paid? Just submit your bank reference below.</p>
          <label>12-digit UTR / UPI reference
            <input required name="utr" inputMode="numeric" autoComplete="off" pattern="[0-9]{12}" maxLength={12} placeholder="From payment history" />
          </label>
          <button disabled={busy}>Submit UTR</button>
          <small>Never enter a PIN or OTP here.</small>
        </form>
      </div> : <p>UPI collection paused.</p>)}
    </>}
    <small>Keep this link private. For payment help call <a href="tel:9631649865">9631649865</a>.</small>
  </section>;
}

export function StudentFees() {
  const [key,setKey] = useState('');
  return <><form className="fee-box" onSubmit={e=>{
    e.preventDefault();
    const input = e.currentTarget.elements.link;
    const id = input.value.trim().split('/').pop();
    if (keyPattern.test(id)) setKey(id);
    else { input.setCustomValidity('Paste your private fee link from the admission email.'); input.reportValidity(); }
  }}>
    <label>Private fee link from your admission email
      <input name="link" required autoComplete="off" onInput={e=>e.target.setCustomValidity('')} placeholder="Paste your fee link"/>
    </label>
    <button>View fees</button>
    <small>Missing your fee link? Call <a href="tel:9631649865">9631649865</a> before paying.</small>
  </form>{key && <FeePanel key={key} id={key}/>}</>;
}

export default function FeePage() {
  const {paymentKey} = useParams();
  return <div className="site-container py-10">{keyPattern.test(paymentKey)
    ? <FeePanel key={paymentKey} id={paymentKey}/> : 'Invalid payment link.'}</div>;
}
