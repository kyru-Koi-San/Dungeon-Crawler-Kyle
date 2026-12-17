import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefenseController} from './timed-defense-controller.mjs';
function setup(mode='dodge'){let now=0;const c=createDefenseController(()=>now);c.start({token:'a',mode});return {c,at:n=>{now=n}}}
test('windup and dodge boundaries',()=>{const {c,at}=setup();assert.equal(c.snapshot().phase,'windup');at(600);assert.equal(c.snapshot().phase,'ready');at(900);assert.equal(c.respond('a').outcome,'dodge');assert.equal(c.respond('a').outcome,'ignored')});
test('parry expires after shorter window',()=>{const {c,at}=setup('parry');at(751);assert.equal(c.snapshot().phase,'expired');assert.equal(c.expire().outcome,'late');assert.equal(c.expire(),null)});
test('stale token cannot consume current attack',()=>{const {c,at}=setup();at(650);assert.equal(c.respond('old').outcome,'ignored');assert.equal(c.respond('a').outcome,'dodge')});
test('overlap rejected; cancellation permits next attack',()=>{const {c}=setup();assert.throws(()=>c.start({token:'b',mode:'parry'}));assert.equal(c.cancel('a').outcome,'cancelled');assert.equal(c.start({token:'b',mode:'parry'}).token,'b')});

test('species profile controls actual timing window',()=>{const c=createDefenseController(()=>0);const w=c.start({token:'rat',mode:'dodge',species:'rat',attackIndex:1});assert.equal(w.opensAt,520);assert.equal(w.closesAt,820)});
test('explicit windup override remains supported',()=>{const c=createDefenseController(()=>0);const w=c.start({token:'boss',mode:'parry',species:'boss',windupMs:800});assert.equal(w.opensAt,800);assert.equal(w.closesAt,950)});
