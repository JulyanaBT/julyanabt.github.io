import test from 'node:test';import assert from 'node:assert/strict';
import {emptyState,generateInitial,generateNext,setScore,rounds,validateState,swapComposition,buildRound,history} from '../assets/americano.js';
function fixture(n=20){const s=emptyState();s.players=Array.from({length:n},(_,i)=>({id:'s'+i,nickname:i===0?'Perruchette':i===1?'Qs':'Joueur '+i,active:true,paid:false,paymentMethod:'',firstName:'Test',lastName:String(i)}));return s;}
test('100 tours : Perruchette et Qs alternent sans jamais partager un tour, banc cohérent',()=>{
 const s=fixture();let seed=73;const rng=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};generateInitial(s,rng);
 while(rounds(s.matches).length<100){for(const m of s.matches.filter(m=>m.status==='pending'))setScore(s,m.id,12,8);generateNext(s,rng);}
 for(const r of rounds(s.matches)){const playing=r.matches.flatMap(m=>[...m.teamA,...m.teamB]);assert(!(playing.includes('s0')&&playing.includes('s1')));assert.equal(playing.length,8);assert.equal(r.bench.length,12);assert.equal(new Set([...playing,...r.bench]).size,20);validateState({...s,matches:r.matches});}
 const stats=history(s.players,s.matches).stats;assert(stats.get('s0').played>0&&stats.get('s1').played>0);assert(Math.abs(stats.get('s0').played-stats.get('s1').played)<=1);
});
test('effectifs limités : un terrain avec huit actifs, deux avec neuf, refus avec seulement quatre dont le couple',()=>{
 assert.equal(buildRound(fixture(8),1).length,1);assert.equal(buildRound(fixture(9),1).length,2);assert.throws(()=>buildRound(fixture(4),1),/compatibles/);
 const s=fixture(8);s.players[1].active=false;assert.equal(buildRound(s,1).length,1);assert(s.players[0].active);
});
test('échange du banc refusé si les deux jouent sur des terrains différents, sans modification partielle',()=>{
 const s=fixture(10);s.matches=[{id:'m1',round:1,court:1,teamA:['s0','s2'],teamB:['s3','s4'],bench:['s1','s9'],status:'pending',scoreA:null,scoreB:null},{id:'m2',round:1,court:2,teamA:['s5','s6'],teamB:['s7','s8'],bench:['s1','s9'],status:'pending',scoreA:null,scoreB:null}];const before=JSON.stringify(s);assert.throws(()=>swapComposition(s,'m2',['s1','s6','s7','s8']),/même tour/);assert.equal(JSON.stringify(s),before);
 swapComposition(s,'m1',['s1','s2','s3','s4']);validateState(s);assert(s.matches[0].bench.includes('s0'));
});
test('la contrainte suit les identifiants réels même après modification des surnoms',()=>{
 const s=fixture(9);s.players[0].id='6d9028f1-a9fb-412e-9982-83e80142ae8a';s.players[0].nickname='Nouveau A';s.players[1].id='05d1af7c-a349-4b8a-a297-ab479c56bc54';s.players[1].nickname='Nouveau B';generateInitial(s);for(const r of rounds(s.matches)){const ids=r.matches.flatMap(m=>[...m.teamA,...m.teamB]);assert(!(ids.includes(s.players[0].id)&&ids.includes(s.players[1].id)));}
});

test('équité sur 100 tours : mêmes quotas pour le couple et les autres quand la capacité le permet',()=>{
 for(const n of [8,16,17,20,24,40])for(let seed=1;seed<=5;seed++){
  const s=fixture(n);let x=seed;const rng=()=>{x=(1664525*x+1013904223)>>>0;return x/2**32;};
  for(let turn=1;turn<=100;turn++){const matches=buildRound(s,turn,rng);s.matches.push(...matches);for(const m of matches)setScore(s,m.id,12,8);const counts=[...history(s.players,s.matches).stats.values()].map(p=>p.played);assert(Math.max(...counts)-Math.min(...counts)<=1,'n='+n+' tour='+turn);}
  const counts=[...history(s.players,s.matches).stats.values()].map(p=>p.played);if([8,16,20,40].includes(n))assert.equal(new Set(counts).size,1,'quota final n='+n);
 }
});
test('petit effectif : limite de cinquante tours pour chacun sans présence simultanée',()=>{
 const s=fixture(12);for(let turn=1;turn<=100;turn++){const matches=buildRound(s,turn);s.matches.push(...matches);for(const m of matches)setScore(s,m.id,12,8);}
 const stats=history(s.players,s.matches).stats;assert.equal(stats.get('s0').played,50);assert.equal(stats.get('s1').played,50);assert(s.players.slice(2).every(p=>stats.get(p.id).played===70));
});
