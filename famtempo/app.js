import {initWeekly} from './weekly.mjs?v=1';
import {togetherStatistics} from './presence.mjs?v=2';
import {calendarBands} from './calendar-bands.mjs?v=1';
import {readAuthReturn} from './auth-return.mjs?v=5';
import {isCustody,nights,nextDay,eventLabel,addDays} from './custody.mjs?v=5';
import {statistics,period} from './statistics.mjs?v=1';
const $=id=>document.getElementById(id);
const profile=document.body.dataset.profile;
const names={jules:'Jules',marine:'Marine',sophie:'Sophie',mathieu:'Mathieu'};
const parentPalette={jules:['#15803d','#dcfce7'],marine:['#c62838','#fee2e2'],sophie:['#be185d','#fce7f3'],mathieu:['#1d4ed8','#dbeafe']};
function parentColors(key){return parentPalette[key]||['#475569','#e2e8f0']}

const BASE='/famtempo/';
const API='https://buxlddhjwgqyxxuszmtj.supabase.co';
const KEY='sb_publishable_1KG-61FmOj1peKXudkh7xA_Ww2oc98N';
const sessionKey='famtempo.auth.v1';
let session=null, access='',calendars=[],events=[],busy=false,loaded=false,stamp='',hidden=new Set(),selected=profile==='jules'?'all':profile==='sophie'?'agathe':'melodie';
const now=new Date();
let month=new Date(Date.UTC(now.getFullYear(),now.getMonth(),1));
let deferredPrompt=null;
let requirements=[],dayItems=new Map(),dayRules=new Map();
let summary=[],presenceState={periods:[],together:null},planningState={proposal:null,holidays:[]},showProposal=true;
const dateFmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});
const monthFmt=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
function storageGet(k){try{return localStorage.getItem(k)}catch{return null}}
function storageSet(k,v){try{localStorage.setItem(k,v)}catch{}}
function say(message,error=false){$('status').textContent=message;$('status').className=error?'error':'ok'}
function headers(){const h={apikey:KEY,'Content-Type':'application/json'};if(profile==='jules'&&session?.access_token)h.Authorization='Bearer '+session.access_token;if(profile!=='jules'&&access)h['x-famtempo-key']=access;return h}
async function call(path,options={}){
 const response=await fetch(API+path,{...options,headers:{...headers(),...options.headers},cache:'no-store'});
 const data=await response.json().catch(()=>null);
 if(!response.ok){const error=new Error(data?.code==='40P01'?'Le planning a changé. Actualise puis réessaie.':data?.msg||data?.message||'Connexion au service impossible.');error.status=response.status;error.code=data?.code;throw error}return data;
}
async function refreshSession(){
 if(profile!=='jules'||!session)return;
 if(session.expires_at>Date.now()/1000+60)return;
 const data=await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:session.refresh_token})});
 saveSession(data);
}
function saveSession(data){session=data;storageSet(sessionKey,JSON.stringify(data))}
function custodyNote(e){return /^Chez (Mamie|les grands-parents)/.test(e.exception_reason||'')?e.exception_reason:''}
function custodyShort(name,e){const note=custodyNote(e);return name+(note?' · '+(note.includes('Mamie')?'Mamie & Papi':'👴'):'')}
const views={jules:['all','melodie','agathe','jules','marine','sophie','mathieu'],marine:['melodie','jules','marine'],mathieu:['melodie','marine','mathieu'],sophie:['agathe','sophie','jules']};
const labels={all:'Tous',melodie:'Mélodie',agathe:'Agathe',...names};
async function sync(manual=false){
 if(busy||document.hidden)return;busy=true;
 try{
 await refreshSession();
 const [ws,cs,es,rs,ss,ps,pc]=await Promise.all([call('/rest/v1/ft_workspaces?select=id,label'),call('/rest/v1/ft_calendars?select=*&order=slug'),call('/rest/v1/ft_events?select=*&order=first_day'),call('/rest/v1/ft_custody_requirements?select=*&order=first_day'),call('/rest/v1/rpc/ft_jules_custody_summary',{method:'POST',body:'{}'}),call('/rest/v1/rpc/ft_presence_summary',{method:'POST',body:'{}'}),call('/rest/v1/rpc/ft_planning_context',{method:'POST',body:'{}'})]);
 if(!ws.length)throw Error(profile==='jules'?'Ton compte ne dispose pas encore de cet espace.':'Ce lien de simulation est invalide ou a expiré.');
 calendars=cs;events=es;requirements=rs;summary=ss||[];presenceState=ps||{periods:[],together:null};planningState=pc||{proposal:null,holidays:[]};
 const next=JSON.stringify([cs,es,rs,ss,ps,pc]);if(next!==stamp){stamp=next;render()}
 $('auth').hidden=true;$('app').hidden=false;$('logout').hidden=profile!=='jules';loaded=true;
 $('sync').textContent='À jour · '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});$('sync').className='sync ok';if(manual)say('');requestAnimationFrame(fitCalendarEvents);
 }catch(error){$('sync').textContent='Synchronisation interrompue';$('sync').className='sync error';if(manual||!loaded)say(error.message,true);if(profile==='jules'&&error.status===401){session=null;localStorage.removeItem(sessionKey);$('auth').hidden=false;$('app').hidden=true;}}
 finally{busy=false}
}
function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
const availableViews=views[profile].filter(x=>x!=='all');
let activeViews=new Set(profile==='jules'?availableViews:[profile==='sophie'?'agathe':'melodie']);
try{const saved=JSON.parse(storageGet('famtempo.calendars.v2.'+profile)||'null');if(Array.isArray(saved))activeViews=new Set(saved.filter(v=>availableViews.includes(v)))}catch{}
function primaryView(){return activeViews.size===1?[...activeViews][0]:'all'}
function render(){
 selected=primaryView();const tabs=$('calendar-tabs');tabs.replaceChildren();
 for(const id of views[profile]){const pressed=id==='all'?activeViews.size===availableViews.length:activeViews.has(id),b=element('button',labels[id]);b.type='button';b.setAttribute('aria-pressed',String(pressed));b.onclick=()=>{if(id==='all'){activeViews=new Set(pressed?[]:availableViews)}else{if(activeViews.has(id))activeViews.delete(id);else activeViews.add(id)}storageSet('famtempo.calendars.v2.'+profile,JSON.stringify([...activeViews]));render()};tabs.append(b)}
 $('proposal-toolbar').hidden=!planningState.proposal;$('stats-year').hidden=!planningState.proposal;renderCalendar();renderStatistics();
}
function shownEntries(){
 const result=profile==='jules'&&activeViews.size===availableViews.length?entriesForSelection('all'):[...activeViews].flatMap(id=>entriesForSelection(id));
 return [...new Map(result.map(e=>[e.id,e])).values()];
}
function entriesForSelection(selected){
 let result=[];
 const child=(slug,parent)=>{const c=calendars.find(c=>c.slug===slug);if(c)result.push(...events.filter(e=>e.calendar_id===c.id&&(!parent||e.custodian===parent)).map(e=>({...e,label:c.name+' · '+names[e.custodian]+(custodyNote(e)?' · '+custodyNote(e):''),short:custodyShort(c.name,e),color:e.custodian,calendar:c})));};
 const personal=person=>{
  if(person==='jules'){
   // Scoped RPC contains only Jules' nights with Agathe, never Sophie's nights.
   result.push(...summary.map(e=>({...e,label:'Jules · Agathe'+(custodyNote(e)?' · '+custodyNote(e):''),short:custodyShort('Agathe',e),color:'jules'})));
  }
  const allowedRules=requirements.filter(r=>r.active&&r.parent_id===person);
  for(const r of allowedRules){const c=calendars.find(c=>c.id===r.calendar_id);if(c)result.push({id:r.id,first_day:r.first_day,end_day:nextDay(r.last_day),label:names[person]+' · '+(r.kind==='unavailable'?'Indisponible':'Garde à assurer')+' · '+c.name+(r.note?' · '+r.note:''),short:r.kind==='unavailable'?'Indispo.':'◆ '+c.name,color:person,rule:true});}
  if(showProposal&&planningState.proposal)for(const p of planningState.proposal.data.periods.filter(p=>p.parent_id===person))result.push({...p,id:'proposal:'+p.id,label:'Proposition V1 · '+p.title+' · '+p.note,short:'V1 · '+p.short,color:p.custodian||person,presence:p.kind==='presence',proposal:true});
  const stays=(presenceState.periods||[]).filter(p=>p.parent_id===person&&(person==='jules'?p.city==='cayenne':['aix','metropole'].includes(p.city)));
  for(const p of stays)result.push({...p,id:'presence:'+p.id,label:names[person]+(person==='jules'?' à Cayenne':' en métropole')+(p.city==='aix'?' · Aix':'')+(p.source==='manual'?' · '+p.note.split(' ; ')[0]:''),short:names[person]+(person==='jules'?' · Cayenne':' · Métropole'),color:person,presence:true});
 };
 if(selected==='all'){
  child('melodie');child('agathe');for(const p of Object.keys(names))personal(p);
  // Jules can consult all personal calendars, including clearly marked examples.
  for(const c of calendars.filter(c=>!isCustody(c)))result.push(...events.filter(e=>e.calendar_id===c.id).map(e=>({...e,label:c.name+' · '+e.title,short:c.name,color:c.slug,calendar:c})));
 }else if(['melodie','agathe'].includes(selected))child(selected,profile==='marine'?'marine':null);
 else{personal(selected);if(profile==='jules'){const c=calendars.find(c=>c.slug===selected);if(c)result.push(...events.filter(e=>e.calendar_id===c.id).map(e=>({...e,label:e.title,short:labels[selected],color:selected,calendar:c})));}}
 return [...new Map(result.map(e=>[e.id,e])).values()].map(e=>({...e,lane:e.proposal?'proposal:'+(e.kind==='custody'?'custody:agathe':e.parent_id):e.presence?'presence:'+e.parent_id:e.rule?'rule:'+e.color+':'+e.id:e.custodian?'child:'+(e.calendar?.slug||'agathe'):'personal:'+(e.calendar?.slug||e.color)+':'+e.id}));
}
function renderCalendar(){
 dayItems=new Map();$('proposal-toggle').setAttribute('aria-pressed',String(showProposal));$('proposal-jump').hidden=month.getUTCFullYear()===2027;$('month').textContent=monthFmt.format(month);const grid=$('grid');grid.replaceChildren();
 for(const [i,d] of ['Lun.','Mar.','Mer.','Jeu.','Ven.','Sam.','Dim.'].entries()){const el=element('div',d,'weekday');el.style.gridRow='1';el.style.gridColumn=String(i+1);grid.append(el)}
 const y=month.getUTCFullYear(),m=month.getUTCMonth(),offset=(month.getUTCDay()+6)%7,count=new Date(Date.UTC(y,m+1,0)).getUTCDate(),weeks=Math.ceil((offset+count)/7),shown=shownEntries();grid.style.setProperty('--weeks',weeks);
 for(let i=0;i<weeks*7;i++){
  const d=i-offset+1,cell=element('div',undefined,'day');cell.style.gridRow=String(Math.floor(i/7)+2);cell.style.gridColumn=String(i%7+1);if(i%7>=5)cell.classList.add('weekend');if(d<1||d>count){cell.classList.add('empty');grid.append(cell);continue}
  const date=new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);cell.dataset.date=date;
  const number=element('div',String(d),'number');cell.append(number);if(date===new Date().toLocaleDateString('sv-SE'))cell.classList.add('today');
  const entries=shown.filter(e=>e.first_day<=date&&date<e.end_day);
  const holidays=(planningState.holidays||[]).filter(h=>h.first_day<=date&&date<h.end_day);
  const ownChild=profile==='marine'||profile==='mathieu'?'melodie':'agathe',ownCalendar=calendars.find(c=>c.slug===ownChild),ownGuard=activeViews.size&&events.some(e=>e.calendar_id===ownCalendar?.id&&e.custodian===profile&&e.first_day<=date&&date<e.end_day);
  if(ownGuard){cell.classList.add('own-custody');cell.style.background=parentColors(profile)[1]}
  for(const h of holidays){const holidayLabel='Vacances '+(h.region==='guyane'?'Guyane':'Aix')+' · '+h.label;entries.push({...h,label:holidayLabel+(h.note?' · '+h.note:''),holiday:true})}
  if(holidays.length){const open=element('button',String(d),'holiday-day-button');open.type='button';open.setAttribute('aria-label','Détails du '+date);open.onclick=()=>openDay(date);number.firstChild.replaceWith(open)}
  dayItems.set(date,entries);
  grid.append(cell);
 }
 const holidayEntries=(planningState.holidays||[]).map(h=>({...h,id:'holiday:'+h.id,lane:'holiday:'+h.region,color:'holiday-'+h.region,short:(h.region==='guyane'?'G · ':'A · ')+h.label,label:'Vacances '+(h.region==='guyane'?'Guyane':'Aix')+' · '+h.label,holiday:true}));
 const bands=calendarBands([...shown,...holidayEntries],month.toISOString().slice(0,10),count,offset,Object.keys(names).includes(selected)?(showProposal&&planningState.proposal?'proposal:':'presence:')+selected:null);
 for(const band of bands){
  const e=band.entry,b=element('button',e.short,'calendar-band'+(e.rule?' imperative-band':'')+(e.proposal?' proposal-band':'')+(e.holiday?' holiday-band '+e.region:''));b.type='button';
  b.style.gridRow=String(band.week+2);b.style.gridColumn=String(band.start+1)+' / '+String(band.end+1);b.style.setProperty('--lane',band.lane);b.style.setProperty('--band-color',parentColors(e.color)[0]);
  if(e.holiday){b.dataset.holiday='true';const regions=[...new Set(bands.filter(x=>x.week===band.week&&x.entry.holiday).map(x=>x.entry.region))].sort();b.dataset.holidaySlot=String(regions.indexOf(e.region));}
  b.dataset.dates=band.dates.join(',');b.dataset.lane=String(band.lane);b.title=e.label;b.setAttribute('aria-label',e.label+' · '+dateFmt.format(new Date(band.dates[0]+'T00:00:00Z'))+' au '+dateFmt.format(new Date(band.dates.at(-1)+'T00:00:00Z')));if(band.end-band.start===1)b.classList.add('single-day');
  b.onclick=()=>openDay(band.dates[0]);grid.append(b);
 }
 const first=month.toISOString().slice(0,10),end=new Date(Date.UTC(y,m+1,1)).toISOString().slice(0,10),monthly=shown.filter(e=>e.first_day<end&&first<e.end_day);
 $('month-empty').hidden=monthly.length>0;
 const person=Object.keys(names).includes(selected);
 $('month-empty-text').textContent=person?'Aucun séjour ou impératif renseigné ce mois.':'Aucune garde renseignée ce mois.';
 const target=shown.find(e=>e.first_day>=first)||shown.at(-1);$('show-planned').hidden=!target;
 if(target){$('show-planned').textContent='Voir '+monthFmt.format(new Date(target.first_day+'T00:00:00Z'));$('show-planned').onclick=()=>{month=new Date(target.first_day.slice(0,7)+'-01T00:00:00Z');renderCalendar()};}
 const missingGuyane=['jules','marine','mathieu'].includes(profile)&&month.toISOString().slice(0,10)>='2027-07-01';
 $('holiday-warning').hidden=!missingGuyane;$('holiday-warning').textContent='Guyane : reprise et vacances de fin 2027 à compléter après publication officielle.';
 const key=$('calendar-key');key.replaceChildren();
 const parents=new Set(shown.map(e=>e.color).filter(p=>names[p]));for(const p of parents){const item=element('span',(Object.keys(names).includes(selected)?'':'Chez ')+names[p],'legend-item parent-legend');item.style.setProperty('--event-color',parentColors(p)[0]);key.append(item)}
 for(const region of [...new Set((planningState.holidays||[]).map(h=>h.region))]){const item=element('span','Vacances '+(region==='guyane'?'Guyane':'Aix'),'holiday-legend '+region);key.append(item)}
 if(person){key.append(element('span',selected==='jules'?'Jules à Cayenne · gardes Agathe':selected==='marine'?'Marine en métropole · impératifs':'Présences et impératifs','sub muted presence-note'));}
 requestAnimationFrame(fitCalendarEvents);
}
function fitCalendarEvents(){
 if($('view-home').hidden||$('app').hidden)return;
 const grid=$('grid'),cells=new Map([...grid.querySelectorAll('.day[data-date]')].map(cell=>[cell.dataset.date,cell]));
 for(const cell of cells.values())cell.querySelector('.more-events')?.remove();
 const hiddenCounts=new Map(),reserves=new Map();const rowHeight=cells.values().next().value?.getBoundingClientRect().height||100;grid.classList.toggle('ultra-compact',rowHeight<32);
 const holidayHeight=rowHeight<50?10:14;
 for(const band of grid.querySelectorAll('.holiday-band')){band.hidden=false;const slot=Number(band.dataset.holidaySlot);band.style.height=holidayHeight+'px';band.style.lineHeight=holidayHeight+'px';band.style.margin='0 1px '+(1+slot*(holidayHeight+1))+'px';band.style.alignSelf='end';for(const date of band.dataset.dates.split(','))reserves.set(date,Math.max(reserves.get(date)||0,(slot+1)*(holidayHeight+1)+2))}
 for(const band of grid.querySelectorAll('.calendar-band:not(.holiday-band)')){
  band.hidden=false;band.style.removeProperty('height');band.style.removeProperty('line-height');band.style.removeProperty('margin-top');const dates=band.dataset.dates.split(','),cell=cells.get(dates[0]);
  if(cell&&cell.getBoundingClientRect().height<56){const rowHeight=cell.getBoundingClientRect().height,baseTop=rowHeight<28?13:rowHeight<32?14:rowHeight<38?16:21,height=rowHeight<28?11:rowHeight<32?13:rowHeight<38?14:Math.min(22,Math.floor(rowHeight-baseTop-1)),top=baseTop+Number(band.dataset.lane)*(height+3);band.style.height=height+'px';band.style.lineHeight=(band.classList.contains('imperative-band')?height-4:height)+'px';band.style.marginTop=top+'px';}
  if(cell&&band.getBoundingClientRect().bottom>cell.getBoundingClientRect().bottom-Math.max(...dates.map(d=>reserves.get(d)||0))-.5){band.hidden=true;for(const date of dates)hiddenCounts.set(date,(hiddenCounts.get(date)||0)+1)}
 }
 for(const [date,count] of hiddenCounts){const more=element('button','+'+count,'more-events');more.type='button';more.setAttribute('aria-label','Voir toutes les périodes du '+date);more.onclick=()=>openDay(date);cells.get(date)?.querySelector('.number').append(more)}
}
function openDay(date){$('day-heading').textContent=dateFmt.format(new Date(date+'T00:00:00Z'));$('day-events').replaceChildren();for(const e of dayItems.get(date)||[]){const p=element('p',e.label,'day-event-detail');$('day-events').append(p);if(e.holiday&&e.source_url){const link=element('a','Calendrier officiel');link.href=e.source_url;link.target='_blank';link.rel='noopener noreferrer';$('day-events').append(link)}}$('day-dialog').showModal()}
function renderStatistics(){
 const content=$('stats-content');content.replaceChildren();let first,end;
 try{[first,end]=period($('stats-period').value,$('stats-month').value,$('stats-first').value,$('stats-last').value)}catch(error){$('stats-range').textContent=error.message;return}
 $('stats-range').textContent=dateFmt.format(new Date(first+'T00:00:00Z'))+' '+first.slice(0,4)+' au '+dateFmt.format(new Date(addDays(end,-1)+'T00:00:00Z'))+' '+addDays(end,-1).slice(0,4)+' · Nuits, propositions incluses.';
 for(const c of calendars.filter(isCustody)){
  content.append(element('h2',c.name));const es=events.filter(e=>e.calendar_id===c.id),stats=statistics(es,first,end,Object.keys(c.custody_parents));
  const table=element('table',undefined,'stats-table'),head=element('thead'),hr=element('tr');for(const t of ['Parent','Nuits','Ven.','Sam.','Dim.'])hr.append(element('th',t));head.append(hr);table.append(head);const body=element('tbody');
  for(const [p,v]of Object.entries(stats.rows)){const tr=element('tr');tr.append(element('th',names[p]));for(const n of [v.total,v.friday,v.saturday,v.sunday])tr.append(element('td',String(n)));body.append(tr)}table.append(body);content.append(table);
  content.append(element('p',stats.unknown?stats.unknown+' nuit(s) sans attribution fiable sur cette période.':'Toutes les nuits de la période sont attribuées.','sub muted'));
  if(stats.conflicts)content.append(element('p',stats.conflicts+' nuit(s) avec des gardes contradictoires.','error sub'));
  if(es.some(e=>e.first_day<end&&first<e.end_day&&/exemple/i.test(e.title)))content.append(element('p','Ce calendrier contient encore des exemples.','sub muted'));
  const details=element('details'),summaryEl=element('summary','Détail des week-ends');details.append(summaryEl);
  const weekends=stats.days.filter(d=>[5,6,0].includes(d.weekday));
  for(const d of weekends){const label={5:'Vendredi',6:'Samedi',0:'Dimanche'}[d.weekday];details.append(element('p',label+' '+dateFmt.format(new Date(d.date+'T00:00:00Z'))+' · '+(d.conflict?'À revoir':names[d.parent]||'Non renseigné'),'weekend-night'));}content.append(details);
 }
 if(['jules','marine'].includes(profile)){
  const together=togetherStatistics(presenceState.together,first,end);content.append(element('h2','Jules et Marine'));
  content.append(element('p',together.covered?together.count+' jour'+(together.count>1?'s':'')+' ensemble'+(together.covered<together.total?' identifiés · calcul partiel':''):'Présences à renseigner.','together-total'));
  if(together.covered){content.append(element('p',together.cayenne+' à Cayenne · '+together.aix+' à Aix','sub'));}
  content.append(element('p',together.covered+' / '+together.total+' jours renseignés. Hors séjours iCloud, Jules est à Aix et Marine à Cayenne, selon la règle confirmée. Un jour partagé, même partiel, compte une fois. Les jours hors période renseignée restent inconnus.','sub muted'));
  if(together.ranges.length){const detail=element('details');detail.append(element('summary','Dates ensemble'));for(const r of together.ranges)detail.append(element('p',dateFmt.format(new Date(r.first_day+'T00:00:00Z'))+' – '+dateFmt.format(new Date(addDays(r.end_day,-1)+'T00:00:00Z'))+' · '+(r.city==='aix'?'Aix':'Cayenne'),'weekend-night'));content.append(detail)}
 }
 if(planningState.proposal){
  const proposal=planningState.proposal,totals=togetherStatistics(proposal.data.together,first,end),annual=proposal.data.summary;
  content.append(element('h2','Simulation 2027 V1 · proposition'));
  content.append(element('p',totals.count+' jours ensemble proposés sur la période','together-total'));
  content.append(element('p',totals.cayenne+' à Cayenne · '+totals.aix+' à Aix · '+totals.ski+' au ski','sub'));
  content.append(element('p','Budget annuel : '+annual.leave_used+' jours de congé prévus + '+annual.leave_reserved+' en réserve, sur '+annual.leave_budget+'. '+annual.extra_days+' jours supplémentaires Cayenne.','sub'));
  content.append(element('p','À affiner : accord de Sophie pour le regroupement d’été, alternance de Mélodie après le 9 avril et horaires des vols. Les gardes enregistrées restent distinctes.','sub muted'));
 }

 if(!calendars.some(isCustody))content.prepend(element('p','Aucun calendrier de garde accessible.'));
}
$('stats-month').value=month.toISOString().slice(0,7);$('stats-first').value=month.toISOString().slice(0,10);$('stats-last').value=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).toISOString().slice(0,10);
for(const id of ['stats-period','stats-month','stats-first','stats-last'])$(id).onchange=()=>{$('stats-custom').hidden=$('stats-period').value!=='custom';$('stats-month-label').hidden=$('stats-period').value==='custom';renderStatistics()};
for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>{const tab=button.dataset.tab;document.body.dataset.view=tab;for(const view of document.querySelectorAll('.tab-view'))view.hidden=view.id!=='view-'+tab;for(const item of document.querySelectorAll('[data-tab]')){if(item===button)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current')}if(tab==='home')requestAnimationFrame(fitCalendarEvents);if(tab==='statistics')renderStatistics();if(tab==='validation')weekly.open()};
$('prev').onclick=()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()-1,1));renderCalendar()};$('next').onclick=()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1));renderCalendar()};$('today').onclick=()=>{const date=new Date();month=new Date(Date.UTC(date.getFullYear(),date.getMonth(),1));renderCalendar()};
$('day-close').onclick=()=>$('day-dialog').close();$('refresh').onclick=()=>sync(true);$('install-open').onclick=()=>$('install-dialog').showModal();$('install-close').onclick=()=>$('install-dialog').close();
new ResizeObserver(()=>requestAnimationFrame(fitCalendarEvents)).observe($('grid'));

