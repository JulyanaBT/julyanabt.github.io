import test from 'node:test';import assert from 'node:assert/strict';
import {createDemo} from '../assets/demo-setup.js';
import {ranking,generateNext,generateInitial,validateState} from '../assets/americano.js';
test('départ à zéro : nombre choisi de participants, sans match ni résultat',()=>{
 for(const participants of [0,3,20,40]){const s=createDemo({participants,played:0});assert.equal(s.players.length,participants);assert.equal(s.matches.length,0);assert(ranking(s).every(p=>p.matches===0&&p.points===0));if(participants>=4){generateInitial(s);validateState(s);}}
});
test('tours joués configurables : exactement N tours terminés, scores valides et suite possible',()=>{
 for(const participants of [4,7,8,40]){const s=createDemo({participants,played:5});assert.equal(s.players.length,participants);assert.equal(new Set(s.matches.map(m=>m.round)).size,5);assert.equal(s.matches.length,participants<8?5:10);assert(s.matches.every(m=>m.status==='completed'));assert.equal(ranking(s).reduce((n,p)=>n+p.matches,0),s.matches.length*4);generateNext(s);assert.equal(Math.max(...s.matches.map(m=>m.round)),6);validateState(s);}
});
test('recommencer ne reprend aucun ajout, paiement ou résultat de l’ancien essai',()=>{
 const setup={participants:12,played:2},a=createDemo(setup);a.players[0].nickname='Essai changé';a.players.push({id:'extra',nickname:'Ajout'});const b=createDemo({...setup,played:0});assert.equal(b.players.length,12);assert.equal(b.matches.length,0);assert(!b.players.some(p=>p.nickname==='Essai changé'||p.id==='extra'));assert(!b.players.some(p=>a.players.some(q=>q.id===p.id)));
});
test('les paramètres invalides sont refusés avant toute création',()=>{
 for(const c of [{participants:3,played:1},{participants:-1,played:0},{participants:201,played:0},{participants:8,played:101},{participants:8,played:1.5}])assert.throws(()=>createDemo(c));
});
