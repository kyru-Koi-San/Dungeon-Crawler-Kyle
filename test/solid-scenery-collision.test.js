'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
function extract(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start,'source section exists: '+first);
 return source.slice(start,end);
}
function fixture({scenery=[],breakables=[]}={}){
 const state={chapter:'mine',x:4,y:4,facing:'down',scenery,breakables};
 const context={state,entities:[],bossFight:null,pauseStarted:null,step:null,stepCount:0,
  window:{},modalOpen:()=>false,strideDuration:()=>100,submerged:()=>false,
  tile:()=>1,hallWalkable:()=>true,cityInteriorWalkable:()=>true,
  personalMenusLocked:()=>false,leaveHall(){},sanctuaryAt:()=>false,
  inArena:()=>false,hazardAt:()=>false};
 const sourceCode=extract('function solid(x,y){','let mapRevealRevision=')+
  extract('function move(dx,dy,start=performance.now()){','function finishStep(')+
  ';({solid,move,get step(){return step}})';
 return vm.runInNewContext(sourceCode,context);
}
test('03.07 intact scenery occupies its tile and blocks crawler movement',()=>{
 const api=fixture({scenery:[{x:5,y:4,art:1}]});
 assert.equal(api.solid(5,4),true);
 api.move(1,0);
 assert.equal(api.solid(5,4),true);
 assert.equal(api.step,null);
});
test('03.07 scenery outside the solid prop art set remains traversable',()=>{
 const api=fixture({scenery:[{x:5,y:4,art:6}]});
 assert.equal(api.solid(5,4),false);
 assert.notEqual(api.step,null);
 api.move(1,0);
 assert.equal(api.solid(5,4),false);
 assert.notEqual(api.step,null);
});
test('03.07 intact breakables block movement and broken breakables release the tile',()=>{
 const prop={x:5,y:4,solid:true,broken:false};
 const api=fixture({breakables:[prop]});
 assert.equal(api.solid(5,4),true);
 api.move(1,0);
 assert.equal(api.solid(5,4),true);
 prop.broken=true;
 assert.equal(api.solid(5,4),false);
 api.move(1,0);
});
