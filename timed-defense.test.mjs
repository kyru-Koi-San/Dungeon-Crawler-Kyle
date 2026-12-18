import test from 'node:test';
import assert from 'node:assert/strict';
import {beginDefense,resolveDefense} from './timed-defense.mjs';
const make=(mode='dodge')=>beginDefense({token:'turn1',opensAt:100,closesAt:400,mode});
for(const [now,outcome] of [[99,'early'],[100,'dodge'],[250,'dodge'],[400,'dodge'],[401,'late']]){
 test('dodge at '+now,()=>{const r=resolveDefense(make(),{token:'turn1',now});assert.equal(r.outcome,outcome);assert.equal(r.counter,false);assert.equal(r.window.resolved,true)});
}
test('parry grants one counter',()=>{const r=resolveDefense(make('parry'),{token:'turn1',now:200});assert.equal(r.counter,true);assert.equal(resolveDefense(r.window,{token:'turn1',now:201}).counter,false)});
test('stale and invalid inputs preserve opportunity',()=>{const w=make();for(const input of [{token:'old',now:200},{token:'turn1',now:NaN}]){const r=resolveDefense(w,input);assert.equal(r.outcome,'ignored');assert.equal(r.window,w)}});
test('cancel consumes opportunity without counter',()=>{const r=resolveDefense(make('parry'),{token:'turn1',now:200,cancel:true});assert.equal(r.outcome,'cancelled');assert.equal(r.counter,false);assert.equal(resolveDefense(r.window,{token:'turn1',now:200}).outcome,'ignored')});
test('invalid windows rejected',()=>{assert.throws(()=>beginDefense({token:'x',opensAt:400,closesAt:100,mode:'dodge'}),TypeError)});
