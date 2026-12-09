'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const MINOR_HEAL_COOLDOWN='),end=source.indexOf('function minorHealLabel(',start);
assert.ok(start>=0&&end>start);
const {minorHealRemaining,minorHealEligible,applyMinorHeal}=vm.runInNewContext(source.slice(start,end)+';({minorHealRemaining,minorHealEligible,applyMinorHeal})');
const player=()=>({chapter:'mine',guildTrained:true,hp:60,maxHp:100,mp:0,wounds:{bleed:true,poison:true,sick:true,fracture:true}});
test('minor healing treats bleeding only, restores ten percent and uses exactly 180 seconds',()=>{
 const s=player(),now=100000;const r=applyMinorHeal(s,now);
 assert.equal(r.heal,10);assert.equal(r.cleared,true);assert.equal(s.hp,70);assert.equal(s.mp,0);assert.equal(s.wounds.bleed,undefined);
 for(const ailment of ['poison','sick','fracture'])assert.equal(s.wounds[ailment],true);
 assert.equal(s.minorHealUntil,280000);assert.equal(minorHealRemaining(s,now),180000);
 assert.equal(applyMinorHeal(s,279999),null);assert.equal(s.hp,70);
 const restored=JSON.parse(JSON.stringify(s));assert.equal(applyMinorHeal(restored,280000).heal,10);
 assert.equal(restored.hp,80);
});
test('minor healing has no cost for invalid casts and never revives or bypasses induction',()=>{
 for(const patch of [{chapter:'surface'},{guildTrained:false},{hp:0},{dead:true},{campaignWon:true},{hp:100,wounds:{poison:true}}]){
  const s={...player(),...patch};assert.equal(applyMinorHeal(s,1),null);assert.equal(s.minorHealUntil,undefined);
 }
 const s={...player(),hp:100};assert.equal(applyMinorHeal(s,1).heal,0);assert.equal(s.wounds.bleed,undefined);
 const t={...player(),hp:99};assert.equal(applyMinorHeal(t,1).heal,1);assert.equal(t.hp,100);
});
