'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const rules=vm.runInNewContext(source.slice(source.indexOf('const strikeCosts='),source.indexOf('function encounterScreen('))+
 ';({strengthAfter,criticalStrike,mobRemark,hitsWeakPoint,strengthCost})');
test('05.14 attack costs rise for powerful attacks and never allow negative Strength',()=>{
 for(const [a,b] of [['punch','kick'],['stab','cut'],['slash','thrust'],['smash','overhead'],['quickshot','aimedshot']]){
  assert.ok(rules.strengthCost(b)>rules.strengthCost(a));
  assert.equal(rules.strengthAfter(rules.strengthCost(a),a),0);
  assert.equal(rules.strengthAfter(rules.strengthCost(a),b),null);
 }
 assert.equal(rules.strengthAfter(undefined,'punch'),88);
 assert.equal(rules.strengthAfter(0,'guard'),45);
 assert.equal(rules.strengthAfter(95,'focus'),100);
});
test('05.15 each target has its own vulnerable moves and only matching hits get a multiplier',()=>{
 for(const [sprite,move] of [['sewer-rat','stomp'],['goblin','kick'],['archer','punch']]){
  for(const id of ['punch','kick','stomp'])assert.equal(rules.criticalStrike(12,{sprite},id),move===id?18:12);
  assert.equal(rules.criticalStrike(0,{sprite},move),0);
 }
 assert.equal(rules.criticalStrike(14,{sprite:'skeleton'},'bell'),21);
 assert.equal(rules.criticalStrike(14,{sprite:'goblin'},'bell'),14);
});
test('06.15 mob reactions change with injury, play dramatic lines once and leave guardians alone',()=>{
 const enemy={sprite:'goblin',hp:100,max:100};
 assert.match(rules.mobRemark(enemy,1,false),/shift/);
 assert.match(rules.mobRemark(enemy,2,true),/spot/);
 enemy.hp=20;
 assert.match(rules.mobRemark(enemy,3,false),/mushrooms/);
 assert.equal(rules.mobRemark(enemy,4,false),null);
 assert.equal(rules.mobRemark({...enemy,boss:true},1,false),null);
});
