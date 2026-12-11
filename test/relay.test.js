'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{WebSocket}=require('ws'),net=require('node:net');
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p}
async function peer(url,t){const ws=new WebSocket(url),queue=[];ws.on('message',raw=>queue.push(JSON.parse(raw)));ws.on('error',()=>{});t.after(()=>ws.terminate());await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j)});return {ws,send:m=>ws.send(JSON.stringify(m)),async next(type,predicate=()=>true){const end=Date.now()+4000;while(Date.now()<end){const i=queue.findIndex(m=>m.type===type&&predicate(m));if(i>=0)return queue.splice(i,1)[0];await new Promise(r=>setTimeout(r,10))}throw Error('Missing '+type)},async disconnect(){await new Promise(r=>{ws.once('close',r);ws.close()})}}}
test('relay integration: mutual offers, receipt privacy, cancellation and host resume',{timeout:30000},async t=>{
const p=await port(),url='ws://127.0.0.1:'+p,child=spawn(process.execPath,['relay.js'],{env:{...process.env,PORT:String(p),ALLOWED_ORIGIN:'',DCK_STORAGE_FILE:''},stdio:['ignore','pipe','pipe']});t.after(()=>child.kill());
await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('relay startup timeout')),5000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(timer);r()}});child.once('exit',()=>{clearTimeout(timer);j(Error('relay exited'))})});
const a=await peer(url,t),b=await peer(url,t);const aid=(await a.next('hello')).id,bid=(await b.next('hello')).id;
a.send({type:'create_room',name:'Alpha'});const room=await a.next('room_joined');b.send({type:'join_room',code:room.code,name:'Beta'});await b.next('room_joined');
// Invalid and redundant join attempts must not silently abandon the active party.
a.send({type:'join_room',code:'!',name:'Alpha'});await a.next('error',m=>m.message.includes('Room not found'));
a.send({type:'join_room',code:room.code,name:'Alpha'});await a.next('error',m=>m.message.includes('already in'));
a.send({type:'world_snapshot',world:{floor:1,enemies:[]}});assert.equal((await b.next('world_snapshot')).world.floor,1);
a.send({type:'trade_open',target:bid});const id=(await a.next('trade_state')).trade.id;await b.next('trade_state');
const tokenA='a'.repeat(32),tokenB='b'.repeat(32),offerA=[{item:'gold',qty:20},{item:'tonic',qty:2}],offerB=[{item:'torch',qty:3}];
a.send({type:'trade_offer',id,token:tokenA,offer:offerA});await a.next('trade_state',m=>m.trade.version===1);
b.send({type:'trade_offer',id,token:tokenB,offer:offerB});const v=(await a.next('trade_state',m=>m.trade.version===2)).trade.version;
a.send({type:'trade_accept',id,version:v-1});b.send({type:'trade_accept',id,version:v});const wait=await a.next('trade_state',m=>m.trade.peerAccepted);assert.equal(wait.trade.accepted,false);
a.send({type:'trade_accept',id,version:v});assert.deepEqual((await a.next('trade_end')).received,offerB);assert.deepEqual((await b.next('trade_end')).received,offerA);
b.send({type:'trade_recover',id,token:tokenA.slice(1)+'c'});await b.next('trade_recovery_unknown');a.send({type:'trade_recover',id,token:tokenA});assert.deepEqual((await a.next('trade_end')).received,offerB);
a.send({type:'trade_open',target:bid});const second=(await a.next('trade_state',m=>m.trade.id!==id)).trade.id;a.send({type:'trade_offer',id:second,token:tokenA,offer:offerA});await a.next('trade_state',m=>m.trade.id===second&&m.trade.version===1);
await b.disconnect();assert.equal((await a.next('trade_end',m=>m.id===second)).ok,false);
a.send({type:'world_snapshot',world:{floor:2,enemies:[]}});await a.disconnect();
const c=await peer(url,t);await c.next('hello');c.send({type:'resume_room',code:room.code,token:room.resumeToken});const resumed=await c.next('room_joined');assert.equal(resumed.host,aid);assert.equal(resumed.resumed,true);assert.equal((await c.next('world_snapshot')).world.floor,2);
});

