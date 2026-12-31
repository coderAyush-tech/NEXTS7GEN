import { useCallback, useEffect, useRef, useState } from 'react';
import { StudentFees } from '../pages/FeePage';
import { Wallet, Bell, BookOpen, CalendarDays, ChartColumn, ChevronDown, ClipboardList, FileText, Headset, House, IdCard, LogOut, Megaphone, Menu, Phone, RefreshCw, UsersRound, Video, X } from 'lucide-react';
import PasswordPanel from '../components/PasswordPanel';
import { classroom } from '../services/api';
import { idCard, readPdf, savePdf } from './files';
import Schedule, { NextClass } from './Schedule';
import { Initials, Recipient, Roster } from './Roster';
import { Activities } from './Activities';
import './dashboard.css';

export default function Dashboard({ type, token, profile, children, logout, changed }) {
  const teacher = type==='teacher';
  const userId = profile[type+'Id'];
  const [page,setPage] = useState('Dashboard');
  const [drawer,setDrawer] = useState(false);
  const [menu,setMenu] = useState(false);
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [feedback,setFeedback] = useState('');
  const [busy,setBusy] = useState(false);
  const [filter,setFilter] = useState('');
  const [search,setSearch] = useState('');
  const [choice,choose] = useState('');
  const [seen,setSeen] = useState(0);
  const [now,setNow] = useState(Date.now);
  const popup = useRef(null);
  const request = useRef(null);
  const lock = useRef(false);
  const signOut = useRef(logout);
  useEffect(()=>{signOut.current = logout;},[logout]);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await classroom(token,'GET',undefined,'',controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
        setNow(Date.now());
        setError('');
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      if ([401,403].includes(e.status)) signOut.current();
      else setError('Could not refresh your dashboard. Please retry.');
    } finally {
      if (request.current === controller) request.current = null;
    }
  },[token]);

  useEffect(()=>{
    refresh();
    const tick = ()=>{if (!document.hidden && !lock.current && !request.current) refresh();};
    const timer = setInterval(tick,45000);
    const close = e=>{
      if (e.key==='Escape') { setMenu(false); setDrawer(false); }
      if (e.type==='pointerdown' && !popup.current?.contains(e.target)) setMenu(false);
    };
    document.addEventListener('visibilitychange',tick);
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',close);
    return ()=>{
      clearInterval(timer);
      request.current?.abort();
      document.removeEventListener('visibilitychange',tick);
      document.removeEventListener('pointerdown',close);
      document.removeEventListener('keydown',close);
    };
  },[refresh]);

  useEffect(()=>{
    if (!feedback) return;
    const timer = setTimeout(()=>setFeedback(''),5500);
    return ()=>clearTimeout(timer);
  },[feedback]);

  async function perform(action) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setFeedback('');
    try {
      await action();
      return true;
    } catch (e) {
      setFeedback(({400:'Check the dates, link and required fields.',403:'Access changed. Refresh your dashboard.',
        404:'This item is no longer available.',409:'Already processed. Refresh to see the latest status.'})[e.status] || e.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function save(body,id) {
    return perform(async ()=>{
      if (body?.pdf) body.pdf = await readPdf(body.pdf);
      await classroom(token,!body?'DELETE':id?'PUT':'POST',body || undefined,id?'/'+encodeURIComponent(id):'');
      setFeedback(body ? 'Saved successfully.' : 'Meeting cancelled.');
      await refresh();
    });
  }
  function download(id) {
    return perform(async ()=>savePdf((await classroom(token,'GET',undefined,'/'+encodeURIComponent(id)+'/file')).pdf,id));
  }

  const { students=[], batches=[], items=[] } = data || {};
  const list = students.filter(s=>(!filter || filter===s.batch) && (s.name+' '+s.id).toLowerCase().includes(search.trim().toLowerCase()));
  const selected = list.find(s=>s.id===choice) || list[0];
  const batch = selected?.batch || batches[0];
  const events = items.filter(i=>i.kind==='meeting' && Date.parse(i.end)>now).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  const leaves = teacher?'Leave requests':'Leave applications';
  const schedule = teacher?'Class schedule':'My classes';
  const pages = [['Dashboard',House],...(teacher?[['My students',UsersRound]]:[['Fees',Wallet]]),[schedule,Video],
    ['Assignments',FileText],['Attendance',ClipboardList],['Results',ChartColumn],[leaves,CalendarDays],
    ['Study material',BookOpen],['Announcements',Megaphone]];
  const pending = items.filter(i=>i.kind==='leave' && i.status==='Pending').length;
  const dashboard = page==='Dashboard';
  const roster = teacher && ['Dashboard','My students','Attendance'].includes(page);
  const notices = items.filter(i=>i.author!==userId || i.status && i.status!=='Pending' || i.grade)
    .sort((a,b)=>(b.updated || b.created)-(a.updated || a.created));
  const hour = new Date(now).getHours();
  function go(next) {
    setPage(next);
    setMenu(false);
    setDrawer(false);
    if (next==='Notifications') setSeen(Date.now());
    document.querySelector('.classroom')?.scrollTo?.(0,0);
    window.scrollTo?.(0,0);
  }
  const studentLinks = [['Assignments','Assignments',FileText],['Class schedule',schedule,CalendarDays],['Apply for leave',leaves,ClipboardList],['Download result','Results',ChartColumn]];
  const showSchedule = dashboard || page===schedule;
  const props = {save,busy,teacher,students,batches,selected,batch,items,download};
  return <div className="classroom">
    <header className="dash-header">
      <button className="mobile-nav" aria-label="Toggle navigation" onClick={()=>setDrawer(!drawer)}>{drawer?<X/>:<Menu/>}</button>
      <button className="brand" onClick={()=>go('Dashboard')}>
        <svg viewBox="0 0 60 48" width="55" aria-hidden="true"><path d="M0 46 17 6H30L36 23 45 3 60 0 42 42H29L22 25 13 46Z" fill="#009df0"/></svg>
        <span>NEXT7GEN<small>INSTITUTE OF TECHNOLOGY</small></span>
      </button>
      <button aria-label="Refresh dashboard" disabled={busy} onClick={refresh}><RefreshCw size={19}/></button>
      <button className="bell" aria-label="Notifications" onClick={()=>go('Notifications')}><Bell/>{notices.some(n=>(n.updated || n.created)>seen) && <i/>}</button>
      <div className="account" ref={popup} onPointerEnter={e=>{if (e.pointerType==='mouse') setMenu(true);}}
        onPointerLeave={e=>{if (e.pointerType==='mouse' && !popup.current?.contains(document.activeElement)) setMenu(false);}}>
        <button aria-label="Account menu" aria-expanded={menu} onClick={e=>setMenu(e.detail && e.nativeEvent.pointerType==='mouse' ? true : !menu)}>
          <Initials name={profile.fullName}/><ChevronDown size={17}/>
        </button>
        {menu && <div className="popup">
          <button onClick={()=>go('Profile')}><span>{profile.fullName}<small>{userId}</small></span></button>
          {!teacher && <><button onClick={()=>idCard(profile)}><IdCard/>Download ID card</button>
            {studentLinks.map(([label,target,Icon])=><button key={label} onClick={()=>go(target)}><Icon/>{label}</button>)}</>}
          <button onClick={()=>go('Password')}>Change password</button>
          <button className="signout" onClick={logout}><LogOut/>Sign out</button>
        </div>}
      </div>
    </header>
    <div className="dash-layout">
      {drawer && <button aria-label="Close navigation" className="shade" onClick={()=>setDrawer(false)}/>}
      <aside className={drawer?'shown':''}>
        {pages.map(([label,Icon])=><button key={label} aria-current={label===page?'page':undefined} onClick={()=>go(label)}>
          <Icon size={21}/>{label}{label===leaves && pending>0 && <b>{pending}</b>}</button>)}
        <a href="tel:9631649865"><span><Headset size={20}/>Help & support</span><span><Phone size={18}/>9631649865</span></a>
      </aside>
      <div className="dash-main">
        {dashboard ? <><h1>Good {hour<12?'morning':hour<17?'afternoon':'evening'}, {profile.fullName?.split(' ')[0]}!</h1>
          <p>{teacher?'Teacher dashboard':[profile.course,batch].filter(Boolean).join(' · ')}</p></> : <h1>{page}</h1>}
        {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
        {feedback && <div role="status" className="toast">{feedback}</div>}
        {page==='Password' ? <div className="dash-card"><PasswordPanel type={type} token={token} startChange onChanged={changed}/></div>
          : page==='Fees' && !teacher ? <StudentFees />
          : page==='Profile' ? <div className="dash-card"><h2>{profile.fullName}</h2>{children}</div>
          : page==='Notifications' ? <div className="dash-card">
            {!notices.length && <p>No updates yet.</p>}
            {notices.map(i=><button className="dash-line" key={i._id} onClick={()=>go(({leave:leaves,meeting:schedule,attendance:'Attendance',announcement:'Announcements',result:'Results',assignment:'Assignments',submission:'Assignments'})[i.kind] || 'Study material')}>
              <span>{i.kind.toUpperCase()} · {i.title}<small>{i.grade || i.status || i.batch} · {new Date(i.updated || i.created).toLocaleString()}</small></span>
            </button>)}
          </div> : !data ? !error && <p>Loading dashboard…</p> : <>
            {!batches.length && <p className="bulletin">No batch assigned yet. Contact the admin at 9631649865.</p>}
            <div className={'workspace '+(dashboard?(teacher?'faculty':'learner'):roster?'pair':'single')}>
              {dashboard && <NextClass event={events[0]} teacher={teacher}/>}
              {roster && <Roster {...{batches,selected,filter,setFilter,search,setSearch,choose}} students={list}/>}
              {roster && page!=='Attendance' && <Recipient key={selected?.id+'-'+batch} {...props}/>}
              {showSchedule && <Schedule {...props} events={events} userId={userId}/>}
              {(!dashboard || !teacher) && page!==schedule && page!=='My students' &&
                <Activities {...props} page={page} selected={roster?selected:null}/>}
            </div>
          </>}
      </div>
    </div>
  </div>;
}
