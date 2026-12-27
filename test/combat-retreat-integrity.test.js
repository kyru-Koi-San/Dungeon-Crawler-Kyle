'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
function extractBlock(marker){
 const start=source.indexOf(marker);assert.ok(start>=0,'production block exists: '+marker);
 const open=source.indexOf('{',start);let depth=0;
 for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0)return source.slice(start,i+1)}
 throw new Error('unclosed production block: '+marker);
}
const strengthSource=source.slice(source.indexOf('const strikeCosts='),source.indexOf('function focusMana('))+';({strengthAfter,strengthCost})';
const strength=vm.runInNewContext(strengthSource);
const retreatBlock=extractBlock("if(action==='retreat')");
function runRetreat(enemy,{level=1,x=4,y=7,kind='ordinary'}={}){
 const calls=[];
 const context={action:'retreat',battle:{e:enemy},state:{level,x,y,retreatGrace:0},bossFight:{active:true},
  allyReaction:event=>calls.push(['ally',event]),clearMovement:()=>calls.push(['clear']),
  closeModal:()=>calls.push(['close']),caption:(...args)=>calls.push(['caption',...args]),
  persistCampaign:()=>calls.push(['persist']),render:()=>calls.push(['render']),
  territoryProfile:()=>({kind})};
 vm.runInNewContext('(function(){'+retreatBlock+'})()',context);
 return {calls,state:context.state,bossFight:context.bossFight,enemy};
}
test('retreat remains available at zero Strength and consumes no Strength',()=>{
 assert.equal(strength.strengthAfter(0,'retreat'),0);
 assert.equal(strength.strengthCost('retreat'),0);
});
test('ordinary weak enemy permits escape without pursuit and grants two ticks of grace',()=>{
 const r=runRetreat({name:'Tunnel goblin',atk:2});
 assert.equal(r.enemy.pursuit,0);assert.equal(r.enemy.avoid,8);
 assert.equal(r.enemy.lastSeen,undefined);assert.equal(r.state.retreatGrace,2);
 assert.equal(r.bossFight,null);
 assert.deepEqual(r.calls.map(c=>c[0]),['ally','clear','close','caption','persist','render']);
 assert.match(r.calls.find(c=>c[0]==='caption')[2],/slipped away/);
});
test('strong ordinary enemy starts delayed pursuit and remembers the crawler location',()=>{
 const r=runRetreat({name:'Armored brute',atk:3},{level:1,x:9,y:12});
 assert.equal(r.enemy.pursuit,10);assert.equal(r.enemy.pursuitDelay,1.5);
 assert.equal(r.enemy.avoid,0);assert.deepEqual({...r.enemy.lastSeen},{x:9,y:12,left:3});
 assert.match(r.calls.find(c=>c[0]==='caption')[2],/chasing you/);
});
test('paid hunter pursuit retains the longer six-tile search window',()=>{
 const r=runRetreat({name:'Veyr hunter',atk:9},{level:2,x:3,y:5,kind:'hunter'});
 assert.deepEqual({...r.enemy.lastSeen},{x:3,y:5,left:6});
});
test('guardian retreat is rejected without mutating combat or producing side effects',()=>{
 const enemy={name:'Guardian',atk:99,boss:true,pursuit:4};
 const r=runRetreat(enemy);
 assert.equal(r.bossFight.active,true);assert.equal(r.state.retreatGrace,0);
 assert.equal(enemy.pursuit,4);assert.deepEqual(r.calls,[]);
});
