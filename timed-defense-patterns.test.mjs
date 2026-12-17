import test from 'node:test';
import assert from 'node:assert/strict';
import {defensePattern} from './timed-defense-patterns.mjs';
test('fast species have shorter windups than heavy guardian',()=>assert.ok(defensePattern('rat').windupMs<defensePattern('stone-guardian').windupMs));
test('boss sequence repeats deterministically',()=>{assert.notEqual(defensePattern('boss',0).windupMs,defensePattern('boss',1).windupMs);assert.deepEqual(defensePattern('boss',0),defensePattern('boss',3))});
test('unknown species and prototype keys fall back',()=>{for(const key of ['unknown','constructor','__proto__',null])assert.equal(defensePattern(key).windupMs,600)});
test('invalid attack indices rejected',()=>{for(const i of [-1,NaN,1.5])assert.throws(()=>defensePattern('rat',i),TypeError)});
