'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('game.js','utf8');
test('supply chests require the matching sanctuary and in-room station proximity',()=>{
 const a=src.indexOf('const LOOT_RADIUS='),b=src.indexOf('function startLoot(',a);
 assert.ok(a>=0&&b>a);
 const room={room:{x:7,y:4}},other={room:{x:12,y:8}},basic={room:{x:7,y:4},refugeKind:'basic'};
 const open={type:'loot',alive:true,x:11,y:3},hidden={type:'loot',alive:true,x:10,y:5};
 const state={sanctuaries:[room,other,basic]},guildStations=[{kind:'chest',x:10,y:5}];
 const sanctuaryWings={storage:{stations:[{kind:'chest',x:9,y:3}]},kitchen:{stations:[]}};
 const ctx={state,entities:[open,hidden],guildStations,sanctuaryWings,
  basicRefuge:q=>q.refugeKind==='basic',enemyLineOfSight:(_from,to)=>to.y===3,sightOpaque(){}};
 const nearby=vm.runInNewContext(src.slice(a,b)+';nearbyContainers',ctx);
 const player={x:10,y:3,hall:null};
 const result=()=>Array.from(nearby(player),item=>item.source);
 assert.deepEqual(result(),[open],'corridor can reach only visible field loot');
 player.hall={index:0,x:8,y:3,wing:'kitchen'};assert.deepEqual(result(),[]);
 player.hall.wing='storage';assert.deepEqual(result(),[room]);
 player.hall.x=6;assert.deepEqual(result(),[]);
 player.hall={index:1,x:9,y:5};assert.deepEqual(result(),[other],'main-hall chest uses local coordinates');
 player.hall.index=2;assert.deepEqual(result(),[]);
 player.hall={index:0,x:8,y:3,wing:'storage'};room.cache=true;assert.deepEqual(result(),[]);
});

test('guest chest action publishes its current storage position before requesting loot',()=>{
 const a=src.indexOf('function sanctuaryMenu('),b=src.indexOf('function giveItem(',a);
 const p=src.indexOf('function sendPartyPosition('),q=src.indexOf('function sendPartyWorld(',p);
 assert.ok(a>=0&&b>a&&p>=0&&q>p);
 const room={},state={floor:3,x:40,y:30,hall:{index:13,wing:'storage',x:8,y:3}};
 const events=[],buttons=new Map(),net={inRoom:true,sendState:p=>events.push(['state',p]),sendIntent:i=>events.push(['intent',i])};
 const ctx={state,window:{DCKNet:net},localStorage:{getItem:()=>null},basicRefuge:()=>false,
  merchantTonicPrice:()=>12,merchantStanding:()=>0,merchantTerms:()=>'',showModal(){},closeModal(){},
  $:id=>{if(!buttons.has(id))buttons.set(id,{});return buttons.get(id)},nearbyContainers:()=>[{source:room}],
  partyGuest:()=>true,gearLook:()=>({}),oddEquipmentFlags:()=>({}),prepared:()=>[]};
 const open=vm.runInNewContext(src.slice(a,b)+'\n'+src.slice(p,q)+'\n;sanctuaryMenu',ctx);
 open(room);
 buttons.get('#stashSafe').onclick();
 assert.deepEqual(events.map(e=>e[0]),['state','intent']);
 assert.equal(events[0][1].hall.index,13);
 assert.equal(events[0][1].hall.wing,'storage');
 assert.equal(events[0][1].hall.x,8);
 assert.equal(events[1][1],'loot');
});
