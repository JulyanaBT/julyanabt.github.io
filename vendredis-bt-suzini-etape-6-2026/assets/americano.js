// Règles et pondérations issues du moteur de l’Americano de la rentrée.
export const BEST_RESULTS=7;
export const EVENT='suzini-americano-e6-2026';
export const emptyState=()=>({event:EVENT,players:[],matches:[],trash:[],settings:{courts:2,best:BEST_RESULTS,lastGenerateCompletedCount:0,finished:false,start:'18:00'},info:{},announcement:''});
export const uid=()=>globalThis.crypto.randomUUID();
const pair=(a,b)=>[a,b].sort().join('|');
export function shuffled(list,rng=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function rounds(matches){return [...new Set(matches.map(m=>m.round))].sort((a,b)=>a-b).map(n=>({number:n,matches:matches.filter(m=>m.round===n),bench:matches.find(m=>m.round===n)?.bench||[]}));}
export function history(players,matches){const stats=new Map(players.map(p=>[p.id,{played:0,bench:0}])),partners=new Map(),opponents=new Map();
 for(const r of rounds(matches))for(const id of r.bench)if(stats.has(id))stats.get(id).bench++;
 for(const m of matches){for(const id of [...m.teamA,...m.teamB])if(stats.has(id))stats.get(id).played++;
 for(const team of [m.teamA,m.teamB]){const k=pair(...team);partners.set(k,(partners.get(k)||0)+1);}
 for(const a of m.teamA)for(const b of m.teamB){const k=pair(a,b);opponents.set(k,(opponents.get(k)||0)+1);}}
 return {stats,partners,opponents};}
// Le crédit de rotation sert uniquement à répartir les places sur les terrains.
export function initializeRotation(s){
 const first=rounds(s.matches)[0],initialIds=new Set(first?[...first.bench,...first.matches.flatMap(m=>[...m.teamA,...m.teamB])]:s.players.filter(p=>p.active).map(p=>p.id));
 for(const p of s.players)if(initialIds.has(p.id)&&p.rotationInitial===undefined){p.rotationInitial=true;p.rotationOffset=0;p.rotationEntered=true;}
}
export function setPresence(s,id,active,reason=""){const p=s.players.find(x=>x.id===id);if(!p)throw Error('Joueur introuvable.');
 if(active&&!p.active){initializeRotation(s);if(s.matches.length){const h=history(s.players,s.matches),cohort=s.players.filter(x=>x.id!==id&&x.active&&x.rotationInitial),reference=cohort.length?cohort:s.players.filter(x=>x.id!==id&&x.active);
 const mean=reference.length?reference.reduce((n,x)=>n+h.stats.get(x.id).played+(Number(x.rotationOffset)||0),0)/reference.length:0;
 p.rotationOffset=Math.max(Number(p.rotationOffset)||0,mean-(h.stats.get(id)?.played||0));p.rotationInitial=p.rotationInitial===true;p.rotationEntered=true;}
 else {p.rotationOffset=0;p.rotationEntered=true;p.rotationInitial=true;}}
 if(p.active!==active){p.presenceLog=[...(p.presenceLog||[]),{at:new Date().toISOString(),active,reason:reason||(active?"arrivee":"pause")}];}p.active=active;
}
export function nicknameKey(v){return String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}
const SEPARATE_PLAYERS=[{id:'6d9028f1-a9fb-412e-9982-83e80142ae8a',nickname:'perruchette'},{id:'05d1af7c-a349-4b8a-a297-ab479c56bc54',nickname:'qs'}];
function separationRole(p){return SEPARATE_PLAYERS.findIndex(rule=>p.id===rule.id||nicknameKey(p.nickname)===rule.nickname);}
export function assertRoundSeparation(s,matches){const roles=new Set(matches.filter(m=>m.status!=='cancelled').flatMap(m=>[...m.teamA,...m.teamB]).map(id=>separationRole(s.players.find(p=>p.id===id)||{})).filter(role=>role>=0));if(roles.size>1)throw Error('Perruchette et Qs ne peuvent pas jouer pendant le même tour, même sur des terrains différents.');}
export function suggestedNickname(players,first,last,exceptId=''){const name=String(first||'').trim().replace(/\s+/g,' '),surname=String(last||'').trim();if(!name||!surname)return '';const base=name.charAt(0).toLocaleUpperCase('fr')+name.slice(1)+' '+surname.charAt(0).toLocaleUpperCase('fr');let candidate=base,n=2;const used=new Set(players.filter(p=>p.id!==exceptId).map(p=>nicknameKey(p.nickname)));while(used.has(nicknameKey(candidate)))candidate=base+' '+n++;return candidate;}
export function swapComposition(s,id,chosen){const draft=structuredClone(s);applyComposition(draft,id,chosen);for(const match of s.matches){const next=draft.matches.find(m=>m.id===match.id);Object.assign(match,next);}}
function applyComposition(s,id,chosen){
 const target=s.matches.find(m=>m.id===id);if(!target||target.status!=='pending')throw Error('Cette rencontre a déjà commencé.');
 const tour=s.matches.filter(m=>m.round===target.round),pool=new Set([...tour.flatMap(m=>[...m.teamA,...m.teamB]),...target.bench]);
 if(chosen.length!==4||new Set(chosen).size!==4||chosen.some(x=>!s.players.some(p=>p.id===x&&(pool.has(x)||p.active))))throw Error('Choisissez quatre joueurs différents du tour ou actuellement actifs.');
 // A new active player replaces exactly one position; the replaced player goes to the common bench.
 for(const replacement of chosen.filter(x=>!pool.has(x))){
  const old=[...target.teamA,...target.teamB].find(x=>!chosen.includes(x));if(!old)throw Error('Remplacement impossible.');
  target.teamA=target.teamA.map(x=>x===old?replacement:x);target.teamB=target.teamB.map(x=>x===old?replacement:x);
  for(const m of tour)m.bench=[...new Set([...m.bench,old])].filter(x=>x!==replacement);
  pool.add(replacement);
 }
 for(let slot=0;slot<4;slot++){const old=[...target.teamA,...target.teamB][slot],replacement=chosen[slot];if(old===replacement)continue;
  if(tour.some(m=>m.status!=='pending'&&[...m.teamA,...m.teamB].some(x=>x===old||x===replacement)))throw Error('Cet échange toucherait un match déjà commencé.');
  const swap=x=>x===old?replacement:x===replacement?old:x;for(const m of tour){m.teamA=m.teamA.map(swap);m.teamB=m.teamB.map(swap);m.bench=m.bench.map(swap);}
 }
 validateState(s);
}
export function playerStatistics(s,id){const rows=ranking(s),row=rows.find(p=>p.id===id);if(!row)return null;const counts=new Map(s.players.filter(p=>p.id!==id).map(p=>[p.id,{id:p.id,nickname:p.nickname,with:0,against:0}]));
 let activeTurns=0,bench=0;
 for(const r of rounds(s.matches)){
  const played=r.matches.some(m=>m.status==='completed'&&[...m.teamA,...m.teamB].includes(id));
  const rested=r.bench.includes(id)&&r.matches.some(m=>m.status==='completed')&&r.matches.every(m=>isTerminal(m));
  if(played||rested)activeTurns++;if(rested)bench++;
 }
 for(const m of s.matches.filter(m=>m.status==='completed')){const side=m.teamA.includes(id)?m.teamA:m.teamB.includes(id)?m.teamB:null;if(!side)continue;for(const p of side)if(counts.has(p))counts.get(p).with++;for(const p of side===m.teamA?m.teamB:m.teamA)if(counts.has(p))counts.get(p).against++;}
 return {...row,scheduledTurns:row.activeTurns,activeTurns,bench,participation:activeTurns?Math.round(row.matches/activeTurns*100):0,relations:[...counts.values()].sort((a,b)=>a.nickname.localeCompare(b.nickname,'fr',{numeric:true,sensitivity:'base'}))};
}
export const isTerminal=m=>['completed','cancelled'].includes(m.status);
export function inactivePlayers(s,m){return [...m.teamA,...m.teamB].filter(id=>!s.players.find(p=>p.id===id)?.active);}
export function resultFor(m,id){const side=m.teamA.includes(id)?'A':'B',scored=m['score'+side],conceded=m['score'+(side==='A'?'B':'A')];const forfeited=!!m.withdrawnPlayer;
 const win=forfeited?id!==m.withdrawnPlayer:scored>conceded,loss=forfeited?id===m.withdrawnPlayer:scored<conceded;
 return {id:m.id,round:m.round,court:m.court,points:win?2:1,scored,conceded,diff:scored-conceded,win,loss};}
export function resetRotationState(s){for(const p of s.players){delete p.rotationInitial;delete p.rotationOffset;delete p.rotationEntered;}}
export function buildRound(state,number,rng=Math.random){initializeRotation(state);for(const p of state.players.filter(p=>p.active&&!p.rotationEntered)){p.active=false;setPresence(state,p.id,true);}const {stats,partners,opponents}=history(state.players,state.matches);
 // Lowest rotation count first. At equal count, schedule the constrained pair early
 // so their alternating availability does not leave either behind; then compare bench time.
 const active=shuffled(state.players.filter(p=>p.active),rng).sort((a,b)=>(stats.get(a.id).played+(Number(a.rotationOffset)||0))-(stats.get(b.id).played+(Number(b.rotationOffset)||0))||Number(separationRole(b)>=0)-Number(separationRole(a)>=0)||stats.get(b.id).bench-stats.get(a.id).bench);
 // Keep the first compatible players in fairness order; a blocked player stays active on the bench.
 const roles=new Set(),eligible=[];for(const player of active){const role=separationRole(player);if(role>=0&&roles.size&&!roles.has(role))continue;eligible.push(player);if(role>=0)roles.add(role);}
 const count=Math.min((state.settings.courts||2)*4,Math.floor(eligible.length/4)*4);
 if(count<4)throw Error(eligible.length<active.length?'Il faut au moins 4 joueurs compatibles : Perruchette et Qs doivent jouer sur des tours différents.':'Il faut au moins 4 joueurs présents pour préparer les rotations.');
 const selected=eligible.slice(0,count).map(p=>p.id),bench=active.filter(p=>!selected.includes(p.id)).map(p=>p.id);
 const quality=ids=>{let score=0;for(let i=0;i<ids.length;i+=4){score+=1000*((partners.get(pair(ids[i],ids[i+1]))||0)**2+(partners.get(pair(ids[i+2],ids[i+3]))||0)**2);for(const a of ids.slice(i,i+2))for(const b of ids.slice(i+2,i+4))score+=120*(opponents.get(pair(a,b))||0)**2;}return score;};
 let best=selected,bestScore=Infinity;
 for(let t=0;t<1500;t++){const candidate=shuffled(selected,rng),q=quality(candidate);if(q<bestScore){bestScore=q;best=candidate;if(!q)break;}}
 return Array.from({length:count/4},(_,i)=>({id:uid(),round:number,court:i+1,teamA:best.slice(i*4,i*4+2),teamB:best.slice(i*4+2,i*4+4),bench:[...bench],status:'pending',scoreA:null,scoreB:null}));}
export function generateInitial(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');if(s.matches.length)throw Error('Une programmation existe déjà.');s.matches.push(...buildRound(s,1,rng));s.matches.push(...buildRound(s,2,rng));s.settings.lastGenerateCompletedCount=0;}
export function generateNext(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');if(!s.matches.length)throw Error('Préparez d’abord les deux premiers tours.');const done=s.matches.filter(isTerminal).length;
 s.matches.push(...buildRound(s,Math.max(...s.matches.map(m=>m.round))+1,rng));s.settings.lastGenerateCompletedCount=done;}
export function rebuildPending(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');const all=rounds(s.matches),first=all.find(r=>r.matches.every(m=>m.status==='pending'));
 if(!first)throw Error('Aucun tour entièrement en attente à réorganiser.');if(s.matches.some(m=>m.round>=first.number&&m.status!=='pending'))throw Error('Des matchs ont déjà commencé après ce tour. Les rotations sont conservées.');
 const nums=all.filter(r=>r.number>=first.number).map(r=>r.number);s.matches=s.matches.filter(m=>m.round<first.number);for(const n of nums)s.matches.push(...buildRound(s,n,rng));}
export function validateScore(a,b){if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0)throw Error('Saisissez deux scores entiers positifs ou nuls.');const winner=Math.max(a,b),loser=Math.min(a,b);if(!((winner===12&&loser<=10)||(winner>12&&winner-loser===2)))throw Error('Tie-break : premier à 12 points, avec deux points d’écart (12–10, 13–11, 14–12…).');}
export function startMatch(s,id){const m=s.matches.find(x=>x.id===id);if(!m||m.status!=='pending')throw Error('Ce match ne peut pas être lancé.');const players=[...m.teamA,...m.teamB];
 if(s.matches.some(x=>x.status==='playing'&&(x.court===m.court||[...x.teamA,...x.teamB].some(p=>players.includes(p)))))throw Error('Le terrain ou un joueur dispute déjà un autre match.');
 if(s.matches.some(x=>x.round<m.round&&!isTerminal(x)&&([...x.teamA,...x.teamB].some(p=>players.includes(p))||x.court===m.court)))throw Error('Terminez d’abord la rencontre précédente de ce terrain ou de ces joueurs.');if(inactivePlayers(s,m).length)throw Error('Un joueur de ce match est non actif. Adaptez la composition ou réactivez-le.');m.status='playing';m.startedAt=new Date().toISOString();}
export function validateMatchResult(m){
 const a=m.scoreA,b=m.scoreB;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0)throw Error('Saisissez des scores entiers positifs ou nuls.');
 if(m.withdrawnPlayer){if(![...m.teamA,...m.teamB].includes(m.withdrawnPlayer)||a!==9||b!==9||!['forfait','abandon'].includes(m.resolution))throw Error('Forfait invalide.');}
 else if(!m.scoreOverride)validateScore(a,b);
}
export function setScore(s,id,a,b,options={}){const m=s.matches.find(x=>x.id===id);if(!m)throw Error('Match introuvable.');
 const next={...m,scoreA:a,scoreB:b,status:'completed',scoreOverride:!!options.override};delete next.withdrawnPlayer;delete next.resolution;validateMatchResult(next);Object.assign(m,next);delete m.withdrawnPlayer;delete m.resolution;m.completedAt=new Date().toISOString();
}
export function finishWithdrawal(s,id,player,kind='abandon'){const m=s.matches.find(x=>x.id===id);if(!m)throw Error('Match introuvable.');const next={...m,scoreA:9,scoreB:9,status:'completed',withdrawnPlayer:player,resolution:kind,scoreOverride:false};validateMatchResult(next);Object.assign(m,next);m.completedAt=new Date().toISOString();}
export function cancelMatch(s,id){const m=s.matches.find(x=>x.id===id);if(!m||m.status==='completed')throw Error('Une rencontre terminée ne peut pas être annulée.');Object.assign(m,{status:'cancelled',scoreA:null,scoreB:null,completedAt:new Date().toISOString()});delete m.withdrawnPlayer;delete m.resolution;delete m.scoreOverride;}
export function ranking(s){const map=new Map(s.players.map(p=>[p.id,{id:p.id,nickname:p.nickname,matches:0,wins:0,losses:0,activeTurns:0,bench:0,bonus:0,scoredTotal:0,concededTotal:0,results:[]}]));
 // Historical bonus: +2 scored points per scheduled active round (bench included),
 // counted once per round and added after selecting the seven best match results.
 for(const r of rounds(s.matches)){if(r.matches.every(m=>m.status==='cancelled'))continue;const active=new Set([...r.bench,...r.matches.flatMap(m=>[...m.teamA,...m.teamB])]);for(const id of active){const row=map.get(id);if(row){row.activeTurns++;row.bonus+=2;if(r.bench.includes(id))row.bench++;}}}
 for(const m of s.matches.filter(m=>m.status==='completed'))for(const id of [...m.teamA,...m.teamB]){const r=map.get(id);if(!r)continue;const x=resultFor(m,id);r.matches++;r.wins+=Number(x.win);r.losses+=Number(x.loss);r.scoredTotal+=x.scored;r.concededTotal+=x.conceded;r.results.push(x);}
 const rows=[...map.values()];for(const r of rows){const best=[...r.results].sort((a,b)=>b.points-a.points||b.diff-a.diff||b.scored-a.scored).slice(0,BEST_RESULTS);const retained=new Set(best.map(x=>x.id));r.results=r.results.map(x=>({...x,counted:retained.has(x.id)}));r.counted=best.length;r.matchPoints=best.reduce((n,x)=>n+x.points,0);r.costumeBonus=Number(s.costumeAwards?.find(a=>a.id===r.id)?.bonus)||0;r.points=r.matchPoints+r.costumeBonus;r.scored=best.reduce((n,x)=>n+x.scored,0)+r.bonus;r.conceded=best.reduce((n,x)=>n+x.conceded,0);r.diff=r.scored-r.conceded;r.rate=r.matches?Math.round(r.wins/r.matches*100):0;}
 rows.sort((a,b)=>b.points-a.points||b.diff-a.diff||b.scored-a.scored||a.nickname.localeCompare(b.nickname,'fr',{sensitivity:'base',numeric:true}));
 let rank=0;rows.forEach((r,i)=>{const prev=rows[i-1];if(!prev||r.points!==prev.points||r.diff!==prev.diff||r.scored!==prev.scored)rank=i+1;r.rank=rank;});return rows;}
