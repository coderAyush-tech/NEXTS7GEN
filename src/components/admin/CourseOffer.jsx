import { useRef, useState } from 'react';
import { Tag } from 'lucide-react';
import { setCourseOffer } from '../../services/api';
import { inr, localDate } from '../CoursePrice';

const field = 'mt-1 block w-full min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--input)] px-3 py-2.5 text-base text-[var(--text-strong)]';
function inputDate(ms) {
  if (!ms) return '';
  const date = new Date(ms);
  return new Date(ms - date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

export default function CourseOffer({ course, token, refresh }) {
  const {offer,offerStatus} = course;
  const [type,setType] = useState(offer?.type || 'PERCENT');
  const [amount,setAmount] = useState(offer ? String(offer.units/100) : '');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const lock = useRef(false);
  const fee = course.regular?.monthlyPlan?.feePaise;
  const units = Math.round(Number(amount)*100);
  // Split the product to keep even large paise amounts within exact integer range.
  const discount = type==='PERCENT'
    ? Math.floor(fee/10000)*units + Math.round((fee%10000)*units/10000)
    : units;
  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && discount>0 && discount<=fee && (type!=='PERCENT'||units<=10000);
  const expired = offerStatus==='Expired';

  async function save(body) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await setCourseOffer(course.id, body, token, course.pricingRevision);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const startsAt = data.get('start') ? Date.parse(data.get('start')) : 0;
    const endsAt = Date.parse(data.get('end'));
    if (!valid) return setError('Choose a discount greater than zero and no more than the original fee.');
    if (!Number.isFinite(endsAt) || endsAt<=Math.max(startsAt,Date.now()+(course.clockOffset||0))) {
      return setError('End time must be in the future and after the start.');
    }
    save({type,units,startsAt,endsAt});
  }

  return <details className="mt-4 border-t border-[var(--border-strong)] pt-3 text-sm text-[var(--text-strong)]">
    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 font-bold text-cyan-800 dark:text-cyan-300">
      <Tag size={18}/>{offer ? 'Manage offer' : 'Create offer'}
      {offer && <span className="rounded-md bg-[var(--surface)] px-2 py-1 text-xs">{offerStatus}</span>}
    </summary>
    {offer && <p className="mb-3">{offer.type==='PERCENT' ? offer.units/100+'%' : inr(offer.units)} off · {localDate(offer.startsAt)} – {localDate(offer.endsAt)}</p>}
    {fee>0 ? <form onSubmit={submit} className="grid min-w-0 grid-cols-1 gap-3">
      <label>Discount type
        <select className={field} value={type} disabled={busy} onChange={e=>{setType(e.target.value);setAmount('');}}>
          <option value="PERCENT">Percentage (%)</option>
          <option value="AMOUNT">Fixed amount (₹)</option>
        </select>
      </label>
      <label>Discount ({type==='PERCENT'?'%':'₹'})
        <input className={field} type="number" required min="0.01" step="0.01" max={type==='PERCENT'?100:fee/100} disabled={busy}
          value={amount} onChange={e=>setAmount(e.target.value)}/>
      </label>
      {valid && <p className="rounded-lg bg-[var(--surface)] p-3" aria-live="polite">
        <del>{inr(fee)}</del> → <strong>{inr(fee-discount)}</strong><br/>
        One-time payment with extra 5% off · {inr(fee-discount-Math.round((fee-discount)/20))}
      </p>}
      <label>Starts (optional)
        <input className={field} name="start" type="datetime-local" disabled={busy} defaultValue={offerStatus==='Scheduled'?inputDate(offer.startsAt):''}/>
      </label>
      <label>Ends
        <input className={field} name="end" type="datetime-local" required disabled={busy} defaultValue={expired?'':inputDate(offer?.endsAt)}/>
      </label>
      <p className="text-xs text-[var(--text-muted)]">Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Leave start blank to begin immediately. Saving replaces any previous offer for this course.</p>
      <button className="min-h-11 rounded-lg bg-cyan-400 px-3 font-bold text-slate-950" disabled={busy}>{busy?'Saving…':'Save offer'}</button>
    </form> : <p>A numeric course price is required for offers.</p>}
    {offer && <button type="button" disabled={busy} className="mt-2 min-h-11 text-red-700 dark:text-red-300" onClick={()=>{
      if (window.confirm('Remove the offer for '+course.name+' and restore the original price?')) save(null);
    }}>Remove offer</button>}
    {error && <p role="alert" className="mt-2 text-red-700 dark:text-red-300">{error}</p>}
  </details>;
}
