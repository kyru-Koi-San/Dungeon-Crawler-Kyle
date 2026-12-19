'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function extract(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)}
const code=extract('function endTrade(','function acceptPartyAction(')+extract('function restoreReservedDrop(','function resolveGuestDrop(')+extract('function tradeRows(','function tradeMenu(')+extract('function receiveLoot(','function flushPartyLoot(')+extract('function awardBox(','function ridiculous(');
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(start){
 const state=start?clone(start):{gold:10,inventory:[{id:'tonic',qty:1},{id:'box-Bronze',qty:1}],pendingTrade:{id:'trade1',gold:5,held:[{id:'tonic',qty:2},{id:'torch',qty:1}],token:'token'}};
 let saved=clone(state),fail=false,writes=0,closed=0;const notices=[];
 const ctx={state,partyTrade:{id:'trade1'},tradeDraft:[{item:'gold',qty:5}],supplies:{tonic:{},torch:{}},recoverRankedGear(){return false},giveItem(id,qty){const item=state.inventory.find(i=>i.id===id);if(item)item.qty+=qty;else state.inventory.push({id,qty})},writeCampaign(){writes++;if(fail)throw Error('quota');saved=clone(state)},notify(v){notices.push(v)},render(){},closeModal(){closed++}};
 const end=vm.runInNewContext(code+';endTrade',ctx);
 return {state,end,ctx,notices,get saved(){return saved},get writes(){return writes},get closed(){return closed},set fail(v){fail=v}};
}
const success={id:'trade1',ok:true,received:[{item:'gold',qty:7},{item:'tonic',qty:2},{item:'torch',qty:1},{item:'box-Bronze',qty:2}]},cancel={id:'trade1',ok:false};
test('successful trade receipt applies gold and item stacks once across replay and reload',()=>{
 const f=fixture();assert.equal(f.end(success),true);f.end(success);
 assert.equal(f.state.gold,17);assert.deepEqual(clone(f.state.inventory),[{id:'tonic',qty:3},{id:'box-Bronze',qty:3},{id:'torch',qty:1}]);assert.equal(f.saved.pendingTrade,null);assert.equal(f.writes,1);
 const reloaded=fixture(f.saved);reloaded.end(success);assert.deepEqual(clone(reloaded.state),f.saved);assert.equal(reloaded.writes,0);
});
test('cancelled trade restores gold and both held stacks once',()=>{
 const f=fixture();f.end(cancel);f.end(cancel);assert.equal(f.state.gold,15);assert.equal(f.state.inventory.find(i=>i.id==='tonic').qty,3);assert.equal(f.state.inventory.find(i=>i.id==='torch').qty,1);assert.equal(f.saved.pendingTrade,null);assert.equal(f.writes,1);
});
for(const [label,receipt] of [['completed',success],['cancelled',cancel]]){
 test(label+' settlement rollback preserves reservation, exact inventory and gold until durable retry',()=>{
  const f=fixture(),before=clone(f.state);f.fail=true;
  assert.equal(f.end(receipt),false);assert.deepEqual(clone(f.state),before);assert.deepEqual(f.saved,before);assert.equal(f.ctx.partyTrade,null);assert.equal(f.closed,1);
  assert.ok(f.notices.every(s=>!/^Trade (completed|cancelled)\.|LOOT BOX AWARDED/.test(s)));
  assert.equal(f.end(receipt),false);assert.deepEqual(clone(f.state),before);
  f.fail=false;assert.equal(f.end(receipt),true);const settled=clone(f.state);assert.equal(f.saved.pendingTrade,null);assert.deepEqual(f.saved,settled);
  f.end(receipt);assert.deepEqual(clone(f.state),settled);assert.equal(f.writes,3);
 });
}
test('unrelated receipt cannot settle or mutate an outstanding reservation',()=>{
 const f=fixture(),before=clone(f.state);f.end({...success,id:'another-trade'});assert.deepEqual(clone(f.state),before);assert.equal(f.writes,0);assert.equal(f.closed,0);assert.deepEqual(f.notices,[]);
});
