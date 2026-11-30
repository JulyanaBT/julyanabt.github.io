export function fridayOf(date){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+2)%7);return d.toISOString().slice(0,10)}
export const shiftDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function guardOnDay(guards,date){const parents=[...new Set(guards.filter(e=>e.first_day<=date&&date<e.end_day).map(e=>e.custodian))];return parents.length===1?parents[0]:null}
export function initWeekly({request,profile,names,calendars,parentColors}){
 const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n},fmt=d=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 let first=fridayOf(new Date().toLocaleDateString('sv-SE')),count=8,data=null,busy=false,activeWeek=null,stamp='';
 function selectors(){const options=calendars().filter(c=>c.custody_parents),old=$('review-child').value;$('review-child').replaceChildren();for(const c of options){const o=el('option',c.name);o.value=c.id;$('review-child').append(o)}if(options.some(c=>c.id===old))$('review-child').value=old;else{const own=options.find(c=>c.custody_parents[profile]);if(own)$('review-child').value=own.id}}
 async function refresh(){
  if(busy||!$('review-child').value)return;busy=true;
  try{const next=await request('read',{calendar_id:$('review-child').value,week_start:first,end_day:shiftDay(first,count*7)});const key=JSON.stringify(next);data=next;if(stamp!==key){stamp=key;render();if($('review-dialog').open)renderRemarks()}$('review-status').textContent=''}catch(e){$('review-status').textContent=e.message}finally{busy=false}
 }
 async function act(action,week,extra={}){try{await request(action,{calendar_id:$('review-child').value,week_start:week.first_day,fingerprint:week.fingerprint,...extra});stamp='';await refresh();return true}catch(e){$('review-status').textContent=e.message;if($('review-dialog').open)$('review-note-status').textContent=e.message;return false}}
 function render(){
  const list=$('review-weeks');list.replaceChildren();if(!data)return;
  for(const w of data.weeks){
   const article=el('article',undefined,'review-week');article.dataset.week=w.first_day;const header=el('div',undefined,'review-week-header');header.append(el('h2',fmt(w.first_day)+' – '+fmt(w.end_day)));
   const unack=w.remarks.filter(r=>!r.acknowledged_at);if(unack.length){const b=el('button','!','review-alert');b.type='button';b.setAttribute('aria-label','Remarques à prendre en compte pour la semaine du '+fmt(w.first_day));b.onclick=()=>openRemarks(w);header.append(b)}article.append(header);
   const strip=el('div',undefined,'review-strip');for(let i=0;i<7;i++){const date=shiftDay(w.first_day,i),p=guardOnDay(w.guards,date),cell=el('div',undefined,'review-day');cell.append(el('span',new Intl.DateTimeFormat('fr-FR',{weekday:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'))),el('strong',p?names[p]:'—'));if(p){cell.style.background=parentColors(p)[1];cell.style.color=parentColors(p)[0]}strip.append(cell)}article.append(strip);
   const footer=el('div',undefined,'review-week-footer');for(const [p,name]of Object.entries(data.parents)){const nights=Array.from({length:7},(_,i)=>guardOnDay(w.guards,shiftDay(w.first_day,i))).filter(x=>x===p).length;if(!nights)continue;const v=w.validations.find(v=>v.parent_id===p);footer.append(el('span',name+' · '+nights+' n. · '+(v?.current?'✓ Validé':v?'À revalider':'À valider'),'review-state'+(v?.current?' validated':'')))}
   if(!w.guards.length)footer.append(el('span','Garde à renseigner','muted sub'));
   if(data.can_review){const owns=w.guards.some(g=>g.custodian===profile),current=w.validations.find(v=>v.parent_id===profile&&v.current),received=unack.some(r=>r.recipient===profile);if(owns){const b=el('button',current?'✓ Ma garde validée':'Valider ma garde',current?'':'primary');b.type='button';b.disabled=!!current||received;b.title=received?'Prends en compte les remarques reçues.':'';b.onclick=async()=>{b.disabled=true;await act('validate',w);b.disabled=false};footer.append(b)}const remark=el('button','Remarques'+(w.remarks.length?' ('+w.remarks.length+')':''));remark.type='button';remark.onclick=()=>openRemarks(w);footer.append(remark)}else if(w.remarks.length){const b=el('button','Voir les remarques');b.onclick=()=>openRemarks(w);footer.append(b)}article.append(footer);list.append(article);
  }
  $('review-more').hidden=count>=52;
 }
 function openRemarks(w){activeWeek=w.first_day;$('review-note').value='';$('review-note-status').textContent='';renderRemarks();$('review-dialog').showModal()}
 function renderRemarks(){const w=data?.weeks.find(x=>x.first_day===activeWeek);if(!w)return;$('review-dialog-title').textContent='Semaine du '+fmt(w.first_day);const list=$('review-remarks');list.replaceChildren();if(!w.remarks.length)list.append(el('p','Aucune remarque.','muted'));for(const r of w.remarks){const wrap=el('div',undefined,'review-remark');wrap.append(el('strong',names[r.author]),el('p',r.body),el('p',r.acknowledged_at?'✓ Pris en compte par '+names[r.recipient]:'En attente de '+names[r.recipient],'sub muted'));if(r.recipient===profile&&!r.acknowledged_at){const b=el('button','Pris en compte');b.type='button';b.onclick=async()=>{b.disabled=true;await act('acknowledge',w,{remark_id:r.id})};wrap.append(b)}list.append(wrap)}$('review-note-form').hidden=!data.can_review}
 $('review-child').onchange=()=>{count=8;stamp='';data=null;$('review-weeks').replaceChildren();refresh()};
 $('review-month').value=first.slice(0,7);$('review-month').onchange=()=>{if(!$('review-month').value)return;first=fridayOf($('review-month').value+'-01');count=8;stamp='';refresh()};
 $('review-current').onclick=()=>{first=fridayOf(new Date().toLocaleDateString('sv-SE'));$('review-month').value=new Date().toLocaleDateString('sv-SE').slice(0,7);count=8;stamp='';refresh()};
 $('review-more').onclick=()=>{count=Math.min(52,count+8);refresh()};
 new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&document.body.dataset.view==='validation'&&data&&!busy&&count<52){count=Math.min(52,count+8);refresh()}},{rootMargin:'150px'}).observe($('review-more'));
 $('review-close').onclick=()=>$('review-dialog').close();$('review-note-form').onsubmit=async e=>{e.preventDefault();const w=data.weeks.find(x=>x.first_day===activeWeek),b=$('review-note-send');b.disabled=true;if(await act('remark',w,{body:$('review-note').value})){$('review-note').value='';$('review-note-status').textContent='Remarque partagée. Les validations de cette semaine sont à refaire.'}b.disabled=false};
 setInterval(()=>{if(document.body.dataset.view==='validation'&&!document.hidden)refresh()},5000);
 return {open(){selectors();refresh()},refresh};
}
