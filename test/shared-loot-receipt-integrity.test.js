'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
const from=source.indexOf('function receiveLoot('),to=source.indexOf('function syncLoot(',from);
assert.ok(from>=0&&to>from);
const delivery='a'.repeat(32),room='ROOM1';
const clone=v=>JSON.parse(JSON.stringify(v));
function fixture({host=false,saved,containers=[]}={}){
 const sends=[],acks=[],notices=[];
 let failure=false,writes=0,stored;
 const state=saved||{inventory:[{id:'tonic',qty:1}],gold:10,sanctuaries:[]};
 const ctx={state,entities:containers,activeLoot:null,partyGuest:()=>!host,
  window:{DCKNet:{isHost:host,roomCode:room,sendLoot:(owner,bundle,id)=>sends.push({owner,bundle:clone(bundle),id}),ackLoot:id=>acks.push(id)}},
  crypto:{randomUUID:()=>delivery},supplies:{tonic:{}},recoverRankedGear:()=>false,
  giveItem(id,qty){const item=state.inventory.find(i=>i.id===id);if(item)item.qty+=qty;else state.inventory.push({id,qty});},
  awardBox(tier){ctx.giveItem('box-'+tier,1)},
  writeCampaign(){writes++;if(failure)throw Error('storage unavailable');stored=clone({state,entities:ctx.entities});},
  persistCampaign(){ctx.writeCampaign()},notify:v=>notices.push(v),render(){},drawLoot(){},sendPartyWorld(){},
  finishLoot(){ctx.activeLoot=null},
 };
 const api=vm.runInNewContext(source.slice(from,to)+';({receivePartyLoot,transferLoot,flushPartyLoot,storePartyLootReceipt})',ctx);
 return {ctx,api,state,sends,acks,notices,get writes(){return writes},get stored(){return stored},set failure(v){failure=v}};
}
test('guest delivery rolls back all inventory and gold if storage fails, then credits exactly once across reconnect',()=>{
 const f=fixture(),d={delivery,items:{tonic:2,gold:15,'box-Bronze':1}};
 f.failure=true;
 assert.equal(f.api.receivePartyLoot(d),false);
 assert.deepEqual(clone(f.state.inventory),[{id:'tonic',qty:1}]);
 assert.equal(f.state.gold,10);assert.equal(f.state.partyLootReceipts[room+'/'+delivery],undefined);assert.equal(f.acks.length,0);
 f.failure=false;
 assert.equal(f.api.receivePartyLoot(d),true);
 assert.equal(f.state.gold,25);assert.equal(f.state.inventory.find(i=>i.id==='tonic').qty,3);
 assert.equal(f.state.inventory.find(i=>i.id==='box-Bronze').qty,1);
 assert.equal(f.stored.state.partyLootReceipts[room+'/'+delivery],true);
 assert.equal(f.api.receivePartyLoot(d),true);assert.equal(f.writes,2);assert.equal(f.acks.length,2);
 const restored=fixture({saved:f.stored.state});
 assert.equal(restored.api.receivePartyLoot(d),true);assert.equal(restored.writes,0);assert.equal(restored.acks.length,1);
 assert.equal(restored.state.gold,25);assert.equal(restored.state.inventory.find(i=>i.id==='tonic').qty,3);
 assert.equal(restored.state.inventory.find(i=>i.id==='box-Bronze').qty,1);
});
test('host failed shared loot save restores corpse and chest rows without sending rewards',()=>{
 const corpse={type:'enemy',alive:false,looted:false,contents:[{id:'gold',qty:12}]};
 const chest={cache:false,contents:[{id:'tonic',qty:2}]};
 const f=fixture({host:true,containers:[corpse]});f.state.sanctuaries=[chest];
 const rows=[{key:'0:gold',index:0,id:'gold',qty:12},{key:'-1:tonic',index:-1,id:'tonic',qty:2}];
 f.ctx.activeLoot={owner:'guest',rows:rows.slice()};
 f.failure=true;f.api.transferLoot('all');
 assert.deepEqual(corpse.contents,[{id:'gold',qty:12}]);assert.equal(corpse.looted,false);
 assert.deepEqual(chest.contents,[{id:'tonic',qty:2}]);assert.equal(chest.cache,false);
 assert.deepEqual(f.ctx.activeLoot.rows,rows);assert.equal(f.sends.length,0);
 assert.equal(Object.keys(f.state.pendingLootDeliveries).length,0);
 f.failure=false;f.api.transferLoot('all');
 assert.equal(corpse.looted,true);assert.equal(chest.cache,true);
 assert.equal(corpse.contents.length,0);assert.equal(chest.contents.length,0);
 assert.deepEqual(f.sends,[{owner:'guest',bundle:{gold:12,tonic:2},id:delivery}]);
 assert.deepEqual(f.stored.state.pendingLootDeliveries[delivery],{owner:'guest',bundle:{gold:12,tonic:2},room});
 assert.equal(f.ctx.activeLoot,null);f.api.transferLoot('all');assert.equal(f.sends.length,1);
});
test('host retries only same-room pending deliveries and keeps a receipt until durable acknowledgement',()=>{
 const entry={owner:'guest',bundle:{gold:12},room};
 const f=fixture({host:true,saved:{inventory:[],gold:10,pendingLootDeliveries:{[delivery]:entry,other:{owner:'other',bundle:{gold:5},room:'ROOM2'}}}});
 f.api.flushPartyLoot();assert.deepEqual(f.sends,[{owner:'guest',bundle:{gold:12},id:delivery}]);
 f.failure=true;f.api.storePartyLootReceipt(delivery);assert.equal(f.state.pendingLootDeliveries[delivery],entry);
 f.api.flushPartyLoot();assert.equal(f.sends.length,2);assert.equal(f.sends[1].id,delivery);
 f.failure=false;f.api.storePartyLootReceipt(delivery);assert.equal(f.state.pendingLootDeliveries[delivery],undefined);
 const restored=fixture({host:true,saved:f.stored.state});restored.api.flushPartyLoot();assert.equal(restored.sends.length,0);
 assert.equal(restored.state.pendingLootDeliveries.other.room,'ROOM2');
});
