'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');

function sourceBetween(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start);
 return source.slice(start,end);
}

function harness(state){
 const buttons={},rewards=[],saves=[];
 const context={
  $,state,
  awardBox: tier=>rewards.push(tier),
  persistCampaign: ()=>saves.push(JSON.parse(JSON.stringify(state))),
  showModal(){},closeModal(){},render(){},caption(){},setPetTile(){},orphanedPet:()=>false,
 };
 function $(selector){return buttons[selector]??={};}
 const api=vm.runInNewContext(
  sourceBetween('const animalNames=','function placeAnimal(')+
  sourceBetween('function meetAnimal(','function petTrailScene(')+
  sourceBetween('function petProgressMarkup(','function companionMenu(')+
  ';({meetAnimal,petVictory,petProgressMarkup})',context);
 return {api,buttons,rewards,saves};
}

test('a consumed stray encounter cannot award its Pet box twice',()=>{
 const state={wildAnimal:{species:'dog',x:2,y:3}};
 const {api,buttons,rewards,saves}=harness(state);
 api.meetAnimal();
 const adopt=buttons['#befriend'].onclick;
 adopt();
 adopt();
 assert.deepEqual(rewards,['Pet']);
 assert.equal(saves.length,1);
 assert.equal(saves[0].pet.species,'dog');
 assert.equal(saves[0].wildAnimal,null);

 state.wildAnimal={species:'cat',x:4,y:5};
 api.meetAnimal();
 adopt();
 assert.equal(state.wildAnimal.species,'cat');
 buttons['#befriend'].onclick();
 assert.deepEqual(rewards,['Pet','Pet']);
 assert.equal(state.pet.species,'dog');
});

test('pet progress tracks the fifth win and stops at the level cap',()=>{
 const pet={crawler:true,level:1,wins:0},state={pet};
 const {api,rewards}=harness(state);
 assert.match(api.petProgressMarkup(pet),/5 victories to next level/);
 for(let i=0;i<4;i++)api.petVictory();
 assert.equal(pet.level,1);
 assert.match(api.petProgressMarkup(pet),/1 victory to next level/);
 assert.match(api.petProgressMarkup(pet),/value="4" max="5"/);
 api.petVictory();
 assert.equal(pet.level,2);
 assert.deepEqual(rewards,['Pet']);
 assert.match(api.petProgressMarkup(pet),/value="0" max="5"/);

 Object.assign(pet,{level:29,wins:144});
 api.petVictory();
 assert.equal(pet.level,30);
 assert.match(api.petProgressMarkup(pet),/Max level/);
 assert.doesNotMatch(api.petProgressMarkup(pet),/<progress/);
});
