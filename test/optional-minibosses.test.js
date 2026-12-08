'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
for(const floor of [1,2,3])test('floor '+floor+' places distinct optional minibosses away from entry and protected services',()=>{
 const g=engine();g.setup(floor);g.generate();
 const {state,entities,tiles}=g.snapshot(),bosses=entities.filter(e=>e.optionalMiniboss);
 assert.equal(bosses.length,2);assert.notEqual(bosses[0].name,bosses[1].name);assert.notEqual(bosses[0].minibossId,bosses[1].minibossId);
 assert.equal(entities.filter(e=>e.boss).length,floor===3?1:0);
 for(const e of bosses){
  assert.equal(e.boss,false);assert.equal(e.localBoss,true);assert.equal(tiles[e.y][e.x],1);assert.equal(g.solid(e.x,e.y),false);assert.equal(g.sanctuaryAt(e.x,e.y),undefined);
  assert.ok(Math.hypot(e.x-state.x,e.y-state.y)>=16);assert.ok(e.max<g.guardianBalance(3).hp);
  assert.equal(g.territoryProfile(e).radius,4);assert.notEqual(g.bossIntent({e,turn:1}),g.bossIntent({e,turn:3}));
  for(const q of state.sanctuaries)if(q.door)assert.ok(Math.hypot(e.x-q.door.x,e.y-q.door.y)>=10);
 }
 assert.ok(Math.hypot(bosses[0].x-bosses[1].x,bosses[0].y-bosses[1].y)>=24);
 const dead=bosses[0];dead.alive=false;dead.hp=0;g.populateOptionalMinibosses();assert.equal(entities.filter(e=>e.optionalMiniboss).length,2);
 g.writeCampaign();assert.ok(g.load());const restored=g.snapshot().entities.find(e=>e.minibossId===dead.minibossId);assert.equal(restored.alive,false);
});