export function validateState(s){if(s.event!==EVENT||!Array.isArray(s.players)||!Array.isArray(s.matches)||!s.settings||!Array.isArray(s.trash))throw Error('Ce fichier ne correspond pas à cet Americano.');const ids=new Set(),nicks=new Set();for(const p of s.players){if(!p.id||ids.has(p.id)||!p.nickname||nicks.has(nicknameKey(p.nickname)))throw Error('Joueur ou surnom invalide / en double.');ids.add(p.id);nicks.add(nicknameKey(p.nickname));}
 for(const r of rounds(s.matches)){assertRoundSeparation(s,r.matches);const playing=r.matches.flatMap(m=>[...m.teamA,...m.teamB]);if(new Set(playing).size!==playing.length||r.bench.some(id=>playing.includes(id)))throw Error('Un joueur apparaît plusieurs fois dans le même tour.');if(new Set(r.matches.map(m=>m.court)).size!==r.matches.length)throw Error('Deux matchs sur le même terrain.');for(const id of [...playing,...r.bench])if(!ids.has(id))throw Error('Un joueur du programme est introuvable.');}
 for(const m of s.matches){if(!['pending','playing','completed','cancelled'].includes(m.status))throw Error('Statut de rencontre invalide.');if(m.status==='completed')validateMatchResult(m);}return true;}
export function demoState(){const s=emptyState();s.players=['Mango','Ti Punch','Lagon','Soleil','Papaye','Colibri','Maracuja','Coco','Hibiscus','Awara','Touloulou','Wassaï'].map((nickname,i)=>({id:uid(),nickname,firstName:'Démo',lastName:String(i+1),active:true,paid:i%3===0,paymentMethod:i%3===0?'cash':'',source:'demo'}));generateInitial(s);for(const m of s.matches.filter(m=>m.round===1))setScore(s,m.id,12,8);return s;}
