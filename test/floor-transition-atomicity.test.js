'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function section(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start,'source section exists: '+first);
 return source.slice(start,end);
}
const transition=section('function claimCampaignTask(','function campaignJournal(')+
 section('function settleCampaignFloor(){','function expeditionGoal(')+
 section('function nextFloor(){','function checkpointHasPartyTransactions(');
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(failMode=null,floor=1,withTask=false){
 const state={chapter:'mine',floor,identityLocked:true,collapseLeft:120,x:3,y:3,hp:70,maxHp:100,mp:10,maxMp:30,gold:20,xp:4,inventory:[],achievements:[],campaignObjectives:{[floor]:{kills:0,finds:0,claimed:{},entered:true}}};
 let attempts=0,stored=clone(state),broadcasts=0,renders=0;
 const announcements=[],nodes={'#floorTag':{},'#roomName':{}};
 const context={
  state,FINAL_FLOOR:18,bossFight:null,entities:[],particles:[{id:'old-particle',t:.2}],last:1234,acc:4.2,walkUntil:2345,attackStarted:3456,hurtAt:4567,visualFloor:1,attackCooldown:2.5,tiles:[[1,1],[1,1]],seen:[[true,false],[false,true]],W:2,H:2,spawnedFloor:1,safeCheckpoint:{marker:'old'},names:['ONE','TWO'],identityLocked:true,
  campaignTasks:()=>withTask?[{id:'hunt',label:'Defeat hostile mobs',value:1,need:1}]:[],campaignRecord:()=>state.campaignObjectives[state.floor],
  checkLevel(){},persistCampaign(){try{context.writeCampaign()}catch{}},
  awardBox(tier,announce=true){const id='box-'+tier,item=state.inventory.find(i=>i.id===id);if(item)item.qty++;else state.inventory.push({id,qty:1});if(announce)announcements.push(tier+' loot box awarded')},
  achievementBanner(name,tier){announcements.push(name+(tier?' '+tier:''))},
  recordReputation(){},changeFaction(){},
  writeCampaign(){attempts++;if(failMode==='all'||(failMode==='destination'&&state.floor===2))throw Error('quota exceeded');stored=clone(state)},
  save(){try{context.writeCampaign()}catch{}},
  partyGuest:()=>false,partyGuestState:null,dead:false,
  evacuationOpen:()=>true,tile:()=>3,recruitedCrawlers:()=>[],allyCaptive:()=>false,
  showModal(){},button(){},closeModal(){},allyReaction(){},ridiculous(label,tier){announcements.push(label+' '+tier)},
  season:()=>({crew:'saved'}),saveCrew(){},highlight(){},generate(layoutVersion,options={}){context.generateOptions=options;context.particles=[{id:'destination-particle',t:0}];context.last=0;context.acc=0;context.walkUntil=0;context.attackStarted=0;context.hurtAt=0;context.visualFloor=2;context.attackCooldown=0;context.tiles=[[9]];context.seen=[[false]];context.entities.push({id:'destination-only'});context.W=1;context.H=1;context.spawnedFloor=2;if(options.effects!==false)announcements.push('premature floor announcement');if(options.render!==false)renders++;return {quipp:'floor quip'}},ai(message){announcements.push('AI: '+message)},caption(){},
  holdForArrivalRecap:()=>false,sendPartyWorld(){broadcasts++},feed(message){announcements.push(message)},render(){renders++},
  unlock(message){announcements.push(message)},notify(message){announcements.push(message)},
  $:selector=>nodes[selector]||(nodes[selector]={textContent:''}),
  Date,Math,FINAL_FLOOR:18
 };
 vm.runInNewContext("'use strict';\n"+transition+';nextFloor()',context);
 return {get state(){return context.state},attempts,announcements,get stored(){return stored},get broadcasts(){return broadcasts},get checkpoint(){return context.safeCheckpoint},get renders(){return renders},get tiles(){return context.tiles},get seen(){return context.seen},get entities(){return context.entities},get dimensions(){return [context.W,context.H,context.spawnedFloor]},get particles(){return context.particles},get last(){return context.last},get acc(){return context.acc},get walkUntil(){return context.walkUntil},get attackStarted(){return context.attackStarted},get hurtAt(){return context.hurtAt},get visualFloor(){return context.visualFloor},get attackCooldown(){return context.attackCooldown},nodes};
}
test('all rejected campaign writes leave floor rewards and descent unchanged',()=>{
 const f=fixture('all');
 assert.equal(f.state.floor,1);
 assert.equal(f.state.gold,20);
 assert.equal(f.state.xp,4);
 assert.deepEqual(f.stored,{chapter:'mine',floor:1,identityLocked:true,collapseLeft:120,x:3,y:3,hp:70,maxHp:100,mp:10,maxMp:30,gold:20,xp:4,inventory:[],achievements:[],campaignObjectives:{1:{kills:0,finds:0,claimed:{},entered:true}}});
 assert.equal(f.announcements.some(x=>/Silver|descend to floor/i.test(x)),false);
 assert.equal(f.broadcasts,0);
 assert.equal(f.nodes['#floorTag'].textContent,'FLOOR 01');
 assert.equal(f.nodes['#roomName'].textContent,'ONE');
 assert.equal(f.renders,1);
 assert.equal(f.attempts,1);
 assert.equal(JSON.stringify(f.checkpoint),JSON.stringify({marker:'old'}));
 assert.equal(f.announcements.some(x=>/premature floor announcement|AI: floor quip/.test(x)),false);
});
test('a rejected destination-floor snapshot restores the prior in-memory campaign',()=>{
 const f=fixture('destination');
 assert.equal(f.state.floor,1);
 assert.equal(f.state.gold,20);
 assert.equal(f.state.xp,4);
 assert.equal(f.stored.floor,1);
 assert.equal(f.stored.gold,20);
 assert.equal(f.stored.xp,4);
 assert.equal(f.announcements.some(x=>/Silver|descend to floor/i.test(x)),false);
 assert.equal(f.broadcasts,0);
 assert.equal(f.nodes['#floorTag'].textContent,'FLOOR 01');
 assert.equal(f.nodes['#roomName'].textContent,'ONE');
 assert.equal(f.renders,1);
 assert.equal(f.attempts,1);
});

