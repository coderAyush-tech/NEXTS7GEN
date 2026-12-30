import { useEffect, useMemo, useState } from 'react';

export default function usePricedCourses(courses) {
  const [now,refresh] = useState(Date.now);
  const priced = useMemo(()=>{
    return courses.map(course=>{
      if (!course?.offer || !course.promotional) return course;
      const { startsAt, endsAt } = course.offer;
      const serverNow = Math.max(course.serverTime || 0, now + (course.clockOffset || 0));
      const status = serverNow < startsAt ? 'Scheduled' : serverNow < endsAt ? 'Active' : 'Expired';
      const active = status === 'Active';
      return {...course,...(active ? course.promotional : course.regular), offerStatus:status,
        offerActive:active, nextChange: status === 'Expired' ? null : (active ? endsAt : startsAt) - (course.clockOffset || 0)};
    });
  },[courses,now]);

  useEffect(()=>{
    const next = priced.reduce((soonest,c)=>Math.min(soonest,c?.nextChange ?? Infinity),Infinity);
    if (!Number.isFinite(next)) return;
    const tick = ()=>refresh(Date.now());
    const timer = setTimeout(tick,Math.min(2147483647,Math.max(0,next-Date.now())));
    document.addEventListener('visibilitychange',tick);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',tick);
    };
  },[priced]);
  return priced;
}
