'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function extract(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+1);
 assert.ok(a>=0&&b>a);
 return source.slice(a,b);
}
const healSource=extract('const MINOR_HEAL_COOLDOWN=','function updateMinorHealControls(');
const receiptSource=extract('function receivePartyRound(','function partyActionControls(');
const player=()=>({chapter:'mine',guildTrained:true,hp:60,maxHp:100,mp:10,maxMp:35,dead:false,wounds:{bleed:true,poison:true}});
function fixture(saved=player()){
 let writes=0,fail=false,stored=null,acks=[],effects=[],deaths=0;
 const ctx={state:saved,partyGuest:()=>true,fieldActionBlocked:()=>false,partyEncounter:{roundId:'a'.repeat(32)},
  Date:{now:()=>100000},writeCampaign(){writes++;if(fail)throw Error('Storage unavailable');stored=JSON.parse(JSON.stringify(ctx.state));},
  render(){},updateMinorHealControls(){},notify(){},openDeath(){deaths++;},
  window:{DCKNet:{ackRound:(...a)=>acks.push(a)},dungeonActionEffect:v=>effects.push(v)}};
 const api=vm.runInNewContext(healSource+receiptSource+';({castFieldMinorHeal,receivePartyRound})',ctx);
 return {ctx,api,acks,effects,get writes(){return writes},get stored(){return stored},get deaths(){return deaths},set fail(v){fail=v}};
}
test('guest cannot bypass shared turn by field healing, but can cast outside the encounter once',()=>{
 const f=fixture();
 f.api.castFieldMinorHeal();
 assert.equal(f.ctx.state.hp,60);assert.equal(f.ctx.state.minorHealUntil,undefined);
 assert.equal(f.writes,0);assert.equal(f.effects.length,0);
 f.ctx.partyEncounter=null;
 f.api.castFieldMinorHeal();
 assert.equal(f.stored.hp,70);assert.equal(f.stored.minorHealUntil,280000);
 assert.equal(f.stored.wounds.bleed,undefined);assert.equal(f.stored.wounds.poison,true);
 f.api.castFieldMinorHeal();assert.equal(f.writes,1);assert.equal(f.ctx.state.hp,70);
 const restored=fixture(f.stored);restored.ctx.partyEncounter=null;
 restored.api.castFieldMinorHeal();assert.equal(restored.writes,0);assert.equal(restored.ctx.state.hp,70);
});
const round={roundId:'b'.repeat(32),turn:2,heal:30,damage:8,mana:-4};
test('guest round receipt prevents repeated healing or mana debit after reconnect',()=>{
 const f=fixture();
 assert.equal(f.api.receivePartyRound(round),true);
 assert.equal(f.stored.hp,82);assert.equal(f.stored.mp,6);
 assert.equal(f.acks.length,1);
 assert.equal(f.api.receivePartyRound(round),true);
 assert.equal(f.writes,1);assert.equal(f.ctx.state.hp,82);assert.equal(f.ctx.state.mp,6);
 const restored=fixture(f.stored);
 assert.equal(restored.api.receivePartyRound(round),true);
 assert.equal(restored.writes,0);assert.equal(restored.acks.length,1);
 assert.equal(restored.ctx.state.hp,82);assert.equal(restored.ctx.state.mp,6);
});
test('failed round save rolls back healing, damage, mana and receipt without acknowledging',()=>{
 const f=fixture();f.fail=true;
 assert.equal(f.api.receivePartyRound(round),false);
 assert.equal(f.ctx.state.hp,60);assert.equal(f.ctx.state.mp,10);
 assert.equal(f.ctx.state.partyRoundReceipts.length,0);assert.equal(f.acks.length,0);
 f.fail=false;
 assert.equal(f.api.receivePartyRound(round),true);
 assert.equal(f.stored.hp,82);assert.equal(f.stored.mp,6);
 assert.equal(f.stored.partyRoundReceipts.length,1);assert.equal(f.acks.length,1);
});
