'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
test('floor-one relief is pixel-aligned, bounded and directional',()=>{
 const e=engine();
 for(let mask=0;mask<8;mask++){
  const edges={south:!!(mask&1),west:!!(mask&2),east:!!(mask&4)};
  for(let variant=0;variant<12;variant++){
   const rects=e.wallReliefRects(edges,variant);
   for(const r of rects){assert.ok([r.x,r.y,r.w,r.h].every(Number.isInteger));assert.ok(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=32&&r.y+r.h<=32)}
   const painted=[],g={fillStyle:'',fillRect(x,y,w,h){painted.push([x,y,w,h,this.fillStyle])}};
   e.paintFirstFloorRelief(g,64,96,edges,variant);
   assert.deepEqual(painted,Array.from(rects,r=>[64+r.x,96+r.y,r.w,r.h,r.color]));
  }
 }
 assert.ok(e.wallReliefRects({south:true}).length>e.wallReliefRects({}).length);
 assert.notEqual(JSON.stringify(e.wallReliefRects({east:true})),JSON.stringify(e.wallReliefRects({west:true})));
});
