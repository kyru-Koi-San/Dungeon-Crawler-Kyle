'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const earlyFloorTrimCache='),end=source.indexOf('function paintTileDepth(',start);
assert.ok(start>=0&&end>start);
const api=vm.runInNewContext(source.slice(start,end)+';({earlyFloorTrimEdges,earlyFloorTrimRects,paintEarlyFloorTrim,earlyFloorTrimCache})');
test('early floor trim is distinct, bounded, cached and leaves the central walking area clear',()=>{
 const colors=new Set();
 for(let floor=1;floor<=3;floor++)for(let mask=0;mask<16;mask++)for(let parity=0;parity<2;parity++){
  const edges={north:!!(mask&1),west:!!(mask&2),east:!!(mask&4),south:!!(mask&8)};
  const rects=api.earlyFloorTrimRects(floor,edges,parity);
  assert.strictEqual(rects,api.earlyFloorTrimRects(floor,edges,parity+2));
  assert.ok(Object.isFrozen(rects));
  for(const r of rects){assert.ok(Object.isFrozen(r));assert.ok([r.x,r.y,r.w,r.h].every(Number.isInteger));assert.ok(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=32&&r.y+r.h<=32);assert.ok(r.x+r.w<=3||r.x>=29||r.y+r.h<=5||r.y>=29);}
  if(mask===1&&parity===0)colors.add(rects[2].color);
 }
 assert.equal(colors.size,3);assert.equal(api.earlyFloorTrimCache.size,96);assert.equal(api.earlyFloorTrimRects(4,{north:true}).length,0);
});
test('trim never paints an unknown tile or reads an undiscovered neighbor as an edge',()=>{
 const grid=[[2,2,2],[2,1,2],[2,2,2]],seen=[[false,false,false],[false,true,false],[false,false,false]],calls=[];
 const ctx={fillStyle:'',fillRect(...r){calls.push(r)}};
 api.paintEarlyFloorTrim(ctx,2,1,1,grid,seen);assert.equal(calls.length,0);
 seen[0][1]=true;api.paintEarlyFloorTrim(ctx,2,1,1,grid,seen);assert.ok(calls.length>0);assert.ok(calls.every(([x,y,w,h])=>x>=32&&y>=32&&x+w<=64&&y+h<=37));
 calls.length=0;seen[1][1]=false;api.paintEarlyFloorTrim(ctx,2,1,1,grid,seen);assert.equal(calls.length,0);
});
