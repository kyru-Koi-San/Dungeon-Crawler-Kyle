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
test('relief cache is bounded to direction and palette parity, with immutable geometry',()=>{
 const e=engine(),edges={south:true,west:false,east:true};const r=e.wallReliefRects(edges,0);
 for(let i=0;i<128;i+=2)assert.strictEqual(e.wallReliefRects(edges,i),r);
 assert.notStrictEqual(e.wallReliefRects(edges,1),r);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r[0]));
});
test('undiscovered floors and out-of-bounds cells never activate relief',()=>{
 const e=engine(),grid=[[2,2,2],[1,2,3],[2,1,2]],seen=[[false,false,false],[false,true,true],[false,false,false]];
 const flags=()=>JSON.stringify(e.discoveredWallEdges(grid,seen,1,1));
 assert.equal(flags(),JSON.stringify({south:false,west:false,east:true}));
 seen[1][0]=true;seen[2][1]=true;assert.equal(flags(),JSON.stringify({south:true,west:true,east:true}));
 assert.equal(JSON.stringify(e.discoveredWallEdges(grid,seen,0,0)),JSON.stringify({south:true,west:false,east:false}));
});

test('early-floor masonry palettes share bounded geometry and preserve floor-one colors',()=>{
 const e=engine(),shapes=new Set(),palettes=new Set();
 for(let floor=1;floor<=3;floor++)for(let mask=0;mask<8;mask++)for(let variant=0;variant<12;variant++){
  const edges={south:!!(mask&1),west:!!(mask&2),east:!!(mask&4)};
  const rects=e.wallReliefRects(edges,variant,floor),original=e.wallReliefRects(edges,variant,1);
  shapes.add(rects);palettes.add(rects[0].color);
  assert.deepEqual(Array.from(rects,r=>[r.x,r.y,r.w,r.h]),Array.from(original,r=>[r.x,r.y,r.w,r.h]));
  assert.ok(rects.every(r=>/^#[0-9a-f]{6}$/.test(r.color)&&r.x>=0&&r.y>=0&&r.x+r.w<=32&&r.y+r.h<=32));
  assert.strictEqual(e.wallReliefRects(edges,variant+2,floor),rects);
  const painted=[],g={fillStyle:'',fillRect(x,y,w,h){painted.push([x,y,w,h,this.fillStyle])}};
  e.paintFirstFloorRelief(g,32,64,edges,variant,floor);
  assert.deepEqual(painted,Array.from(rects,r=>[32+r.x,64+r.y,r.w,r.h,r.color]));
 }
 assert.equal(shapes.size,48);assert.equal(palettes.size,3);
 assert.equal(e.wallReliefRects({},0,1)[0].color,'#77736b');
 assert.strictEqual(e.wallReliefRects({},0,99),e.wallReliefRects({},0,1));
});
