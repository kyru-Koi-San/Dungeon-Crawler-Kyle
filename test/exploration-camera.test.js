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

const movementStart=source.indexOf('function followerTrailPose('),movementEnd=source.indexOf('function resetFollowerTrail(',movementStart);
assert.ok(movementStart>=0&&movementEnd>movementStart);
const {followerTrailPose,movementVector}=vm.runInNewContext(source.slice(movementStart,movementEnd)+';({followerTrailPose,movementVector})');
test('followers stay on the traveled cardinal path at a turn and settle without jumping backward',()=>{
 const trail=[{x:2,y:3},{x:2,y:4},{x:1,y:4}],leader={x:3,y:3},open=()=>true;
 for(const p of [0,.25,.5,1]){
  const first=followerTrailPose(trail,0,leader,p,open),second=followerTrailPose(trail,1,leader,p,open);
  assert.equal(first.x,2+p);assert.equal(first.y,3);assert.equal(first.dir,'side');
  assert.equal(second.x,2);assert.equal(second.y,4-p);assert.equal(second.dir,'up');
 }
 const committed=[leader,...trail];
 assert.equal(followerTrailPose(committed,0,{x:4,y:3},0,open).x,3);
 assert.equal(followerTrailPose(committed,1,{x:4,y:3},0,open).y,3);
});
test('followers never interpolate across missing or blocked trail tiles',()=>{
 const trail=[{x:2,y:3}];
 assert.equal(followerTrailPose(trail,0,{x:3,y:3},.5,x=>x!==3).x,2);
 assert.equal(followerTrailPose(trail,0,{x:5,y:3},.5,()=>true).x,2);
 assert.equal(followerTrailPose(trail,1,{x:3,y:3},.5,()=>true),null);
});
test('active joystick owns both axes and keyboard remains cardinal',()=>{
 for(const [jx,jy,keys,want] of [[1,0,{w:true},[1,0]],[0,-1,{d:true},[0,-1]],[0,0,{d:true,s:true},[0,1]],[0,0,{a:true,d:true},[0,0]]]){
  assert.deepEqual(Array.from(movementVector(jx,jy,keys)),want);
 }
});
