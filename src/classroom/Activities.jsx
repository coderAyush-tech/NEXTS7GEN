import { useState } from 'react';
import { BookOpen, CalendarDays, ChartColumn, Download, FileText, Megaphone, UploadCloud } from 'lucide-react';

function formData(form) {
  const data = Object.fromEntries(new FormData(form));
  const upload = form.elements.namedItem('pdf');
  if (upload?.files.length) data.pdf = upload.files[0];
  return data;
}

export function FilePicker() {
  return <label className="drop"><UploadCloud/>Choose PDF · up to 3 MB
    <input type="file" accept="application/pdf,.pdf" required name="pdf"/>
  </label>;
}

export function Publish({ student, batch, save, busy }) {
  const [kind,setKind] = useState('material');
  const [bulk,setBulk] = useState(!student);
  const whole = kind==='announcement' || (kind!=='result' && bulk);
  const file = !['announcement','recording'].includes(kind);
  const target = whole ? batch : student?.name;
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = formData(form);
    if (await save({...data,kind,batch,student:whole ? '' : student.id})) {
      form.reset();
      setBulk(!student);
      setKind('material');
    }
  }
  return <form onSubmit={submit}>
    <h3>Send {file && 'PDF '}to {target}</h3>
    <select aria-label="Document type" value={kind} onChange={e=>setKind(e.target.value)}>
      <option value="material">Study material</option>
      <option value="assignment">Assignment</option>
      {student && <option value="result">Result</option>}
      <option value="announcement">Announcement</option>
      <option value="recording">Class recording</option>
    </select>
    {student && !['result','announcement'].includes(kind) &&
      <label className="bulk"><input type="checkbox" checked={bulk} onChange={e=>setBulk(e.target.checked)}/>Entire batch · {batch}</label>}
    <input name="title" aria-label="Title or message" placeholder={kind==='announcement'?'Announcement':'Title'} required maxLength="500"/>
    {kind==='assignment' && <label>Due date<input type="date" name="date" required/></label>}
    {kind==='recording' && <input aria-label="Recording link" type="url" name="link" pattern="https://.*" placeholder="Recording link" required/>}
    {file && <FilePicker/>}
    <button disabled={busy} className="solid">{file?'Upload & send':'Publish'}</button>
  </form>;
}

export function LeaveRow({ row, teacher, save, busy, name }) {
  return <div className="leave-row">
    <strong>{name || 'Leave request'} · {row.status}</strong>
    <p>{row.date} to {row.end}</p><p>{row.title}</p>
    {teacher && row.status==='Pending' && <div className="actions">
      <button className="solid" disabled={busy} onClick={()=>save({title:'Approved'},row._id)}>Approve</button>
      <button disabled={busy} onClick={()=>save({title:'Declined'},row._id)}>Decline</button>
    </div>}
  </div>;
}

function EntryForm({ save, kind, student, batch, parent, id, busy }) {
  const labels = {leave:'Apply for leave',attendance:'Save attendance',submission:'Submit PDF',grade:'Save feedback'};
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = formData(form);
    if (await save({kind,batch,student,parent,title:'Submission',...data},id)) form.reset();
  }
  return <form onSubmit={submit}>
    {kind==='leave' && <>
      <label>From<input type="date" name="date" required/></label>
      <label>Through<input type="date" name="end" required/></label>
      <label>Reason<textarea name="title" required maxLength="500"/></label>
    </>}
    {kind==='attendance' && <>
      <label>Class date<input type="date" name="date" required/></label>
      <select name="title" aria-label="Attendance status"><option>Present</option><option>Absent</option><option>Leave</option></select>
      <small>Saving again replaces this day's mark.</small>
    </>}
    {kind==='submission' && <FilePicker/>}
    {kind==='grade' && <input name="title" aria-label="Marks and feedback" placeholder="Marks and feedback" required maxLength="200"/>}
    <button className="solid" disabled={busy}>{labels[kind]}</button>
  </form>;
}

