'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('taller foreground walls preserve original crown and add opaque masonry only on discovered approaches',()=>{
 const a=source.indexOf('function wallCapProfile('),b=source.indexOf('function drawFieldLoot(',a),p=source.indexOf('const floorArchitecture='),q=source.indexOf('];',p)+2;
 assert.ok(a>=0&&b>a&&p>=0&&q>p);
 const ops=[],ctx={fillRect(...v){ops.push([...v,this.fillStyle])}},state={floor:1},seen=Array.from({length:5},()=>Array(14).fill(false));
 const api=vm.runInNewContext(source.slice(p,q)+'\n'+source.slice(a,b)+';({paintForegroundWall,paintWallCrown,floorArchitecture})',{ctx,state,seen,TILE:32});
 for(let floor=1;floor<=18;floor++)for(let x=0;x<12;x++)for(const y of [0,1,3]){
  state.floor=floor;const kind=api.floorArchitecture[floor-1][0],px=x*32,py=y*32;
  ops.length=0;api.paintWallCrown(ctx,px,py,kind,(x+y)%12);const prior=ops.slice();
  for(const discovered of [false,true]){
   if(y>0)seen[y-1][x]=discovered;
   ops.length=0;api.paintForegroundWall(x,y);
   if(!discovered||y===0){assert.deepEqual(ops,prior);continue}
   const extension=ops.slice(0,ops.length-prior.length);
   assert.equal(extension.length,4);assert.deepEqual(ops.slice(4),prior);
   assert.ok(extension.some(([a,b,w,h])=>a===px&&b===py-12&&w===32&&h===4));
   assert.ok(extension.every(([a,b,w,h,color])=>a>=px&&a+w<=px+32&&b>=py-12&&b+h<=py-8&&w>0&&h>0&&/^#[0-9a-f]{6}$/i.test(color)));
  }
 }
});
