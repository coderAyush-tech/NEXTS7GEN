import { useEffect, useState } from 'react';
import { payments } from '../../services/api';
import '../../pages/fees.css';

function Queue({token}) {
  const [filter,setFilter] = useState('Pending');
  const [page,setPage] = useState(0);
  const [version,refresh] = useState(0);
  const [rows,setRows] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');

  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    payments(token,'review?status='+filter+'&page='+page,'GET',undefined,signal)
      .then(list=>{ if (!signal.aborted) setRows(list); })
      .catch(e=>{ if (!signal.aborted) { setRows([]); setError(e.message); } });
    return ()=>controller.abort();
  },[filter,page,token,version]);

  function reload(next=filter,index=page) {
    setRows(null);
    setError('');
    setFilter(next);
    setPage(index);
    refresh(v=>v+1);
  }

  async function decide(e,row) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const approve = fields.get('action')==='approve';
    const reason = fields.get('reason').trim();
    const utr = fields.get('utr').trim();
    if (approve && utr!==row.utr) return setError('Bank reference must match the submitted UTR.');
    if (!approve && !reason) return setError('Enter a rejection reason for the student.');
    if (!window.confirm(approve?'Confirm matching bank credit for '+row.student+' and issue receipt?':'Reject this UTR and allow resubmission?')) return;
    setBusy(true);
    setError('');
    try {
      await payments(token,'review/'+row._id,'PUT',{approve,reason,utr:row.utr});
      reload(filter,rows.length===1?Math.max(0,page-1):page);
    } catch (err) {
      setError(err.status===409?'This entry changed. Refresh the queue.':err.message);
    } finally { setBusy(false); }
  }

  return <>
    <div className="fee-line">
      <select aria-label="Payment status" disabled={busy} value={filter} onChange={e=>reload(e.target.value,0)}>
        {['Pending','Verified','Rejected'].map(s=><option key={s}>{s}</option>)}
      </select>
      <button disabled={busy} onClick={()=>reload()}>Refresh payments</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!rows ? <p>Loading payments…</p> : !rows.length && !error && <p>No payments on this page.</p>}
    {rows?.map(row=><article key={row._id} className="fee-row">
      <div className="fee-line"><b>{row.student} · {row.course}</b><strong>{(row.amount/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})}</strong></div>
      <p>{row.email} · {row.plan} · Payment {row.step+1}</p>
      <p>UTR <b>{row.utr}</b> · {row.receiver} · {new Date(row.submitted).toLocaleString('en-IN')}</p>
      {row.reason && <p>{row.reason}</p>}
      {row.status==='Verified' && <p>Receipt {row._id}</p>}
      {row.status==='Pending' && <form onSubmit={e=>decide(e,row)}>
        <p>Match the amount, recipient and UTR against an actual bank credit before approval.</p>
        <select name="action" required defaultValue="" aria-label="Review action">
          <option value="" disabled>Choose action</option><option value="approve">Verify bank credit</option><option value="reject">Reject submission</option>
        </select>
        <input aria-label="Bank UTR" placeholder="To verify, enter UTR from bank" name="utr" inputMode="numeric" maxLength={12} autoComplete="off"/>
        <input aria-label="Rejection reason" placeholder="To reject, explain why" name="reason" maxLength={200}/>
        <button disabled={busy}>Save decision</button>
      </form>}
    </article>)}
    <div className="fee-line">
      <button disabled={busy || !page} onClick={()=>reload(filter,page-1)}>Previous</button>
      Page {page+1}
      <button disabled={busy || rows?.length!==20} onClick={()=>reload(filter,page+1)}>Next</button>
    </div>
  </>;
}

export default function PaymentAdmin({token}) {
  const [open,setOpen] = useState(false);
  return <details className="fee-box" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>UPI payments · Review UTRs</summary>
    {open && <Queue token={token}/>}
  </details>;
}