export function Activities({ page, items, teacher, selected, students, batch, save, busy, download }) {
  const name = id => students.find(s=>s.id===id)?.name || id;
  const dashboard = page==='Dashboard';
  const visible = items.filter(item=>!teacher || !selected || !item.student || item.student===selected.id);
  const rows = kind => visible.filter(item=>item.kind===kind);
  const marks = rows('attendance');
  const present = marks.filter(m=>m.title==='Present').length;
  const percent = marks.length ? Math.round(100*present/marks.length) : 0;
  const pdf = item => <button disabled={busy} onClick={()=>download(item._id)}><Download size={17}/>Download</button>;
  const tasks = rows('assignment');
  const leaves = items.filter(item=>item.kind==='leave');
  const assignments = <section className="dash-card">
    <h2><FileText/>Assignments</h2>
    {!tasks.length && <p>No assignments yet.</p>}
    {tasks.map(task=>{
      const submissions = rows('submission').filter(s=>s.parent===task._id);
      return <article key={task._id}>
        <div className="dash-line">
          <div><strong>{task.title}</strong><small>{task.batch} · Due {task.date}</small></div>
          <span className={submissions.length?'done':'pending'}>{teacher ? submissions.length+' submitted' : submissions.length?'Submitted':'Pending'}</span>
          {pdf(task)}
        </div>
        {submissions.map(s=><div key={s._id} className="feedback">
          <div className="dash-line"><b>{teacher ? name(s.student) : 'My submission'}</b>{pdf(s)}</div>
          {s.grade && <p>Feedback · {s.grade}</p>}
          {teacher && <EntryForm kind="grade" id={s._id} save={save} busy={busy}/>}
        </div>)}
        {!teacher && !submissions.length && <details><summary>Submit assignment</summary>
          <EntryForm kind="submission" parent={task._id} batch={task.batch} save={save} busy={busy}/>
        </details>}
      </article>;
    })}
  </section>;
  const attendance = <section className="dash-card">
    <h2><ChartColumn/>Attendance</h2>
    {teacher && selected && <><strong>{selected.name} · {selected.batch}</strong>
      <EntryForm key={selected.id} kind="attendance" student={selected.id} batch={selected.batch} save={save} busy={busy}/></>}
    {teacher && !selected ? <p>Select a student to record attendance.</p> :
      <div className="stats"><div style={{'--progress':percent+'%'}}><b>{marks.length?percent+'%':'—'}</b></div>
        {present} of {marks.length} days</div>}
    {!dashboard && (!teacher || selected) && marks.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(m=>
      <div className="dash-line" key={m._id}>{m.date}<b>{m.title}</b></div>)}
  </section>;
  const news = rows('announcement');
  const announcements = <section className="dash-card"><h2><Megaphone/>Announcements</h2>
    {!news.length && <p>No announcements yet.</p>}
    {news.map(n=><p key={n._id} className="bulletin">{n.title}<small>{n.batch} · {new Date(n.created).toLocaleDateString()}</small></p>)}
  </section>;
  if (dashboard) return <>{attendance}{assignments}{announcements}</>;
  if (page==='Assignments') return assignments;
  if (page==='Attendance') return attendance;
  if (page==='Announcements') return announcements;
  if (page.startsWith('Leave')) return <section className="dash-card">
    <h2><CalendarDays/>{page}</h2>
    {!teacher && batch && <EntryForm kind="leave" save={save} busy={busy} batch={batch}/>}
    {!leaves.length && <p>No leave requests.</p>}
    {leaves.map(row=><LeaveRow key={row._id} {...{row,teacher,save,busy}} name={teacher ? name(row.student)+' · '+row.batch : ''}/>)}
  </section>;
  const docs = visible.filter(row=>page==='Results'?row.kind==='result':['material','recording'].includes(row.kind));
  return <section className="dash-card">
    <h2><BookOpen/>{page}</h2>
    {!docs.length && <p>Nothing published yet.</p>}
    {docs.map(row=><div className="dash-line" key={row._id}>
      <span>{row.title}<small>{teacher && row.student ? name(row.student) : row.batch}</small></span>
      {row.link ? <a href={row.link} target="_blank" rel="noreferrer">Watch recording</a> : pdf(row)}
    </div>)}
  </section>;
}
