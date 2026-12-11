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

test('safe-room recovery restores health and hunger but never resets the active healing cooldown',()=>{
 const from=source.indexOf('function restoreSafeCheckpoint()'),to=source.indexOf('function openDeath()',from);
 assert.ok(from>=0&&to>from);
 const before={...player(),hp:62,hunger:54,gold:11,hall:{index:0}};
 const now=200000,spent={...player(),hp:60};
 assert.ok(applyMinorHeal(spent,now-2000));
 const dead={...spent,hp:0,dead:true,hunger:2,gold:99};
 let stored,reloads=0,fail=false;
 const save={state:before,tiles:[],seen:[],entities:[]},snapshot=JSON.stringify(save);
 const notices=[];
 const context={state:dead,safeCheckpoint:save,minorHealRemaining,Date:{now:()=>now},
  canRestoreSafeCheckpoint:()=>true,readCampaign:JSON.parse,saveKey:'save',switchingCampaign:false,
  localStorage:{setItem:(k,raw)=>{assert.equal(k,'save');if(fail)throw Error('Storage unavailable');stored=JSON.parse(raw)}},
  location:{reload:()=>reloads++},notify:s=>notices.push(s)};
 const restore=vm.runInNewContext(source.slice(from,to)+';restoreSafeCheckpoint',context);
 fail=true;restore();assert.equal(stored,undefined);assert.equal(reloads,0);assert.match(notices.at(-1),/current save was retained/);
 fail=false;restore();assert.equal(reloads,1);
 assert.equal(stored.state.minorHealUntil,dead.minorHealUntil);
 assert.equal(stored.state.hp,62);assert.equal(stored.state.hunger,54);assert.equal(stored.state.gold,11);
 assert.equal(applyMinorHeal(stored.state,now+1000),null);
 assert.equal(applyMinorHeal(stored.state,dead.minorHealUntil).heal,10);
 assert.equal(JSON.stringify(save),snapshot);
});
