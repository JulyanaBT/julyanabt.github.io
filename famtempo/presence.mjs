import {dayAfter} from './statistics.mjs?v=1';
export function togetherStatistics(state,first,end){
 const coverage=new Set(),days=new Map();
 for(const r of state?.coverage||[])for(let d=r.first_day<first?first:r.first_day;d<r.end_day&&d<end;d=dayAfter(d))coverage.add(d);
 for(const r of state?.ranges||[])for(let d=r.first_day<first?first:r.first_day;d<r.end_day&&d<end;d=dayAfter(d))if(coverage.has(d))days.set(d,r.city);
 let total=0;for(let d=first;d<end;d=dayAfter(d))total++;
 const ranges=[];for(const [date,city] of [...days].sort(([a],[b])=>a.localeCompare(b))){const last=ranges.at(-1);if(last&&last.city===city&&last.end_day===date)last.end_day=dayAfter(date);else ranges.push({first_day:date,end_day:dayAfter(date),city})}
 return {count:days.size,cayenne:[...days.values()].filter(c=>c==='cayenne').length,aix:[...days.values()].filter(c=>c==='aix').length,ski:[...days.values()].filter(c=>c==='ski').length,covered:coverage.size,total,ranges};
}
