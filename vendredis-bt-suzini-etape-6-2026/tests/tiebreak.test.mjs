import test from 'node:test';
import assert from 'node:assert/strict';
import {validateScore} from '../assets/americano.js';
test('tie-break : premier à 12, puis prolongation avec deux points d’écart',()=>{
 for(const [a,b] of [[12,0],[12,4],[12,10],[13,11],[14,12],[20,18],[99,97],[100,98]]){assert.doesNotThrow(()=>validateScore(a,b));assert.doesNotThrow(()=>validateScore(b,a));}
 for(const [a,b] of [[8,4],[7,5],[11,0],[11,9],[12,11],[12,12],[13,10],[14,11],[15,10],[100,99],[-1,12],[12.5,10]]){assert.throws(()=>validateScore(a,b));assert.throws(()=>validateScore(b,a));}
});
