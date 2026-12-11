import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
const card=source.slice(source.indexOf('function matchCard('),source.indexOf('function benchView('));
test('score exceptionnel : avertissement réservé à la gestion, scores identiques en public',()=>{
 const c=vm.createContext({inactivePlayers:()=>[],state:()=>({}),pname:id=>id,esc:x=>x,courtEmoji:()=>'',courtName:()=> 'Terrain',button:()=>'',localTime:()=>''});vm.runInContext(card+';this.card=matchCard;',c);
 const m={id:'match',court:1,round:1,status:'completed',teamA:['A','B'],teamB:['C','D'],scoreA:8,scoreB:4,scoreOverride:true};
 const publicCard=c.card(m,false),privateCard=c.card(m,true);
 assert(!publicCard.includes('hors format'));assert(privateCard.includes('hors format'));assert(publicCard.includes('>8</strong>'));assert(publicCard.includes('>4</strong>'));assert(!publicCard.includes('<br>'));
});
