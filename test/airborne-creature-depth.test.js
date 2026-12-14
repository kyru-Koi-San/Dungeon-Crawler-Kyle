'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const test=require('node:test');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('function creatureFlightLift('),end=source.indexOf('function drawEnemy(',start);
assert.ok(start>=0&&end>start);
const lift=vm.runInNewContext(source.slice(start,end)+'\ncreatureFlightLift');
const winged=['bat','prism-moth','crypt-moth'];
const drones=['signal-drone','beacon-drone'];
test('flying creature lift is bounded, moves over time, and never changes ground species or guardians',()=>{
 for(const base of [...winged,...drones]){
  const heights=new Set();
  for(let t=0;t<=2400;t+=20){
   const h=lift(base,false,t,4,5,0);
   assert.ok(Number.isInteger(h)&&h>=2&&h<=7);
   heights.add(h);
   assert.equal(lift(base,true,t,4,5,0),0);
  }
  assert.ok(heights.size>=3);
 }
 for(const base of ['sewer-rat','dingo','flood-grub','wraith','mimic','copper-golem'])assert.equal(lift(base,false,300,4,5,.5),0);
});
test('winged strike lowers the rendered body and recovers, drones stay stable during strikes',()=>{
 for(const base of winged){
  const t=125*Math.PI/2;
  assert.ok(lift(base,false,t,0,0,.5)<lift(base,false,t,0,0,0));
  assert.equal(lift(base,false,t,0,0,1),lift(base,false,t,0,0,0));
 }
 for(const base of drones)assert.equal(lift(base,false,300,4,5,.5),lift(base,false,300,4,5,0));
});
test('reduced motion keeps a static elevation and field render leaves the shadow on the ground',()=>{
 for(const base of [...winged,...drones]){
  const expected=drones.includes(base)?6:5;
  for(const t of [0,100,500,3000])for(const strike of [0,.5,1])assert.equal(lift(base,false,t,4,5,strike,true),expected);
 }
 const draw=source.slice(end,source.indexOf('const ambientMotion=',end));
 assert.match(draw,/paintCreatureShadow\(x,y,w,h,light\)/);
 assert.match(draw,/Math\.round\(y\+dyAttack\/attackDistance\*lunge-flightLift\)/);
 assert.match(draw,/const barY=y-h-3-flightLift/);
 assert.match(draw,/y-h-9-flightLift/);
});
