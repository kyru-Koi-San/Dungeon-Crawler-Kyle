'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function extract(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)}
const code=extract('function endTrade(','function acceptPartyAction(')+extract('function restoreReservedDrop(','function resolveGuestDrop(')+extract('function persistCampaign()','\n');
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const state={gold:10,inventory:[{id:'tonic',qty:1}],pendingTrade:{id:'trade1',gold:5,held:[{id:'tonic',qty:2}],token:'token'}};
 let saved=clone(state),fail=false;
 const ctx={state,partyTrade:null,tradeDraft:[],tradeRows:v=>v,receiveLoot(bundle){state.gold+=bundle.gold||0;},writeCampaign(){if(fail)throw Error('quota');saved=clone(state)},flushPartyRounds(){},notify(){},render(){},closeModal(){}};
 const end=vm.runInNewContext(code+';endTrade',ctx);
 return {state,end,get saved(){return saved},set fail(v){fail=v}};
}
test('successful trade receipt replay does not credit gold twice',()=>{
 const f=fixture(),d={id:'trade1',ok:true,received:[{item:'gold',qty:7}]};
 f.end(d);f.end(d);assert.equal(f.state.gold,17);assert.equal(f.saved.gold,17);assert.equal(f.saved.pendingTrade,null);
});
test('cancelled trade receipt replay returns reserved items and gold only once',()=>{
 const f=fixture(),d={id:'trade1',ok:false};
 f.end(d);f.end(d);assert.equal(f.state.gold,15);assert.equal(f.state.inventory[0].qty,3);assert.equal(f.saved.pendingTrade,null);
});
test('failed trade settlement save must retain the reservation for a durable retry',{todo:'Known candidate defect: endTrade clears pendingTrade before persistCampaign silently catches quota failure'},()=>{
 const f=fixture(),before=clone(f.state),d={id:'trade1',ok:true,received:[{item:'gold',qty:7}]};
 f.fail=true;f.end(d);
 assert.deepEqual(clone(f.state),before);
 f.fail=false;f.end(d);assert.equal(f.saved.gold,17);assert.equal(f.saved.pendingTrade,null);
});
