export const dayAfter=d=>new Date(Date.parse(d+'T00:00:00Z')+86400000).toISOString().slice(0,10);
export function statistics(events,first,end,parents){
 const rows=Object.fromEntries(parents.map(p=>[p,{total:0,friday:0,saturday:0,sunday:0}]));
 let unknown=0,conflicts=0;const days=[];
 for(let date=first;date<end;date=dayAfter(date)){
  const assignments=new Set(events.filter(e=>e.first_day<=date&&date<e.end_day).map(e=>e.custodian).filter(Boolean));
  const parent=assignments.size===1?[...assignments][0]:null;
  const weekday=new Date(date+'T00:00:00Z').getUTCDay();
  if(assignments.size>1)conflicts++;
  if(parent&&rows[parent]){rows[parent].total++;if(weekday===5)rows[parent].friday++;if(weekday===6)rows[parent].saturday++;if(weekday===0)rows[parent].sunday++}else unknown++;
  days.push({date,weekday,parent,conflict:assignments.size>1});
 }
 return {rows,unknown,conflicts,days};
}
export function period(kind,month,first,last){
 if(kind==='custom'){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(first||'')||!/^\d{4}-\d{2}-\d{2}$/.test(last||'')||last<first)throw Error('Choisis une date de fin après le début.');
  if(Date.parse(last)-Date.parse(first)>366*5*86400000)throw Error('Choisis une période de cinq ans au maximum.');
  return [first,dayAfter(last)];
 }
 if(!/^\d{4}-\d{2}$/.test(month||''))throw Error('Choisis un mois.');
 const [y,m]=month.split('-').map(Number);if(m<1||m>12||y<2000||y>2100)throw Error('Choisis un mois valide.');
 const end=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);
 return [kind==='school'?`${m>=9?y:y-1}-09-01`:month+'-01',end];
}
