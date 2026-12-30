const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0});
export const inr = paise => currency.format(paise / 100);
export const localDate = time => new Date(time).toLocaleString('en-IN',{
  day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
});

export default function CoursePrice({course}) {
  if (!course.offerActive) return course.price;
  const {type,units,endsAt} = course.offer;
  return <span className="block space-y-1">
    <span className="flex flex-wrap items-center gap-2">
      <del className="font-medium text-[var(--text-muted)]">{inr(course.regular.monthlyPlan.feePaise)}</del>
      <strong className="text-xl text-[var(--text-strong)]">{inr(course.monthlyPlan.feePaise)}</strong>
      <span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-900">
        {type==='PERCENT' ? units/100+'%' : inr(units)} off
      </span>
    </span>
    <span className="block text-xs font-medium text-[var(--text-muted)]">Ends {localDate(endsAt)}</span>
  </span>;
}
