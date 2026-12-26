'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');

function extract(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return source.slice(a,b);
}

test('03.07 intact breakables render raised top planes and shaded side returns by material',()=>{
 const calls=[];
 const ctx={fillStyle:'',save(){},restore(){},fillRect(x,y,w,h){calls.push({x,y,w,h,color:this.fillStyle})}};
 const paint=vm.runInNewContext(
  extract('function paintBreakable(p)','const guardianArenaSizes=')+'\\npaintBreakable',
  {ctx,TILE:32,state:{floor:2},ambientMotion:{matches:true},performance:{now:()=>1000}}
 );
 const profiles={
  crate:['#f3c585','#51331f'],
  'supply chest':['#f3c585','#51331f'],
  'broken desk':['#f3c585','#51331f'],
  'rusted cabinet':['#bdc2be','#353943'],
  'cracked cache wall':['#bdc2be','#353943'],
  barrel:['#c1a17b','#473528'],
  urn:['#c1a17b','#473528'],
  'stone effigy':['#d0cec0','#494d50'],
  'ore deposit':['#b5d0cb','#363740'],
  barricade:['#c7a77a','#423126']
 };
 for(const [kind,[top,side]] of Object.entries(profiles)){
  calls.length=0;paint({x:4,y:7,kind,hp:3,maxHp:3,broken:false});
  assert.ok(calls.some(c=>c.color===top),kind+' should expose a lit top plane');
  assert.ok(calls.some(c=>c.color===side),kind+' should expose a shaded side/return');
  const allowedRightEdge=kind==='cracked cache wall'?5*32+1:5*32;
  assert.ok(calls.every(c=>c.x>=4*32&&c.y>=7*32&&c.x+c.w<=allowedRightEdge&&c.y+c.h<=8*32),kind+' paint must remain in its tile (the cache-wall bevel may overhang one pixel)');
 }
});

test('03.07 contact shadows are layered, directional-footprint-sized ground pixels',()=>{
 const shadow=vm.runInNewContext(
  extract('const sceneryShadowFootprints=','function wallCapProfile(')+'\\n({paintSceneryContactShadow,sceneryShadowFootprints})',
  {}
 );
 for(let art=0;art<shadow.sceneryShadowFootprints.length;art++){
  const calls=[],g={fillStyle:'',fillRect(x,y,w,h){calls.push({x,y,w,h,color:this.fillStyle})}};
  assert.equal(shadow.paintSceneryContactShadow(g,3,5,art),true);
  assert.equal(calls.length,3);
  assert.equal(new Set(calls.map(c=>c.color)).size,3);
  for(const c of calls)assert.ok(c.x>=96&&c.y>=160&&c.x+c.w<=128&&c.y+c.h<=192);
 }
 assert.equal(shadow.paintSceneryContactShadow({fillRect(){}},0,0,99),false);
});

test('03.07 intact props block their tile, broken props release it, and placement preserves a clear ring',()=>{
 const tiles=Array.from({length:48},()=>Array(72).fill(1));
 const state={breakables:[{x:2,y:3,solid:true,broken:false}],scenery:[]};
 const world=vm.runInNewContext(
  extract('function tile(x,y){','let mapRevealRevision=')+'\\n({tile,solid})',
  {state,tiles,bossFight:false}
 );
 assert.equal(world.tile(2,3),1);
 assert.equal(world.solid(2,3),true,'intact breakable must block its walkable base tile');
 state.breakables[0].broken=true;
 assert.equal(world.tile(2,3),1,'underlying floor remains walkable');
 assert.equal(world.solid(2,3),false,'broken prop must release its tile');

 const ring=vm.runInNewContext(
  extract('function clearPropRing(x,y){','function populateSecrets()')+'\\nclearPropRing',
  {tile:world.tile,solid:world.solid,sanctuaryAt:()=>false,inArena:()=>false,hazardAt:()=>false}
 );
 assert.equal(ring(5,5),true,'candidate placement has a clear 3x3 walkable ring');
 state.breakables.push({x:6,y:5,solid:true,broken:false});
 assert.equal(ring(5,5),false,'an actual neighboring solid prop invalidates the placement ring');
});

test('03.07 renderer paints ground shadows before y-sorted obstacle sprites and actors',()=>{
 const shadowStart=source.indexOf('for(const p of state.breakables||[])');
 const shadowEnd=source.indexOf('for(const d of state.discoveries||[])',shadowStart);
 assert.ok(shadowStart>=0&&shadowEnd>shadowStart);
 const section=source.slice(shadowStart,shadowEnd);
 assert.ok(section.indexOf('paintSceneryContactShadow(ctx,p.x,p.y,shadowArt)')<
           section.indexOf('enqueue(p.y+.86,()=>paintBreakable(p))'));
 assert.match(source,/function paintDepthQueue\\(queue\\)\\{queue\\.sort\\(\\(a,b\\)=>a\\.y-b\\.y\\|\\|a\\.order-b\\.order\\)/);
 assert.ok(source.includes('function paintDepthQueue(queue){queue.sort((a,b)=>a.y-b.y||a.order-b.order)'), 'depth queue uses stable y/order sorting');
 assert.ok(source.includes('function solid(x,y){return !!state.breakables?.some'), 'solid tiles include intact breakables');
});