$('proposal-toggle').onclick=()=>{showProposal=!showProposal;renderCalendar()};
$('proposal-jump').onclick=()=>{month=new Date('2027-01-01T00:00:00Z');showProposal=true;renderCalendar()};
$('stats-year').onclick=()=>{$('stats-period').value='custom';$('stats-custom').hidden=false;$('stats-month-label').hidden=true;$('stats-first').value='2027-01-01';$('stats-last').value='2027-12-31';renderStatistics()};

const weekly=initWeekly({profile,names,parentColors,calendars:()=>calendars,request:async(action,data)=>{await refreshSession();return call('/rest/v1/rpc/ft_weekly_review',{method:'POST',body:JSON.stringify({p_action:action,p_data:data})})}});
$('auth-form').onsubmit=async e=>{e.preventDefault();$('signin').disabled=true;try{const data=await call('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});saveSession(data);$('password').value='';await sync(true)}catch(error){say('Connexion impossible. Vérifie ton mot de passe et la confirmation de ton compte.',true)}finally{$('signin').disabled=false}};
$('forgot-password').onclick=()=>{$('recovery-email').value=$('email').value.trim();$('recovery-status').textContent='';$('recovery-dialog').showModal()};
$('recovery-close').onclick=()=>$('recovery-dialog').close();
$('recovery-form').onsubmit=async e=>{e.preventDefault();$('recovery-send').disabled=true;$('recovery-status').textContent='Envoi en cours…';try{await call('/auth/v1/recover?redirect_to='+encodeURIComponent('https://julyanabt.fr/famtempo/'),{method:'POST',body:JSON.stringify({email:$('recovery-email').value.trim()})});$('recovery-status').textContent='Si un compte correspond à cette adresse, un e-mail de réinitialisation a été envoyé. Vérifie aussi les indésirables. Le lien est à usage unique.'}catch(error){$('recovery-status').textContent=error.status===429?'Un lien vient déjà d’être demandé. Patiente une minute avant de réessayer.':'L’e-mail n’a pas pu être envoyé. Réessaie dans un instant. Si cela persiste, le service d’envoi doit être vérifié.'}finally{$('recovery-send').disabled=false}};
$('signup').onclick=async()=>{if(!$('auth-form').reportValidity())return;$('signup').disabled=true;try{const data=await call('/auth/v1/signup',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});if(data.access_token){saveSession(data);await sync(true)}else say('Compte demandé. Ouvre le message de confirmation reçu par e-mail, puis reviens te connecter.')}catch(error){say(error.message,true)}finally{$('signup').disabled=false}};
$('logout').onclick=async()=>{try{await call('/auth/v1/logout',{method:'POST'})}catch{}session=null;localStorage.removeItem(sessionKey);location.reload()};
const installedKey='famtempo.installed.'+profile;
const standaloneQuery=matchMedia('(display-mode: standalone)');
function updateInstallVisibility(){
 const installed=standaloneQuery.matches||navigator.standalone===true;
 if(installed)storageSet(installedKey,'1');
 $('install-open').hidden=installed||storageGet(installedKey)==='1';
 if($('install-open').hidden&&$('install-dialog').open)$('install-dialog').close();
}
standaloneQuery.addEventListener('change',updateInstallVisibility);
window.addEventListener('appinstalled',()=>{storageSet(installedKey,'1');deferredPrompt=null;updateInstallVisibility()});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(storageGet(installedKey)!=='1'){deferredPrompt=e;$('native-install').hidden=false}});
$('native-install').onclick=async()=>{if(deferredPrompt){await deferredPrompt.prompt();const result=await deferredPrompt.userChoice;if(result.outcome==='accepted'){storageSet(installedKey,'1');updateInstallVisibility()}deferredPrompt=null;$('native-install').hidden=true}};
updateInstallVisibility();
async function boot(){
 const hash=new URLSearchParams(location.hash.slice(1));
 if(profile!=='jules'){
 access=hash.get('key')||storageGet('famtempo.demo.'+profile)||'';
 if(access)storageSet('famtempo.demo.'+profile,access);
 $('auth').hidden=true;if(!access){say('Ouvre le lien privé complet reçu dans le mail pour activer ce profil de simulation.',true);return}
 }else{
 try{session=JSON.parse(storageGet(sessionKey)||'null')}catch{}
 const authReturn=readAuthReturn(location.href),tokenHash=authReturn.tokenHash,type=authReturn.type;
 const returnedToken=authReturn.accessToken,returnedRefresh=authReturn.refreshToken;
 if(authReturn.error){history.replaceState(null,'',location.pathname);say('Le lien de réinitialisation a expiré ou a déjà été utilisé. Demande un nouveau lien avec « Mot de passe oublié ? ».',true)}
 if(returnedToken&&returnedRefresh&&['recovery','invite','signup','magiclink'].includes(type)){
  try{const user=await fetch(API+'/auth/v1/user',{headers:{apikey:KEY,Authorization:'Bearer '+returnedToken}});if(!user.ok)throw new Error('Invalid session');saveSession({access_token:returnedToken,refresh_token:returnedRefresh,expires_at:Math.floor(Date.now()/1000)+authReturn.expiresIn,user:await user.json()});history.replaceState(null,'',location.pathname);$('password-heading').textContent=type==='recovery'?'Nouveau mot de passe':'Active ton compte';$('password-dialog').showModal()}catch{say('Le lien n’est plus valide. Demande un nouveau lien avec « Mot de passe oublié ? ».',true)}
 }
 if(tokenHash&&['invite','recovery','signup','magiclink'].includes(type)){
 try{saveSession(await call('/auth/v1/verify',{method:'POST',body:JSON.stringify({token_hash:tokenHash,type})}));history.replaceState(null,'',location.pathname);$('password-heading').textContent=type==='recovery'?'Nouveau mot de passe':'Active ton compte';$('password-dialog').showModal()}catch{say('Le lien a expiré ou a déjà été utilisé. Demande un nouveau lien avec « Mot de passe oublié ? ».',true)}
 }
 if(!session){$('auth').hidden=false;return}
 }
 await sync(true);

}
$('password-form').onsubmit=async e=>{e.preventDefault();$('set-password').disabled=true;try{if($('new-password').value!==$('confirm-password').value)throw new Error('Les deux mots de passe doivent être identiques.');await refreshSession();await call('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:$('new-password').value})});$('new-password').value='';$('confirm-password').value='';$('password-dialog').close();say('Mot de passe enregistré. Ton compte est prêt.')}catch(error){$('password-error').textContent=error.message}finally{$('set-password').disabled=false}};
window.addEventListener('online',()=>sync(true));window.addEventListener('focus',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(()=>{if(loaded)sync()},3000);
if('serviceWorker'in navigator)navigator.serviceWorker.register(BASE+'sw.js',{scope:BASE}).catch(()=>{});
boot();

