// Week segments retain stable rows for each child, even during a handoff.
export function calendarBands(entries,first,count,offset,preferredLane=null){
 const day=n=>new Date(Date.parse(first+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const last=day(count),relevant=entries.filter(e=>e.first_day<last&&first<e.end_day);
 const priority=k=>k===preferredLane?-1:k==='child:melodie'?0:k==='child:agathe'?1:2;
 const lanes=[...new Set(relevant.map(e=>e.lane))].sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b));
 const bands=[];
 for(const [lane,key]of lanes.entries()){
  const candidates=relevant.filter(e=>e.lane===key);
  for(let week=0;week<Math.ceil((offset+count)/7);week++){
   let current=null;
   for(let col=0;col<7;col++){
    const index=week*7+col-offset,date=day(index),e=index>=0&&index<count?candidates.find(e=>e.first_day<=date&&date<e.end_day):null;
    const signature=e?[e.color,e.short,e.label].join('|'):null;
    if(!e){current=null;continue}
    if(current&&current.signature===signature){current.end=col+1;current.dates.push(date)}
    else{current={week,lane,start:col,end:col+1,signature,entry:e,dates:[date]};bands.push(current)}
   }
  }
 }
 return bands;
}
