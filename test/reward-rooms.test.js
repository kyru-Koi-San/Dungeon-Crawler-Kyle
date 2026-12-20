'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function section(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start);
 return source.slice(start,end);
}
test('09.15 floor generation attempts fewer reward rooms and never rolls before a boss win',()=>{
 const generator=section('function rewardRoomsEligible(){','function carveSecret(');
 const countAttempts=(evidence)=>{
  let attempts=0;
  for(let i=0;i<100;i++){
   const state={chapter:'mine',floor:4,x:5,y:5,...evidence};
   vm.runInNewContext(generator+'\npopulateSecrets()',{
    state,FINAL_FLOOR:18,W:16,H:16,entities:[],
    Math:Object.assign(Object.create(Math),{random:()=>(i+.5)/100}),
    rng:()=>()=>0,solid:()=>true,sanctuaryAt:()=>false,hazardAt:()=>false,tile:()=>0,
    selectSecretRooms:()=>[],addRewardRoom:()=>attempts++
   });
  }
  return attempts;
 };
 assert.equal(countAttempts({guardianRecord:[]}),0);
 assert.equal(countAttempts({guardianRecord:[{floor:3}]}),0);
 const afterGuardian=countAttempts({guardianRecord:[{floor:3,name:'Test guardian'}]});
 assert.ok(afterGuardian>0&&afterGuardian<100,'eligible floors should sometimes, but not always, attempt a reward room');
 assert.equal(countAttempts({rewardRoomsUnlocked:true}),afterGuardian);
});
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

test('09.15 a failed reward save keeps the room claimable and retries once',()=>{
 const room={kind:'reward',opened:true,claimed:false,cx:5,cy:5,gear:'storm-glass-3',species:'dog'};
 const state={chapter:'mine',floor:1,secretFloor:1,secrets:[room],x:5,y:5,inventory:[{id:room.gear,qty:2}],pet:null};
 const buttons=new Map(),messages=[];
 let fail=true,saved=null,broadcasts=0,closed=0;
 const api=vm.runInNewContext(section('function rewardRoomMenu(','function paintRewardRoom(')+
  section('function atRewardRoom(','function interactionButtonLabel(')+
  section('function recoverRankedGear(','function receiveLoot(')+
  section('function persistCampaign(','function save(')+';rewardRoomMenu',{
   state,bossFight:null,window:{},partyGuest:()=>false,canonicalDrop:()=>({slot:'weapon',name:'Stormglass',rank:3}),
   animalNames:{dog:'Dog'},petStats:()=>({maxHp:30}),setPetTile(){},showModal(){},gearComparison:()=>'',button:()=>'',safeAttr:x=>x,
   $:id=>{if(!buttons.has(id))buttons.set(id,{});return buttons.get(id)},socketedGear:()=>null,enchantedGear:()=>null,
   rewardCatalog:[{id:'storm-glass',slot:'weapon'}],rankedModifiers:()=>({}),
   writeCampaign(){if(fail)throw new Error('quota');saved=JSON.parse(JSON.stringify(state))},
   flushPartyRounds(){},sendPartyWorld(){broadcasts++},notify(text){messages.push(text)},closeModal(){closed++},render(){}
 });
 api(room);
 const claim=buttons.get('#rewardAdopt').onclick;
 claim();
 assert.equal(room.claimed,false);
 assert.deepEqual(JSON.parse(JSON.stringify(state.inventory)),[{id:room.gear,qty:2}]);
 assert.equal(state.pet,null);
 assert.equal(saved,null);
 assert.equal(closed,0);
 assert.equal(broadcasts,0);
 assert.match(messages.at(-1),/save failed/i);
 fail=false;
 claim();
 claim();
 assert.equal(saved.secrets[0].claimed,true);
 assert.equal(saved.inventory[0].qty,3);
 assert.equal(saved.pet.level,1);
 assert.equal(state.inventory[0].qty,3);
 assert.equal(broadcasts,1);
 assert.equal(closed,1);
});

test('20.09 failed training saves restore level and HP, then spend one lesson on retry',()=>{
 const state={pet:{species:'dog',crawler:true,rewardPet:true,level:1,hp:18,wins:5}};
 const messages=[],button={};
 let fail=true,saved=null,redraws=0;
 const handler=section("  const train=$('#trainRewardPet');","  const form=$('#petNameForm');");
 const context={state,bossFight:null,orphanedPet:()=>false,petStats:()=>({maxHp:36}),
  $:()=>button,notify:message=>messages.push(message),render(){redraws++},companionMenu(){},
  writeCampaign(){if(fail)throw new Error('quota');saved=JSON.parse(JSON.stringify(state))},flushPartyRounds(){}};
 vm.runInNewContext(section('const PET_WINS_PER_LEVEL','function placeAnimal(')+
  section('function trainRewardPet(','function petProgressMarkup(')+
  section('function persistCampaign(','function save(')+';const pet=state.pet;'+handler,context);
 button.onclick();
 assert.equal(state.pet.level,1);
 assert.equal(state.pet.hp,18);
 assert.equal(state.pet.wins,5);
 assert.equal(saved,null);
 assert.equal(redraws,0);
 assert.match(messages.at(-1),/save failed/i);
 fail=false;
 button.onclick();
 button.onclick();
 assert.equal(saved.pet.level,2);
 assert.equal(saved.pet.hp,24);
 assert.equal(saved.pet.wins,5);
 assert.equal(redraws,1);
 assert.match(messages.at(-1),/level 2/i);
});
