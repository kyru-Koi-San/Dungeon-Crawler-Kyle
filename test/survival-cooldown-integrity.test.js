'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');

function extractFunction(name){
 const marker='function '+name+'(';
 const start=source.indexOf(marker);
 assert.ok(start>=0,'production helper '+name+' exists');
 const open=source.indexOf('{',start);
 let depth=0,quote=null,escape=false;
 for(let i=open;i<source.length;i++){
  const c=source[i];
  if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote=null;continue}
  if(c==='"'||c==="'"||c==='\x60'){quote=c;continue}
  if(c==='{')depth++;
  if(c==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error('unterminated production helper '+name);
}
const names=['hungerAmount','advanceHunger','refillHunger','canEatMeal','consumeRation','staminaAmount','updateStamina','canSprint','minorHealRemaining','minorHealEligible','applyMinorHeal'];
const helpers='const MINOR_HEAL_COOLDOWN=180000;\n'+names.map(extractFunction).join('\n');
function api(){
 const context={};
 vm.runInNewContext(helpers+';globalThis.api={hungerAmount,advanceHunger,refillHunger,consumeRation,staminaAmount,updateStamina,canSprint,minorHealRemaining,minorHealEligible,applyMinorHeal}',context);
 return context.api;
}
test('hunger advances deterministically by one point per sixty active seconds',()=>{
 const a=api(),s={hunger:100};
 for(let i=0;i<60;i++)a.advanceHunger(s,1);
 assert.ok(Math.abs(s.hunger-99)<1e-9,`hunger was ${s.hunger}`);
 assert.equal(a.advanceHunger(s,1),false);
});
test('hunger clamps at zero and ignores negative, non-finite or oversized frame deltas safely',()=>{
 const a=api(),s={hunger:0.01};
 a.advanceHunger(s,-5);assert.equal(s.hunger,0.01);
 a.advanceHunger(s,Infinity);assert.equal(s.hunger,0.01);
 a.advanceHunger(s,5);assert.equal(s.hunger,0);
});
test('ration consumes exactly one stack item and applies bounded healing and fullness',()=>{
 const a=api(),s={hp:40,maxHp:50,hunger:10,dead:false},item={id:'food',qty:2};
 const result=a.consumeRation(s,item);
 assert.equal(result.heal,10);assert.equal(result.fullness,25);
 assert.equal(s.hp,50);assert.equal(s.hunger,35);assert.equal(item.qty,1);
});
test('ration cannot be consumed when dead, missing or fully fed and healed',()=>{
 const a=api(),item={id:'food',qty:1};
 assert.equal(a.consumeRation({hp:1,maxHp:50,hunger:0,dead:true},item),null);
 assert.equal(a.consumeRation({hp:50,maxHp:50,hunger:100,dead:false},item),null);
 assert.equal(item.qty,1);
});
test('sprinting drains stamina and walking restores it without exceeding bounds',()=>{
 const a=api(),s={stamina:50};
 a.updateStamina(s,true,.1);assert.equal(s.stamina,48.2);
 a.updateStamina(s,false,.1);assert.ok(Math.abs(s.stamina-49.4)<1e-9,`stamina was ${s.stamina}`);
 s.stamina=99.5;a.updateStamina(s,false,.1);assert.equal(s.stamina,100);
});
test('exhaustion persists until the recovery threshold is reached',()=>{
 const a=api(),s={stamina:1,runExhausted:false};
 a.updateStamina(s,true,.1);assert.equal(s.stamina,0);assert.equal(s.runExhausted,true);assert.equal(a.canSprint(s),false);
 s.stamina=23.7;a.updateStamina(s,false,.1);assert.ok(Math.abs(s.stamina-24.9)<1e-9);assert.equal(s.runExhausted,true);
 a.updateStamina(s,false,.1);assert.ok(Math.abs(s.stamina-26.1)<1e-9);assert.equal(s.runExhausted,false);assert.equal(a.canSprint(s),true);
});
test('Minor Heal applies once and blocks reuse until the full three-minute deadline',()=>{
 const a=api(),s={chapter:'mine',guildTrained:true,dead:false,campaignWon:false,hp:50,maxHp:100,wounds:{bleed:true}};
 const first=a.applyMinorHeal(s,1000);
 assert.deepEqual(JSON.parse(JSON.stringify(first)),{heal:10,cleared:true});
 assert.equal(s.hp,60);assert.equal(s.wounds.bleed,undefined);assert.equal(s.minorHealUntil,181000);
 assert.equal(a.minorHealRemaining(s,1000),180000);
 assert.equal(a.applyMinorHeal(s,180999),null);
 assert.equal(a.minorHealEligible(s,181000),true);
});
test('Minor Heal rejects ineligible campaign states and cannot heal a dead crawler',()=>{
 const a=api();
 for(const patch of [{chapter:'surface'},{guildTrained:false},{dead:true},{campaignWon:true},{hp:0}]){
  const s={chapter:'mine',guildTrained:true,dead:false,campaignWon:false,hp:50,maxHp:100,...patch};
  assert.equal(a.applyMinorHeal(s,5000),null);
  assert.equal(s.minorHealUntil,undefined);
 }
});
test('remaining cooldown is bounded and expired cooldowns become available exactly at deadline',()=>{
 const a=api(),s={minorHealUntil:200000};
 assert.equal(a.minorHealRemaining(s,10000),180000);
 assert.equal(a.minorHealRemaining(s,199999),1);
 assert.equal(a.minorHealRemaining(s,200000),0);
});
