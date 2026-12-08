// S2H CRM: operational pre-opening checks. No external I/O.
export const PREP_STEPS = Object.freeze([
 {key:"banner",label:"배너 전달 (오픈, 구성, 이벤트)",short:"배너",help:"오픈·구성·이벤트 배너 전달 여부 확인"},
 {key:"payment",label:"결제 링크 전달",short:"결제 링크",help:"결제 링크가 정상 열리는지 확인하고 셀러에게 전달했는지 체크"}
]);
export function prepChecks(buy){
 const checks=buy?.readiness?.checks||{};
 return {...checks,banner:checks.banner??{done:checks.composition?.done===true&&checks.creative?.done===true}};
}
export function prepProgress(buy,day=null){
 const checks=prepChecks(buy);
 const relevant=PREP_STEPS;
 const done=relevant.filter(step=>checks[step.key]?.done===true).length;
 const recorded=Boolean(buy?.readiness?.updatedAt||Object.keys(buy?.readiness?.checks||{}).length);
 return {done,total:relevant.length,missing:relevant.length-done,recorded,complete:done===relevant.length};
}
export function prepDaysBetween(from,to){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from||"")||!/^\d{4}-\d{2}-\d{2}$/.test(to||""))return null;
 return Math.round((Date.parse(to+"T00:00:00Z")-Date.parse(from+"T00:00:00Z"))/86400000);
}
export function prepAlerts(buys,today){
 return (buys||[]).filter(b=>b.id&&b.status!=="취소"&&b.startDate&&b.endDate).map(b=>{
  const delta=prepDaysBetween(today,b.startDate);
  if(delta===null||delta>7||delta< -2||b.endDate<today)return null;
  const progress=prepProgress(b,today);
  // An already confirmed opening need not appear simply because its historical fields are uninitialized.
  if(progress.complete)return null;
  return {...b,daysUntil:delta,progress,urgency:delta<=0?"today":delta===1?"tomorrow":"soon"};
 }).filter(Boolean).sort((a,b)=>a.daysUntil-b.daysUntil||b.progress.missing-a.progress.missing||String(a.sellerName||"").localeCompare(String(b.sellerName||""),"ko-KR"));
}
export function prepDueLabel(days){
 if(days===0)return "오늘 오픈";
 if(days===1)return "D-1";
 if(days>1)return "D-"+days;
 return "오픈 "+Math.abs(days)+"일 경과";
}
