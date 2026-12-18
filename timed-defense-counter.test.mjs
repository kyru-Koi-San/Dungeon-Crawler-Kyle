import test from 'node:test';
import assert from 'node:assert/strict';
import {createCounterResolver} from './timed-defense-counter.mjs';
const valid={apply:true,counter:true};
test('counter uses 75 percent of resolved weapon damage',()=>assert.deepEqual(createCounterResolver()({attackToken:'a',mitigation:valid,weaponDamage:21}),{apply:true,damage:15}));
test('counter cannot repeat',()=>{const r=createCounterResolver(),a={attackToken:'a',mitigation:valid,weaponDamage:20};assert.equal(r(a).damage,15);assert.equal(r(a).apply,false)});
test('failed defense and dodge cannot counter',()=>{for(const mitigation of [{apply:true,counter:false},{apply:false,counter:true},null])assert.equal(createCounterResolver()({attackToken:'a',mitigation,weaponDamage:20}).apply,false)});
test('invalid weapon damage rejected',()=>assert.throws(()=>createCounterResolver()({attackToken:'a',mitigation:valid,weaponDamage:-1}),TypeError));