test('successful descent commits exactly one Silver reward with the destination floor',()=>{
 const f=fixture();
 assert.equal(f.state.floor,2);
 assert.equal(f.attempts,1);
 assert.equal(f.stored.floor,2);
 assert.equal(f.stored.inventory.filter(i=>i.id==='box-Silver').reduce((n,i)=>n+i.qty,0),1);
 assert.deepEqual(f.stored.achievements,['Elevator Out of Service','Deeper down']);
 assert.equal(f.broadcasts,1);
 assert.equal(f.announcements.some(x=>/descend to floor 2/i.test(x)),true);
 assert.equal(f.announcements.some(x=>/premature floor announcement/.test(x)),false);
 assert.equal(f.announcements.some(x=>/AI: floor quip/.test(x)),true);
 assert.equal(f.renders,1);
});

test('failed final-floor completion restores the run and does not announce victory',()=>{
 const f=fixture('all',18);
 assert.equal(f.state.floor,18);
 assert.notEqual(f.state.campaignWon,true);
 assert.equal(f.stored.floor,18);
 assert.notEqual(f.stored.campaignWon,true);
 assert.equal(f.broadcasts,0);
 assert.equal(f.attempts,1);
 assert.equal(f.announcements.some(x=>/last bell|all-clear|descend to floor/i.test(x)),false);
 assert.equal(f.renders,1);
});


test('failed destination generation restores map geometry, fog, entities and dimensions',()=>{
 const f=fixture('destination');
 assert.equal(JSON.stringify(f.tiles),JSON.stringify([[1,1],[1,1]]));
 assert.equal(JSON.stringify(f.seen),JSON.stringify([[true,false],[false,true]]));
 assert.equal(JSON.stringify(f.entities),JSON.stringify([]));
 assert.deepEqual(f.dimensions,[2,2,1]);
 assert.equal(f.state.floor,1);
 assert.equal(f.attempts,1);
});


test('descent claims completed floor tasks in the same single campaign write',()=>{
 const f=fixture(null,1,true);
 assert.equal(f.state.floor,2);
 assert.equal(f.attempts,1);
 assert.equal(f.stored.floor,2);
 assert.equal(f.stored.campaignObjectives[1].claimed.hunt,true);
 assert.equal(f.stored.gold,63);
 assert.equal(f.stored.xp,52);
 assert.equal(f.stored.inventory.filter(i=>i.id==='box-Bronze').reduce((n,i)=>n+i.qty,0),1);
 assert.equal(f.announcements.some(x=>/objective complete|loot box awarded/i.test(x)),false);
});

test('failed descent rolls back settled objective rewards and claim flags',()=>{
 const f=fixture('destination',1,true);
 assert.equal(f.state.floor,1);
 assert.equal(f.state.gold,20);
 assert.equal(f.state.xp,4);
 assert.equal(f.state.inventory.length,0);
 assert.equal(f.state.campaignObjectives[1].claimed.hunt,undefined);
 assert.equal(f.stored.floor,1);
 assert.equal(f.stored.gold,20);
 assert.equal(f.stored.xp,4);
 assert.equal(f.stored.campaignObjectives[1].claimed.hunt,undefined);
 assert.equal(f.attempts,1);
 assert.equal(f.broadcasts,0);
 assert.equal(f.announcements.some(x=>/objective complete|loot box awarded|AI: floor quip/.test(x)),false);
});

test('failed descent restores pre-transition particles, frame timing, movement and combat clocks',()=>{
 const f=fixture('destination');
 assert.equal(JSON.stringify(f.particles),JSON.stringify([{id:'old-particle',t:.2}]));
 assert.equal(f.last,1234);
 assert.equal(f.acc,4.2);
 assert.equal(f.walkUntil,2345);
 assert.equal(f.attackStarted,3456);
 assert.equal(f.hurtAt,4567);
 assert.equal(f.visualFloor,1);
 assert.equal(f.attackCooldown,2.5);
 assert.equal(f.state.floor,1);
});
