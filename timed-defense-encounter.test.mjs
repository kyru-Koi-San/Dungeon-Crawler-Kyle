import test from 'node:test';
import assert from 'node:assert/strict';
import {canTimeDefense,createEncounterDefense} from './timed-defense-encounter.mjs';
import {beginDefense,resolveDefense} from './timed-defense.mjs';
const context={intent:'QUICK BITE'};
test('ordinary solo attack eligible',()=>assert.equal(canTimeDefense(context),true));
test('unsupported encounter types excluded',()=>{for(const override of [{multiplayer:true},{guardian:true},{reinforcements:1},{guard:true},{intent:'VENOM BITE'},{intent:'DEFENSIVE STANCE'}])assert.equal(canTimeDefense({...context,...override}),false)});
test('excluded encounter retains direct damage despite successful dodge',()=>{const defense=resolveDefense(beginDefense({token:'a',mode:'dodge',opensAt:1,closesAt:10}),{token:'a',now:5});assert.equal(createEncounterDefense()({context:{...context,multiplayer:true},attackToken:'a',defense,directDamage:12}).damage,12);assert.equal(createEncounterDefense()({context,attackToken:'a',defense,directDamage:12}).damage,0)});
