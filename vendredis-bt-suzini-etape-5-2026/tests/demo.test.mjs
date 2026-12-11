import test from 'node:test';
import assert from 'node:assert/strict';
import {guardDemoApi,readDemo,writeDemo,clearDemo} from '../assets/demo-session.js';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('démo : toutes les écritures distantes et rapprochements sont bloqués',async()=>{
 let active=true;const calls=[];const remote={call:async(...a)=>calls.push(a),mail:async(...a)=>calls.push(a)};const api=guardDemoApi(remote,()=>active);
 for(const action of ['save','register','reset','maintenance','controls','restore','set_password','checkpoint'])await assert.rejects(api.call(action),/Mode démo/);
 await assert.rejects(api.mail('assign'),/démo/);assert.equal(calls.length,0);
 await api.call('read',{manage:true});assert.equal(calls.length,1);
 active=false;await api.call('register',{firstName:'Visiteur'});await api.call('save');await api.mail('sync');assert.equal(calls.length,4);
});
test('démo : stockage séparé par onglet, persistant à la navigation et effaçable sans donnée réelle',()=>{
 const manager=storage(),visitor=storage();const real={players:[{id:'real',paid:true}],matches:[]};const demo=structuredClone(real);writeDemo(manager,demo);demo.players[0].paid=false;writeDemo(manager,demo);
 assert.equal(readDemo(manager).players[0].paid,false);assert.equal(real.players[0].paid,true);assert.equal(readDemo(visitor),null);
 clearDemo(manager);assert.equal(readDemo(manager),null);assert.equal(real.players.length,1);
});
