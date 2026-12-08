'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const MASTERY_THRESHOLDS='),end=source.indexOf('function masteryMoveKey(',start);
assert.ok(start>=0&&end>start);
const {attackMasteryProfile,masteryDamage,creditAttackMastery}=vm.runInNewContext(source.slice(start,end)+';({attackMasteryProfile,masteryDamage,creditAttackMastery})');
test('mastery tracks each attack, caps credits per target and only improves the matching move',()=>{
 const s={maxHp:100,attackMastery:{punch:4}},e={xp:20,max:150};
 assert.equal(masteryDamage(s,'punch',20),20);
 assert.equal(creditAttackMastery(s,e,'punch',10).rankUp,true);
 assert.equal(masteryDamage(s,'punch',20),21);assert.equal(masteryDamage(s,'kick',20),20);
 creditAttackMastery(s,e,'punch',10);creditAttackMastery(s,e,'punch',10);
 assert.equal(creditAttackMastery(s,e,'punch',10),null);assert.equal(s.attackMastery.punch,7);
 creditAttackMastery(s,e,'kick',10);assert.equal(s.attackMastery.kick,1);
 const restored=JSON.parse(JSON.stringify(s));assert.equal(attackMasteryProfile(restored,'punch').rank,2);
});
test('zero damage, invalid moves, trivial targets and replayed target credits cannot train',()=>{
 const s={maxHp:100};
 for(const e of [{xp:0,max:100},{xp:20,max:5},{xp:20,max:100,hatchling:true},{xp:20,max:100,passiveGrub:true}])assert.equal(creditAttackMastery(s,e,'punch',10),null);
 const e={xp:20,max:100};assert.equal(creditAttackMastery(s,e,null,10),null);assert.equal(creditAttackMastery(s,e,'punch',0),null);
 assert.equal(s.attackMastery,undefined);
 s.attackMastery={punch:50};assert.equal(creditAttackMastery(s,e,'punch',10),null);assert.equal(masteryDamage(s,'punch',20),24);
});
