'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
const fixture=()=>({state:{chapter:'mine',floor:2,hp:100,maxHp:100,level:1,inventory:[],hall:{index:0},sanctuaries:[{}],collapseLeft:850},tiles:[[1]],seen:[[true]],entities:[],encounter:null});
test('checkpoint rejects recursive, cross-floor, dead and encounter snapshots',()=>{
 const e=engine(),current={floor:2};assert.equal(e.checkpointEligible(fixture(),current),true);
 for(const change of [{dead:true},{collapsed:true},{floor:3},{hp:0},{collapseLeft:0},{hall:{index:1}}]){const c=fixture();Object.assign(c.state,change);assert.equal(e.checkpointEligible(c,current),false)}
 const c=fixture();c.safeCheckpoint=fixture();assert.equal(e.checkpointEligible(c,current),false);
 const active=fixture();active.encounter={e:0};assert.equal(e.checkpointEligible(active,current),false);
});
test('unresolved party transaction snapshots are never eligible for solo restoration',()=>{
 const e=engine();
 for(const change of [{pendingTrade:{}},{pendingPartyDrop:{}},{pendingLootDeliveries:{a:{}}},{pendingPartyRounds:{a:{}}}]){const c=fixture();Object.assign(c.state,change);assert.equal(e.checkpointHasPartyTransactions(c.state),true);assert.equal(e.checkpointEligible(c,{floor:2}),false)}
 const c=fixture();Object.assign(c.state,{pendingTrade:null,pendingPartyDrop:null,pendingLootDeliveries:{},pendingPartyRounds:{}});assert.equal(e.checkpointEligible(c,{floor:2}),true);
});
