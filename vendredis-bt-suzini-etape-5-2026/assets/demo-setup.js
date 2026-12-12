import {emptyState,uid,buildRound,setScore,validateState} from './americano.js?v=20261212-e5-35';
export const DEMO_SETUP_KEY='americano-e5-demo-setup-v1';
export function demoSetup(storage){try{return JSON.parse(storage.getItem(DEMO_SETUP_KEY))||{participants:20,played:0};}catch{return {participants:20,played:0};}}
export function createDemo({participants,played},rng=Math.random){
 if(!Number.isInteger(participants)||participants<0||participants>200)throw Error('Choisissez entre 0 et 200 participants.');
 if(!Number.isInteger(played)||played<0||played>100)throw Error('Choisissez entre 0 et 100 tours déjà joués.');
 if(played&&participants<4)throw Error('Il faut au moins 4 participants pour simuler des tours déjà joués.');
 const s=emptyState(),names=['Mango','Ti Punch','Lagon','Soleil','Papaye','Colibri','Maracuja','Coco','Hibiscus','Awara','Touloulou','Wassaï','Bambou','Corail','Ibis','Piment','Litchi','Sable','Vanille','Ylang'];
 s.players=Array.from({length:participants},(_,i)=>({id:uid(),nickname:names[i%names.length]+(i>=names.length?' '+(Math.floor(i/names.length)+1):''),firstName:'Démo',lastName:String(i+1),active:true,paid:i%3===0,paymentMethod:i%3===0?'cash':'',source:'demo'}));
 for(let round=1;round<=played;round++){
  const matches=buildRound(s,round,rng);s.matches.push(...matches);
  for(const m of matches){const losing=Math.floor(rng()*11),winner=rng()<.5;setScore(s,m.id,winner?12:losing,winner?losing:12);}
 }
 s.demoSetup={participants,played};validateState(s);return s;
}

