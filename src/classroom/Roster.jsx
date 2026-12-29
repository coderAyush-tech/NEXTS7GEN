import { Search } from 'lucide-react';
import { LeaveRow, Publish } from './Activities';

export function Initials({ name }) {
  const parts = (name || '?').trim().split(/\s+/);
  return <span className="initials">{(parts[0].slice(0,1)+(parts.length>1 ? parts.at(-1)[0] : '')).toUpperCase()}</span>;
}

export function Roster({ students, batches, selected, filter, setFilter, search, setSearch, choose }) {
  return <section className="dash-card roster">
    <h2>My students</h2>
    <label className="lookup"><Search size={18}/><input aria-label="Search students" placeholder="Search students" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <select aria-label="Filter batch" value={filter} onChange={e=>setFilter(e.target.value)}>
      <option value="">All batches</option>
      {batches.map(b=><option key={b}>{b}</option>)}
    </select>
    <div className="people">
      {!students.length && <p>No matching students.</p>}
      {students.map(s=><button key={s.id} aria-pressed={s.id===selected?.id} onClick={()=>choose(s.id)}>
        <Initials name={s.name}/><span>{s.name}<small>{s.batch} · {s.id}</small></span>
        {s.id===selected?.id && '✓'}
      </button>)}
    </div>
  </section>;
}

export function Recipient({ selected, batch, items, save, busy }) {
  if (!selected) return <section className="dash-card"><h2>Student details</h2><p>Choose a student to send a file.</p></section>;
  return <section className="dash-card">
    <div className="recipient"><Initials name={selected.name}/><div><h2>{selected.name}</h2>
      <small>{selected.batch} · {selected.id}</small></div></div>
    {items.filter(r=>r.kind==='leave' && r.student===selected.id && r.status==='Pending').map(row=>
      <LeaveRow key={row._id} {...{row,save,busy}} teacher/>)}
    <Publish student={selected} {...{batch,save,busy}}/>
  </section>;
}