test('persistent relay restart restores world and completed trade receipts',{timeout:45000},async t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dck-relay-')),file=path.join(dir,'state.json'),p=await port(),url='ws://127.0.0.1:'+p;
 let child;
 t.after(async()=>{if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill('SIGKILL');await done}fs.rmSync(dir,{recursive:true,force:true})});
 async function start(){child=spawn(process.execPath,['relay.js'],{env:{...process.env,PORT:String(p),ALLOWED_ORIGIN:'',DCK_STORAGE_FILE:file},stdio:['ignore','pipe','pipe']});await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('relay startup timeout')),5000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(timer);r()}});child.once('exit',()=>{clearTimeout(timer);j(Error('relay exited'))})})}
 await start();const a=await peer(url,t),b=await peer(url,t);const aid=(await a.next('hello')).id,bid=(await b.next('hello')).id;
 a.send({type:'create_room',name:'Alpha'});const ra=await a.next('room_joined');b.send({type:'join_room',code:ra.code,name:'Beta'});const rb=await b.next('room_joined');
 a.send({type:'world_snapshot',world:{floor:8,enemies:[]}});assert.equal((await b.next('world_snapshot')).world.floor,8);
 a.send({type:'player_state',player:{floor:8,x:15,y:9,hp:100,maxHp:100,mp:20,maxMp:80}});await b.next('player_state',m=>m.id===aid&&m.player.floor===8);
 b.send({type:'player_state',player:{floor:8,x:16,y:9,hp:100,maxHp:100,mp:20,maxMp:80}});assert.equal((await a.next('player_state',m=>m.id===bid&&m.player.floor===8)).player.maxMp,80);
 a.send({type:'trade_open',target:bid});const id=(await a.next('trade_state')).trade.id;
 const ta='1'.repeat(32),tb='2'.repeat(32),oa=[{item:'gold',qty:10}],ob=[{item:'tonic',qty:1}];
 a.send({type:'trade_offer',id,token:ta,offer:oa});await a.next('trade_state',m=>m.trade.version===1);
 b.send({type:'trade_offer',id,token:tb,offer:ob});await a.next('trade_state',m=>m.trade.version===2);
 a.send({type:'trade_accept',id,version:2});b.send({type:'trade_accept',id,version:2});assert.deepEqual((await a.next('trade_end')).received,ob);
 const delivery='d'.repeat(32),roundId='e'.repeat(32);
 a.send({type:'loot_bundle',target:bid,delivery,items:{gold:35,tonic:2}});
 await a.next('loot_stored');assert.equal((await b.next('loot_bundle')).items.gold,35);
 a.send({type:'round_result',target:bid,roundId,turn:2,damage:17,mana:-6,heal:0});
 await a.next('round_stored');assert.equal((await b.next('round_result')).damage,17);
 // Kill the relay before the guest acknowledges either durable delivery.
 const done=new Promise(r=>child.once('exit',r));child.kill('SIGKILL');await done;await start();
 const c=await peer(url,t);await c.next('hello');c.send({type:'resume_room',code:ra.code,token:rb.resumeToken});assert.equal((await c.next('room_joined')).host,aid);assert.equal((await c.next('world_snapshot')).world.floor,8);await c.next('host_paused');
 const replayLoot=await c.next('loot_bundle');assert.equal(replayLoot.delivery,delivery);assert.deepEqual(replayLoot.items,{gold:35,tonic:2});
 const replayRound=await c.next('round_result');assert.equal(replayRound.roundId,roundId);assert.equal(replayRound.turn,2);assert.equal(replayRound.damage,17);
 c.send({type:'loot_ack',delivery});c.send({type:'round_ack',roundId,turn:2});
 c.send({type:'trade_recover',id,token:tb});assert.deepEqual((await c.next('trade_end')).received,oa);
 const d=await peer(url,t);await d.next('hello');d.send({type:'resume_room',code:ra.code,token:ra.resumeToken});assert.equal((await d.next('room_joined')).resumed,true);await c.next('host_resumed');
});

