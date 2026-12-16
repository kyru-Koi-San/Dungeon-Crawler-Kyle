'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function section(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start);
 return source.slice(start,end);
}
test('09.15 reward room avoids existing secrets and respects chance and tier boundaries',()=>{
 const add=vm.runInNewContext(section('function secretFootprintsOverlap(','function selectSecretRooms(')+
  section('function addRewardRoom(','function rewardRoomMenu(')+';addRewardRoom');
 const site=x=>({cx:x,cy:10,x:x-2,y:10,approachX:x-3,approachY:10});
 for(const [floor,rank] of [[1,3],[6,3],[7,4],[12,4],[13,5],[18,5]]){
  for(const [roll,expected] of [[.2499,'rabbit'],[.25,null]]){
   const rooms=[site(10)],rolls=[0,roll,.99];
   add([site(12),site(20)],rooms,floor,()=>rolls.shift());
   assert.equal(rooms.length,2);
   assert.equal(rooms[1].cx,20);
   assert.equal(rooms[1].gear,'storm-glass-'+rank);
   assert.equal(rooms[1].species,expected);
   assert.equal(rooms[1].claimed,false);
   add([site(12),site(20)],rooms,floor,()=>assert.fail('No space for another room'));
   assert.equal(rooms.length,2);
  }
 }
});
test('20.09 wins unlock training without automatically spending it, including across a save',()=>{
 const state={pet:{species:'dog',crawler:true,rewardPet:true,level:1,hp:30,wins:0}};
 const api=vm.runInNewContext(section('const PET_WINS_PER_LEVEL','function placeAnimal(')+
  section('function petStats(','function petTrailScene(')+section('function trainRewardPet(','function petProgressMarkup(')+
  ';({petVictory,trainRewardPet,readyPet})',{state,bossFight:null,orphanedPet:()=>false,awardBox(){}});
 for(let i=0;i<4;i++)api.petVictory();
 assert.equal(api.trainRewardPet(state.pet),false);
 api.petVictory();
 assert.equal(state.pet.level,1);
 const old=state.pet;
 state.pet=JSON.parse(JSON.stringify(old));
 assert.equal(api.trainRewardPet(old),false);
 assert.equal(api.trainRewardPet(state.pet),true);
 assert.equal(api.readyPet().stats.power,3);
 assert.equal(api.readyPet().stats.maxHp,36);
 assert.equal(api.trainRewardPet(state.pet),false);
 state.pet.wins=200;
 while(state.pet.level<30)assert.equal(api.trainRewardPet(state.pet),true);
 assert.equal(api.trainRewardPet(state.pet),false);
});
