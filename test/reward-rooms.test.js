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
  section('function addRewardRoom(','function rewardRoomMenu(')+';addRewardRoom',{state:{guardianRecord:[{floor:3}]}});
 const site=x=>({cx:x,cy:10,x:x-2,y:10,approachX:x-3,approachY:10});
 for(const [floor,rank] of [[1,3],[6,3],[7,4],[12,4],[13,5],[18,5]]){
  for(const [roll,expected] of [[.2499,'rabbit'],[.25,null]]){
   const rooms=[site(10)],rolls=[.1,0,roll,.99];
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
test('09.15 reward rooms stay absent before the first guardian and are uncommon afterward',()=>{
 const state={guardianRecord:[]};
 const add=vm.runInNewContext(section('function secretFootprintsOverlap(','function selectSecretRooms(')+
  section('function addRewardRoom(','function rewardRoomMenu(')+';addRewardRoom',{state});
 const site={cx:20,cy:10,x:18,y:10,approachX:17,approachY:10};
 const before=[];add([site],before,1,()=>0);assert.equal(before.length,0);
 const after=[];add([site],after,4,()=>.9);assert.equal(after.length,0);
 state.guardianRecord=[{floor:1}];
 const rare=[];add([site],rare,4,()=>.1);assert.equal(rare.length,1);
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

test('09.15 the first recorded guardian victory persists as the reward-room unlock',()=>{
 const state={guardianRecord:[]};
 const record=vm.runInNewContext(section('function recordGuardian(','function guildReview(')+';recordGuardian',{state});
 record(1,'Pip, Keeper of the Cage',8,2);
 assert.equal(state.guardianRecord.length,1);
 const saved=JSON.parse(JSON.stringify({state}));
 assert.equal(saved.state.guardianRecord[0].floor,1);
 record(1,'Duplicate record',4,0);
 assert.equal(state.guardianRecord.length,1);
 const add=vm.runInNewContext(section('function secretFootprintsOverlap(','function selectSecretRooms(')+
  section('function addRewardRoom(','function rewardRoomMenu(')+';addRewardRoom',{state:saved.state});
 const site={cx:20,cy:10,x:18,y:10,approachX:17,approachY:10},rooms=[];
 add([site],rooms,2,()=>.1);
 assert.equal(rooms.length,1);
});

test('09.15 claimed reward rooms cannot be interacted with again after reload',()=>{
 const room={kind:'reward',opened:true,claimed:false,cx:20,cy:10};
 const state={chapter:'mine',hall:null,cityInterior:null,secretFloor:4,floor:4,x:20,y:10,secrets:[room]};
 const at=vm.runInNewContext(section('function atRewardRoom(','function interactionButtonLabel(')+';atRewardRoom',{state});
 assert.equal(at(room),true);
 room.claimed=true;
 const restored=JSON.parse(JSON.stringify(room));
 state.secrets=[restored];
 assert.equal(at(restored),false);
 assert.equal(state.secrets.length,1);
});
test('09.15 an existing companion is preserved when the reward-room pet offer is declined',()=>{
 const room={kind:'reward',opened:true,claimed:false,cx:20,cy:10,gear:'storm-glass-3',species:'dog'};
 const existing={species:'cat',crawler:true,level:7,wins:30};
 const state={chapter:'mine',hall:null,cityInterior:null,secretFloor:4,floor:4,x:20,y:10,secrets:[room],pet:existing,inventory:[]};
 const nodes={};
 const api=vm.runInNewContext(section('function rewardRoomMenu(','function paintRewardRoom(')+
  ';rewardRoomMenu(room)',{
   state,room,animalNames:{dog:'Lost terrier',cat:'Alley cat',rabbit:'Cottontail'},
   atRewardRoom:p=>p===room&&!p.claimed,partyGuest:()=>false,canonicalDrop:id=>({id,name:'Stormglass pendant',slot:'charm',rank:3}),
   safeAttr:x=>String(x),gearComparison:()=>'',button:(id,label)=>'<button id="'+id+'">'+label+'</button>',
   showModal(html){nodes.html=html},$:id=>nodes[id]||(nodes[id]={onclick:null}),
   recoverRankedGear(){state.inventory.push({id:'storm-glass-3'});return true},
   persistCampaign(){state.saved=(state.saved||0)+1},sendPartyWorld(){state.broadcasts=(state.broadcasts||0)+1},
   closeModal(){state.closed=true},render(){state.rendered=true},notify(){},petStats:()=>({maxHp:36}),setPetTile(){},
   window:{DCKNet:null},bossFight:null
  });
 assert.match(nodes.html,/Your companion greets a lost terrier/);
 assert.doesNotMatch(nodes.html,/rewardAdopt/);
 nodes['#rewardTake'].onclick();
 assert.equal(state.pet.species,'cat');
 assert.equal(state.pet.level,7);
 assert.equal(room.claimed,true);
 assert.equal(state.inventory.length,1);
 assert.equal(state.saved,1);
 assert.equal(state.broadcasts,1);
});
test('09.15 only the party host may claim the shared reward room',()=>{
 const room={kind:'reward',opened:true,claimed:false,cx:20,cy:10,gear:'storm-glass-3',species:null};
 const state={chapter:'mine',hall:null,cityInterior:null,secretFloor:4,floor:4,x:20,y:10,secrets:[room],inventory:[]};
 let modal=false,message='';
 vm.runInNewContext(section('function rewardRoomMenu(','function paintRewardRoom(')+';rewardRoomMenu(room)',{
  state,room,atRewardRoom:()=>true,partyGuest:()=>true,notify:value=>message=value,showModal(){modal=true},
  window:{DCKNet:null},bossFight:null
 });
 assert.equal(modal,false);
 assert.match(message,/party host/);
 assert.equal(room.claimed,false);
 assert.equal(state.inventory.length,0);
});

test('09.15 accepting a reward-room pet recruits it at level 1 and saves the claim once',()=>{
 const room={kind:'reward',opened:true,claimed:false,cx:20,cy:10,gear:'storm-glass-3',species:'rabbit'};
 const state={chapter:'mine',hall:null,cityInterior:null,secretFloor:4,floor:4,x:20,y:10,secrets:[room],inventory:[]};
 const nodes={};let tile=null,gearClaims=0,saves=0,broadcasts=0,closes=0,renders=0;
 vm.runInNewContext(section('function rewardRoomMenu(','function paintRewardRoom(')+
  ';rewardRoomMenu(room)',{
   state,room,animalNames:{dog:'Lost terrier',cat:'Alley cat',rabbit:'Cottontail'},
   atRewardRoom:p=>p===room&&!p.claimed,partyGuest:()=>false,
   canonicalDrop:id=>({id,name:'Stormglass pendant',slot:'charm',rank:3}),
   safeAttr:x=>String(x),gearComparison:()=>'',button:(id,label)=>'<button id="'+id+'">'+label+'</button>',
   showModal(html){nodes.html=html},$:id=>nodes[id]||(nodes[id]={onclick:null}),
   recoverRankedGear(){gearClaims++;state.inventory.push({id:'storm-glass-3'});return true},
   persistCampaign(){saves++},sendPartyWorld(){broadcasts++},
   closeModal(){closes++},render(){renders++},notify(){},
   petStats:()=>({maxHp:42}),setPetTile(value){tile=value},
   window:{DCKNet:null},bossFight:null
  });
 assert.match(nodes.html,/Take gear and recruit cottontail/);
 nodes['#rewardAdopt'].onclick();
 assert.deepEqual(JSON.parse(JSON.stringify(state.pet)),{species:'rabbit',crawler:true,rewardPet:true,level:1,wins:0,hp:42});
 assert.deepEqual(JSON.parse(JSON.stringify(tile)),{x:20,y:10});
 assert.equal(room.claimed,true);
 assert.equal(gearClaims,1);
 assert.equal(state.inventory.length,1);
 assert.equal(saves,1);
 assert.equal(broadcasts,1);
 assert.equal(closes,1);
 assert.equal(renders,1);
});

test('20.09 each reward-pet training level adds six maximum HP and survives serialization',()=>{
 const state={pet:{species:'dog',crawler:true,rewardPet:true,level:1,hp:30,wins:5}};
 const api=vm.runInNewContext(section('function petStats(','function petTrailScene(')+
  section('function trainRewardPet(','function petProgressMarkup(')+
  ';({petStats,trainRewardPet})',{state,bossFight:null,orphanedPet:()=>false,PET_MAX_LEVEL:30,PET_WINS_PER_LEVEL:5});
 assert.equal(api.petStats().maxHp,30);
 assert.equal(api.trainRewardPet(state.pet),true);
 assert.equal(state.pet.level,2);
 assert.equal(api.petStats().maxHp,36);
 assert.equal(state.pet.hp,36);
 const saved=JSON.parse(JSON.stringify(state.pet));
 state.pet=saved;
 state.pet.wins=10;
 assert.equal(api.trainRewardPet(state.pet),true);
 assert.equal(state.pet.level,3);
 assert.equal(api.petStats().maxHp,42);
 assert.equal(state.pet.hp,42);
 const reloaded=JSON.parse(JSON.stringify(state.pet));
 state.pet=reloaded;
 assert.equal(api.petStats().maxHp,42);
 assert.equal(state.pet.level,3);
 assert.equal(state.pet.hp,42);
});

test('20.09 reward companion sprite grows through level 6 and caps while training continues to 30',()=>{
 const growth=vm.runInNewContext(section('function rewardPetGrowth(','function drawAnimal(')+';rewardPetGrowth');
 assert.equal(growth({crawler:true,rewardPet:true,level:1}),.7);
 assert.equal(growth({crawler:true,rewardPet:true,level:4}),1);
 assert.equal(growth({crawler:true,rewardPet:true,level:6}),1.2);
 assert.equal(growth({crawler:true,rewardPet:true,level:30}),1.2);
 assert.equal(growth({crawler:true,rewardPet:false,level:30}),1);
 assert.equal(growth({crawler:false,rewardPet:true,level:30}),1);
});

test('09.15 wild companion recruitment remains outside safe rooms',()=>{
 const state={floor:1,x:8,y:8,wildAnimal:null,scenery:[]};
 const place=vm.runInNewContext(section('function placeAnimal(){','function meetAnimal(')+';placeAnimal',{
  state,W:24,H:24,Math:{abs:Math.abs,floor:Math.floor,random:()=>0},
  sanctuaryAt:(x,y)=>x>=5&&x<=10&&y>=5&&y<=10,
  inArena:()=>false,entities:[],solid:()=>false,tile:()=>1
 });
 place();
 assert.ok(state.wildAnimal,'floor-one field encounter should remain available');
 assert.equal(state.wildAnimal.species,'cat');
 assert.equal(state.wildAnimal.x>=5&&state.wildAnimal.x<=10&&state.wildAnimal.y>=5&&state.wildAnimal.y<=10,false,
  'wild companion must not spawn inside the safe-room footprint');
});


test('09.15 reward-room chance includes values below 20 percent and excludes the exact cutoff',()=>{
 const add=vm.runInNewContext(section('function secretFootprintsOverlap(','function selectSecretRooms(')+
  section('function addRewardRoom(','function rewardRoomMenu(')+';addRewardRoom',{state:{guardianRecord:[{floor:1}]}});
 const site={cx:20,cy:10,x:18,y:10,approachX:17,approachY:10};
 const below=[];let rolls=[.199999,0,.25];add([site],below,5,()=>rolls.shift());
 assert.equal(below.length,1,'a chance roll below 0.20 should create a room');
 assert.equal(below[0].species,null,'the pet chance cutoff is exclusive');
 const cutoff=[];rolls=[.2];add([site],cutoff,5,()=>rolls.shift());
 assert.equal(cutoff.length,0,'a chance roll of exactly 0.20 should not create a room');
});