test('four-player capacity and host-only world synchronization',{timeout:30000},async t=>{
 const p=await port(),url='ws://127.0.0.1:'+p;
 const child=spawn(process.execPath,['relay.js'],{env:{...process.env,PORT:String(p),ALLOWED_ORIGIN:'',DCK_STORAGE_FILE:''},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill());
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('relay startup timeout')),5000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(timer);resolve()}});child.once('exit',()=>{clearTimeout(timer);reject(Error('relay exited'))})});
 const host=await peer(url,t);await host.next('hello');
 host.send({type:'create_room',name:'Host'});const room=await host.next('room_joined');
 const guests=[];
 for(let i=0;i<3;i++){const g=await peer(url,t);await g.next('hello');g.send({type:'join_room',code:room.code,name:'Guest'+i});await g.next('room_joined');guests.push(g)}
 const extra=await peer(url,t);await extra.next('hello');extra.send({type:'join_room',code:room.code,name:'Extra'});await extra.next('error',m=>m.message.includes('full'));
 host.send({type:'world_snapshot',world:{floor:4,enemies:[]}});
 for(const g of guests)assert.equal((await g.next('world_snapshot')).world.floor,4);
 // Use an ordered player-state message as a barrier after the unauthorized snapshot.
 guests[0].send({type:'world_snapshot',world:{floor:18,enemies:[]}});
 guests[0].send({type:'player_state',player:{floor:4,x:15,y:9,hp:100,maxHp:100}});
 await host.next('player_state',m=>m.player.floor===4);
 const player={floor:4,x:15,y:9,hp:100,maxHp:100,hall:{index:17,x:8,y:3,wing:'storage'}};
 guests[0].send({type:'player_state',player});
 assert.deepEqual((await host.next('player_state',m=>m.player.hall)).player.hall,player.hall);
 guests[0].send({type:'combat_intent',action:'loot'});
 assert.deepEqual((await host.next('combat_intent',m=>m.action==='loot')).player.hall,player.hall);
 guests[0].send({type:'player_state',player:{...player,hall:{...player.hall,wing:'unknown'}}});
 assert.equal((await host.next('player_state',m=>m.player.hall)).player.hall.wing,null);
 host.send({type:'world_snapshot',world:{floor:5,enemies:[]}});
 for(const g of guests)assert.equal((await g.next('world_snapshot')).world.floor,5);
 guests[2].send({type:'leave_room'});
 await host.next('player_left');
 extra.send({type:'join_room',code:room.code,name:'Extra'});await extra.next('room_joined');
 assert.equal((await extra.next('world_snapshot')).world.floor,5);
});

test('combat and loot retries retain original payload and acknowledge only intended guest',{timeout:30000},async t=>{
 const p=await port(),url='ws://127.0.0.1:'+p;
 const child=spawn(process.execPath,['relay.js'],{env:{...process.env,PORT:String(p),ALLOWED_ORIGIN:'',DCK_STORAGE_FILE:''},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill());
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('relay startup timeout')),5000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(timer);resolve()}});child.once('exit',()=>{clearTimeout(timer);reject(Error('relay exited'))})});
 const host=await peer(url,t),guest=await peer(url,t),other=await peer(url,t);
 await host.next('hello');const target=(await guest.next('hello')).id;await other.next('hello');
 host.send({type:'create_room',name:'Host'});const room=await host.next('room_joined');
 for(const g of [guest,other]){g.send({type:'join_room',code:room.code});await g.next('room_joined')}
 const roundId='a'.repeat(32),delivery='b'.repeat(32);
 const round={type:'round_result',target,roundId,turn:1,damage:12,mana:-5,heal:0};
 host.send(round);await host.next('round_stored');assert.equal((await guest.next('round_result')).damage,12);
 const loot={type:'loot_bundle',target,delivery,items:{gold:20,tonic:1}};
 host.send(loot);await host.next('loot_stored');assert.equal((await guest.next('loot_bundle')).items.gold,20);
 other.send({type:'round_ack',roundId,turn:1});other.send({type:'loot_ack',delivery});
 other.send({type:'player_state',player:{floor:7,x:15,y:9,hp:100,maxHp:100}});
 await host.next('player_state',m=>m.player.floor===7);
 host.send({...round,damage:999});await host.next('round_stored');assert.equal((await guest.next('round_result')).damage,12);
 host.send({...loot,items:{gold:999}});await host.next('loot_stored');assert.equal((await guest.next('loot_bundle')).items.gold,20);
 guest.send({type:'round_ack',roundId,turn:1});guest.send({type:'loot_ack',delivery});
 guest.send({type:'player_state',player:{floor:8,x:15,y:9,hp:100,maxHp:100}});
 await host.next('player_state',m=>m.player.floor===8);
 // Acknowledgements are sent after verifying immutable retry payloads.
});
