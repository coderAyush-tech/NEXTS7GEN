import { useState } from 'react';
import { CalendarDays, Video, Pencil, X, Clock, UserRound } from 'lucide-react';

function localTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

function time(date) {
  return new Date(date).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
}

function day(date) {
  return new Date(date).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
}

export function NextClass({ event, teacher }) {
  return <section className="next-class">
    <svg viewBox="0 0 500 200" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({length:38},(_,i) => <path key={i} d={'M0 '+(208+i*2)+' C180 '+(190-i*7)+' 200 '+(360-i*3)+' 510 '+(i*6-40)} />)}
      {Array.from({length:34},(_,i) => <path key={i} d={'M'+(i*15)+' 220 Q'+(i*19)+' 100 '+(240+i*13)+' -10'} />)}
    </svg>
    <strong>● &nbsp; NEXT CLASS</strong>
    <h2>{event?.title || 'No upcoming class'}</h2>
    {event ? <>
      <p><Clock size={17}/> {day(event.date)} · {time(event.date)} – {time(event.end)}</p>
      <p><UserRound size={17}/>{teacher ? event.batch : event.teacher}</p>
      <a href={event.link} target="_blank" rel="noreferrer"><Video size={20}/>Join {teacher ? 'meeting' : 'class'}</a>
    </> : <p>{teacher ? 'Schedule a meeting for your batch below.' : 'Your next meeting will appear here.'}</p>}
  </section>;
}

export default function Schedule({ teacher, batches, events, userId, save, busy }) {
  const [edit,setEdit] = useState(null);
  const [all,setAll] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    for (const field of ['date','end']) body[field] = new Date(body[field]).toISOString();
    if (await save({...body,kind:'meeting'},edit?._id)) {
      setEdit(null);
      form.reset();
    }
  }
  return <section className="dash-card schedule">
    <h2><CalendarDays/>{teacher ? edit ? 'Edit class' : 'Schedule class' : 'Class schedule'}</h2>
    {teacher && batches.length > 0 && <form key={edit?._id || 'new'} onSubmit={submit}>
      <label>Class topic<input name="title" required maxLength="160" defaultValue={edit?.title} placeholder="Class topic"/></label>
      <select aria-label="Class batch" name="batch" defaultValue={edit?.batch || (batches.length===1?batches[0]:'')} required disabled={!!edit}>
        <option value="" disabled>Choose a batch</option>
        {batches.map(batch => <option key={batch}>{batch}</option>)}
      </select>
      <label>Starts · local time<input type="datetime-local" name="date" required defaultValue={localTime(edit?.date)}/></label>
      <label>Ends · local time<input type="datetime-local" name="end" required defaultValue={localTime(edit?.end)}/></label>
      <input aria-label="Meeting link" name="link" type="url" pattern="https://.*" required placeholder="Paste HTTPS meeting link" defaultValue={edit?.link}/>
      <button className="solid" disabled={busy}>{edit ? 'Save meeting' : '+ Schedule class'}</button>
      {edit && <button type="button" onClick={()=>setEdit(null)}>Cancel edit</button>}
    </form>}
    {teacher && <h3>Upcoming meetings</h3>}
    {!events.length && <p>No meetings scheduled.</p>}
    {events.slice(0,all ? undefined : 3).map(row => <div className="dash-line" key={row._id}>
      <b className="stamp">{day(row.date)}</b>
      <a href={row.link} target="_blank" rel="noreferrer">{row.title}<small>{row.batch} · {time(row.date)}</small></a>
      {teacher && row.author === userId && <>
        <button aria-label="Edit meeting" onClick={e=>{setEdit(row);e.currentTarget.closest('section').scrollIntoView?.();}}><Pencil size={17}/></button>
        <button aria-label="Cancel meeting" disabled={busy} onClick={async ()=>{
          if (window.confirm('Cancel ' + row.title + ' for ' + row.batch + '?') && await save(null,row._id)) setEdit(null);
        }}><X size={18}/></button>
      </>}
    </div>)}
    {events.length>3 && <button onClick={()=>setAll(!all)}>{all ? 'Show less' : 'View all →'}</button>}
  </section>;
}
