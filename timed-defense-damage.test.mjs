import test from 'node:test';
import assert from 'node:assert/strict';
import {beginDefense,resolveDefense} from './timed-defense.mjs';
import {createDefenseDamageResolver} from './timed-defense-damage.mjs';
const defense=(mode,now=150,token='a')=>resolveDefense(beginDefense({token,mode,opensAt:100,closesAt:200}),{token,now});
for(const mode of ['dodge','parry'])test(mode+' prevents direct damage',()=>assert.deepEqual(createDefenseDamageResolver()({attackToken:'a',directDamage:20,defense:defense(mode)}),{apply:true,damage:0,counter:mode==='parry'}));
test('late or stale defense preserves damage',()=>{for(const d of [defense('parry',201),defense('dodge',150,'old')])assert.equal(createDefenseDamageResolver()({attackToken:'a',directDamage:20,defense:d}).damage,20)});
test('duplicate attack cannot apply damage or counter again',()=>{const r=createDefenseDamageResolver(),a={attackToken:'a',directDamage:20,defense:defense('parry')};assert.equal(r(a).counter,true);assert.deepEqual(r(a),{apply:false,damage:0,counter:false})});
test('non damaging attack cannot grant counter',()=>assert.equal(createDefenseDamageResolver()({attackToken:'a',directDamage:0,damaging:false,defense:defense('parry')}).counter,false));
