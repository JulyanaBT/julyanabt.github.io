// Règles et pondérations issues du moteur de l’Americano de la rentrée.
export const EVENT='suzini-americano-e5-2026';
export const emptyState=()=>({event:EVENT,players:[],matches:[],trash:[],settings:{courts:2,best:10,lastGenerateCompletedCount:0,finished:false,start:'18:00'},info:{},announcement:''});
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
export function buildRound(state,number,rng=Math.random){const {stats,partners,opponents}=history(state.players,state.matches);
 // Shuffle before stable sorting: equal-priority players have a fair random order.
 const active=shuffled(state.players.filter(p=>p.active),rng).sort((a,b)=>stats.get(a.id).played-stats.get(b.id).played||stats.get(b.id).bench-stats.get(a.id).bench);
 const count=Math.min((state.settings.courts||2)*4,Math.floor(active.length/4)*4);
 if(count<4)throw Error('Il faut au moins 4 joueurs présents pour préparer les rotations.');
 const selected=active.slice(0,count).map(p=>p.id),bench=active.slice(count).map(p=>p.id);
 const quality=ids=>{let score=0;for(let i=0;i<ids.length;i+=4){score+=1000*((partners.get(pair(ids[i],ids[i+1]))||0)+(partners.get(pair(ids[i+2],ids[i+3]))||0));for(const a of ids.slice(i,i+2))for(const b of ids.slice(i+2,i+4))score+=120*(opponents.get(pair(a,b))||0);}return score;};
 let best=selected,bestScore=Infinity;
 for(let t=0;t<1500;t++){const candidate=shuffled(selected,rng),q=quality(candidate);if(q<bestScore){bestScore=q;best=candidate;if(!q)break;}}
 return Array.from({length:count/4},(_,i)=>({id:uid(),round:number,court:i+1,teamA:best.slice(i*4,i*4+2),teamB:best.slice(i*4+2,i*4+4),bench:[...bench],status:'pending',scoreA:null,scoreB:null}));}
export function generateInitial(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');if(s.matches.length)throw Error('Une programmation existe déjà.');s.matches.push(...buildRound(s,1,rng));s.matches.push(...buildRound(s,2,rng));s.settings.lastGenerateCompletedCount=0;}
export function generateNext(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');if(!s.matches.length)throw Error('Préparez d’abord les deux premiers tours.');const done=s.matches.filter(m=>m.status==='completed').length;if(done<=s.settings.lastGenerateCompletedCount)throw Error('Validez au moins un nouveau match avant de préparer un autre tour.');
 s.matches.push(...buildRound(s,Math.max(...s.matches.map(m=>m.round))+1,rng));s.settings.lastGenerateCompletedCount=done;}
export function rebuildPending(s,rng=Math.random){if(s.settings.finished)throw Error('La soirée est clôturée.');const all=rounds(s.matches),first=all.find(r=>r.matches.every(m=>m.status==='pending'));
 if(!first)throw Error('Aucun tour entièrement en attente à réorganiser.');if(s.matches.some(m=>m.round>=first.number&&m.status!=='pending'))throw Error('Des matchs ont déjà commencé après ce tour. Les rotations sont conservées.');
 const nums=all.filter(r=>r.number>=first.number).map(r=>r.number);s.matches=s.matches.filter(m=>m.round<first.number);for(const n of nums)s.matches.push(...buildRound(s,n,rng));}
export function validateScore(a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>99||b>99)throw Error('Saisissez deux scores entiers de 0 à 99.');if(a===b)throw Error('Un match doit désigner un vainqueur.');}
export function startMatch(s,id){const m=s.matches.find(x=>x.id===id);if(!m||m.status!=='pending')throw Error('Ce match ne peut pas être lancé.');const players=[...m.teamA,...m.teamB];
 if(s.matches.some(x=>x.status==='playing'&&(x.court===m.court||[...x.teamA,...x.teamB].some(p=>players.includes(p)))))throw Error('Le terrain ou un joueur dispute déjà un autre match.');
 if(s.matches.some(x=>x.round<m.round&&x.status!=='completed'&&([...x.teamA,...x.teamB].some(p=>players.includes(p))||x.court===m.court)))throw Error('Terminez d’abord la rencontre précédente de ce terrain ou de ces joueurs.');m.status='playing';}
