'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('function explorationCamera('),end=source.indexOf('function paintForegroundWall(',start);
assert.ok(start>=0&&end>start);
const {explorationCamera,paintDepthQueue}=vm.runInNewContext(source.slice(start,end)+';({explorationCamera,paintDepthQueue})');
test('fixed overhead camera keeps the interpolated hero anchored on portrait, landscape and desktop',()=>{
 for(const [w,h,z] of [[390,250,1.32],[852,280,1.12],[960,600,2]])for(const [x,y] of [[4,7],[4.5,7],[4.5,7.5]]){
  const a=explorationCamera(x,y,w,h,z,32,'mine');
  assert.ok(Math.abs((x*32+16-a.camX)*a.scaleX-w*.5)<=.51);
  assert.ok(Math.abs((y*32+17.6-a.camY)*a.scaleY-h*.54)<=.51);
  assert.equal(a.scaleY,a.scaleX*.84);
  assert.ok(Math.abs(a.height*a.scaleY-h)<1e-8);
  assert.ok(Math.abs(a.width*a.scaleX-w)<1e-8);
 }
});
test('north-to-south foot-depth order is stable at equal depth',()=>{
 const seq=[];
 paintDepthQueue([{y:3,order:0,paint:()=>seq.push('south')},{y:1,order:1,paint:()=>seq.push('north')},{y:3,order:2,paint:()=>seq.push('tie')}]);
 assert.deepEqual(seq,['north','south','tie']);
});
test('non-field projection remains uncompressed',()=>{
 const a=explorationCamera(3,4,400,300,2,32,'create');
 assert.equal(a.scaleY,a.scaleX);
});
