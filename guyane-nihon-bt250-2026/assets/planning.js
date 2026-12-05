import {tournament} from './tournament.js?v=20261206-chrono-1';
// Like Suzini: exchange scheduled slots, then fit recovery periods on the chosen courts.
// This function runs only after a manual planning action, never on a score update.
export function movePlannedMatch(state,division,id,{direction,targetId}={}){
 const s=structuredClone(state),d=s.divisions[division],matches=tournament(d).matches.filter(m=>!m.bye),source=matches.find(m=>m.id===id),courts=s.settings['courts'+division];
 if(!source||!d.programme?.[id])throw Error('Rencontre introuvable.');
 if(source.result)throw Error('Un match terminé ne peut plus être déplacé.');
 const plan=d.programme,p=plan[id];let target;
 if(direction==='up'||direction==='down'){
  const lane=matches.filter(m=>plan[m.id].court===p.court).sort((a,b)=>plan[a.id].start-plan[b.id].start||a.id.localeCompare(b.id)),index=lane.findIndex(m=>m.id===id);
  target=lane[index+(direction==='up'?-1:1)];if(!target)throw Error('Aucun match dans cette direction.');
 }else if(direction==='court'){
  const other=courts.find(c=>c!==p.court);
  target=matches.find(m=>m.id!==id&&plan[m.id].court===other&&plan[m.id].start===p.start);
  if(!target){p.court=other;}
 }else target=matches.find(m=>m.id===targetId);
 if(direction!=='court'&&!target)throw Error('Choisissez une rencontre à inverser.');
 if(target){if(target.id===id)throw Error('Choisissez une autre rencontre.');if(target.result)throw Error('Le match choisi est terminé.');const q=plan[target.id],old={...p};plan[id]={...q};plan[target.id]=old;}
 const priority=[...matches].sort((a,b)=>plan[a.id].start-plan[b.id].start||plan[a.id].court-plan[b.id].court||a.id.localeCompare(b.id));
 const dependencies=m=>[...new Set([m.a,m.b].flatMap(ref=>!ref||typeof ref==='string'?[]:ref.pool?matches.filter(x=>x.pool===ref.pool).map(x=>x.id):[ref.win||ref.lose]))];
 const index=new Map(priority.map((m,i)=>[m.id,i]));
 for(const m of matches)for(const dep of dependencies(m))if(index.get(dep)>=index.get(m.id))throw Error('La phase finale doit rester après ses rencontres de qualification.');
 const available=Object.fromEntries(courts.map(c=>[c,s.settings.start])),ready={},ends={},pending=[...priority],out={};
 for(const m of pending){const original=plan[m.id],court=original.court,length=m.format===4?45:s.settings.duration,depEnd=Math.max(s.settings.start,...dependencies(m).map(id=>(ends[id]??s.settings.start)+(matches.find(x=>x.id===id)?.format===4?60:s.settings.rest)));let start=Math.max(original.start,available[court],ready[m.teamA]||0,ready[m.teamB]||0,depEnd);
  if(m.result&&start!==original.start)throw Error('Ce déplacement décalerait un match déjà terminé.');
  if(start+length>1440)throw Error('Le programme dépasserait la journée du tournoi.');
  out[m.id]={court,start};ends[m.id]=start+length;available[court]=ends[m.id]+s.settings.transition;
  for(const team of [m.teamA,m.teamB])if(team)ready[team]=ends[m.id]+(m.format===4?60:s.settings.rest);
 }
 d.programme=out;return s;
}