export function setScore(s,id,a,b){validateScore(a,b);const m=s.matches.find(x=>x.id===id);if(!m)throw Error('Match introuvable.');m.scoreA=a;m.scoreB=b;m.status='completed';}
export function ranking(s){const map=new Map(s.players.map(p=>[p.id,{id:p.id,nickname:p.nickname,matches:0,wins:0,losses:0,activeTurns:0,bench:0,bonus:0,scoredTotal:0,concededTotal:0,results:[]}]));
 // Historical bonus: +2 scored points per scheduled active round (bench included),
 // counted once per round and added after selecting the ten best match results.
 for(const r of rounds(s.matches)){const active=new Set([...r.bench,...r.matches.flatMap(m=>[...m.teamA,...m.teamB])]);for(const id of active){const row=map.get(id);if(row){row.activeTurns++;row.bonus+=2;if(r.bench.includes(id))row.bench++;}}}
 for(const m of s.matches.filter(m=>m.status==='completed')){for(const [team,forPts,against] of [[m.teamA,m.scoreA,m.scoreB],[m.teamB,m.scoreB,m.scoreA]])for(const id of team){const r=map.get(id);if(!r)continue;r.matches++;r.wins+=Number(forPts>against);r.losses+=Number(forPts<against);r.scoredTotal+=forPts;r.concededTotal+=against;r.results.push({points:forPts>against?2:1,scored:forPts,conceded:against,diff:forPts-against});}}
 const rows=[...map.values()];for(const r of rows){const best=[...r.results].sort((a,b)=>b.points-a.points||b.diff-a.diff||b.scored-a.scored).slice(0,10);r.counted=best.length;r.points=best.reduce((n,x)=>n+x.points,0);r.scored=best.reduce((n,x)=>n+x.scored,0)+r.bonus;r.conceded=best.reduce((n,x)=>n+x.conceded,0);r.diff=r.scored-r.conceded;r.rate=r.matches?Math.round(r.wins/r.matches*100):0;}
 rows.sort((a,b)=>b.points-a.points||b.diff-a.diff||b.scored-a.scored||a.nickname.localeCompare(b.nickname,'fr',{sensitivity:'base',numeric:true}));
 let rank=0;rows.forEach((r,i)=>{const prev=rows[i-1];if(!prev||r.points!==prev.points||r.diff!==prev.diff||r.scored!==prev.scored)rank=i+1;r.rank=rank;});return rows;}
export function validateState(s){if(s.event!==EVENT||!Array.isArray(s.players)||!Array.isArray(s.matches)||!s.settings||!Array.isArray(s.trash))throw Error('Ce fichier ne correspond pas à cet Americano.');const ids=new Set(),nicks=new Set();for(const p of s.players){if(!p.id||ids.has(p.id)||!p.nickname||nicks.has(p.nickname.toLocaleLowerCase('fr')))throw Error('Joueur ou surnom invalide / en double.');ids.add(p.id);nicks.add(p.nickname.toLocaleLowerCase('fr'));}
 for(const r of rounds(s.matches)){const playing=r.matches.flatMap(m=>[...m.teamA,...m.teamB]);if(new Set(playing).size!==playing.length||r.bench.some(id=>playing.includes(id)))throw Error('Un joueur apparaît plusieurs fois dans le même tour.');if(new Set(r.matches.map(m=>m.court)).size!==r.matches.length)throw Error('Deux matchs sur le même terrain.');for(const id of [...playing,...r.bench])if(!ids.has(id))throw Error('Un joueur du programme est introuvable.');}
 for(const m of s.matches)if(m.status==='completed')validateScore(m.scoreA,m.scoreB);return true;}
export function demoState(){const s=emptyState();s.players=['Mango','Ti Punch','Lagon','Soleil','Papaye','Colibri','Maracuja','Coco','Hibiscus','Awara','Touloulou','Wassaï'].map((nickname,i)=>({id:uid(),nickname,firstName:'Démo',lastName:String(i+1),active:true,paid:i%3===0,paymentMethod:i%3===0?'cash':'',source:'demo'}));generateInitial(s);for(const m of s.matches.filter(m=>m.round===1))setScore(s,m.id,8,4);return s;}
