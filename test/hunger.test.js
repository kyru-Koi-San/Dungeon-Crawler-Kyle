'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function hungerAmount('),end=source.indexOf('function staminaAmount(',start);
assert.ok(start>=0&&end>start);
const {hungerAmount,advanceHunger,refillHunger,consumeRation,canEatMeal}=vm.runInNewContext(source.slice(start,end)+';({hungerAmount,advanceHunger,refillHunger,consumeRation,canEatMeal})');
test('hunger is bounded, migrates old saves, drains one point per active minute, and rejects offline jumps',()=>{
 const s={};assert.equal(hungerAmount(s),100);
 for(let i=0;i<60;i++)advanceHunger(s,1);
 assert.ok(Math.abs(s.hunger-99)<1e-8);
 const before=s.hunger;advanceHunger(s,3600);assert.ok(Math.abs(before-s.hunger-1/60)<1e-8);
 advanceHunger(s,-10);advanceHunger(s,NaN);assert.ok(Math.abs(before-s.hunger-1/60)<1e-8);
 assert.equal(hungerAmount({hunger:-50}),0);assert.equal(hungerAmount({hunger:150}),100);
 s.hunger=.001;advanceHunger(s,1);assert.equal(s.hunger,0);
 s.hunger=25.001;assert.equal(advanceHunger(s,1),true);assert.equal(advanceHunger(s,1),false);
 refillHunger(s,200);assert.equal(s.hunger,100);
});
test('rations preserve health healing and consume exactly one only when useful',()=>{
 const s={hp:100,maxHp:100,hunger:40},food={id:'food',qty:2};
 let r=consumeRation(s,food);assert.equal(r.heal,0);assert.equal(s.hunger,65);assert.equal(food.qty,1);
 s.hp=80;s.wounds={sick:true};r=consumeRation(s,food);assert.equal(r.heal,7);assert.equal(s.hp,87);assert.equal(s.hunger,90);assert.equal(food.qty,0);
 assert.equal(consumeRation(s,food),null);s.hp=100;s.hunger=100;food.qty=1;
 assert.equal(canEatMeal(s),false);assert.equal(consumeRation(s,food),null);assert.equal(food.qty,1);
 s.hunger=10;s.dead=true;assert.equal(consumeRation(s,food),null);assert.equal(food.qty,1);
});
