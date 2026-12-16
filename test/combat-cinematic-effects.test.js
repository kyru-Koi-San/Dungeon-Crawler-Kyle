'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const a=source.indexOf('function combatAccentPlan('),b=source.indexOf('function combatEffect(',a);
assert.ok(a>=0&&b>a);
const api=vm.runInNewContext(source.slice(a,b)+';({combatAccentPlan,paintCombatAccents})');
const kinds=['impact','slash','heal','shield','lightning','vortex','poison','burst','arrow'];
test('combat accents are deterministic, bounded and differentiated',()=>{
 const signatures=new Set();
 for(const kind of kinds){
  const p=api.combatAccentPlan(kind,.4);
  assert.deepEqual(p,api.combatAccentPlan(kind,.4));
  assert.ok(p.motes.length>0&&p.motes.length<=12);
  assert.ok(p.motes.every(m=>Number.isFinite(m.x)&&Number.isFinite(m.y)&&Math.abs(m.x)<=55&&Math.abs(m.y)<=55));
  signatures.add(JSON.stringify(p));
  assert.equal(api.combatAccentPlan(kind,2).alpha,0);
  assert.equal(api.combatAccentPlan(kind,NaN).p,0);
  assert.equal(api.combatAccentPlan(kind,.4,true).motes.length,0);
 }
 // Arrow and slash have different geometry; overlapping neutral burst families are intentional.
 assert.ok(signatures.size>=7);
});
function canvas(){
 const ops=[],g={save(){ops.push('save')},restore(){ops.push('restore')},beginPath(){},ellipse(){ops.push('seal')},stroke(){},fillRect(){ops.push('pixel')}};
 return {ops,g};
}
test('seal and particle rendering preserves canvas state and reduced motion',()=>{
 for(const kind of kinds){
  const {ops,g}=canvas();api.paintCombatAccents(g,kind,'#aaa',.4);
  assert.equal(ops[0],'save');assert.equal(ops.at(-1),'restore');assert.ok(ops.length<=32);
  const calm=canvas();api.paintCombatAccents(calm.g,kind,'#aaa',.4,true);
  assert.equal(calm.ops.includes('seal'),['heal','shield','vortex'].includes(kind));
  assert.ok(calm.ops.length<=10);
 }
 const {g,ops}=canvas();g.fillRect=()=>{throw Error('canvas fault')};
 assert.throws(()=>api.paintCombatAccents(g,'impact','#aaa',.4),/canvas fault/);
 assert.equal(ops.at(-1),'restore');
});
test('projectile paint failure removes overlay and settles the promise',async()=>{
 const a=source.indexOf('function animateCounterProjectile('),b=source.indexOf('function presentCreatureCounter(',a);
 let removed=0,tick;
 const c={setAttribute(){},style:{},getContext(){return {setTransform(){throw Error('paint failed')}}},remove(){removed++}};
 const projectile=vm.runInNewContext(source.slice(a,b)+';animateCounterProjectile',{
  document:{createElement(){return c}},performance:{now:()=>0},battleTargetPoint:(_s,t)=>({x:t==='hero'?40:180,y:70}),requestAnimationFrame(fn){tick=fn},console:{warn(){}}
 });
 const result=projectile({appendChild(){}},{},{color:'#fff'},'orb',320,()=>true,true);
 tick(100);assert.equal(await result,false);assert.equal(removed,1);
});
test('a late first frame still shows a complete bow flight and removes the overlay once',async()=>{
 const a=source.indexOf('function animateCounterProjectile('),b=source.indexOf('function presentCreatureCounter(',a);
 const positions=[],frames=[];
 let removed=0;
 const g={setTransform(){},clearRect(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},fill(){},
  fillRect(x,y,w,h){if(w===21&&h===2)positions.push(240-x)}};
 const canvas={setAttribute(){},style:{},getContext:()=>g,remove(){removed++}};
 const projectile=vm.runInNewContext(source.slice(a,b)+';animateCounterProjectile',{
  document:{createElement:()=>canvas},performance:{now:()=>0},battleTargetPoint:(_,target)=>({x:target==='hero'?40:180,y:70}),
  requestAnimationFrame:fn=>frames.push(fn)
 });
 const result=projectile({appendChild(){}},{},{color:'#fff'},'arrow',240,()=>true,true);
 for(const now of [500,620,740])frames.shift()(now);
 assert.deepEqual(positions,[40,110,180]);
 assert.equal(await result,true);
 assert.equal(removed,1);
 assert.equal(frames.length,0);
});
test('slow guardian frames show anticipation, contact and recovery without replaying after suspension',()=>{
 const pose=source.slice(source.indexOf('function guardianAttackPose('),source.indexOf('function animateGuardianCounter('));
 const present=source.slice(source.indexOf('function presentCreatureCounter('),source.indexOf('function presentResolvedTurn('));
 const img={isConnected:true,src:'idle'},enemy={boss:true},battle={e:enemy},frames=[];
 const stage={isConnected:true,querySelector:q=>q==='.opponent img'?img:null};
 let requestedAt=1210;
 const show=vm.runInNewContext(pose+present+';presentCreatureCounter',{
  state:{floor:3},bossFight:battle,counterVisualRuns:new WeakMap(),ambientMotion:{matches:false},
  guardianCounterStyle:()=>({duration:600}),guardianSprite:(_,frame,pose)=>({pose}),
  duelCreatureArt:(_,art)=>({toDataURL:()=>String(art.pose)}),animateGuardianCounter(){},
  performance:{now:()=>requestedAt},requestAnimationFrame:cb=>frames.push(cb)
 });
 show(stage,battle,enemy,'Guard',1);
 for(const [now,expected] of [[1500,'0'],[1790,'1'],[2080,'2'],[2370,'3'],[2660,'idle']]){
  frames.shift()(now);
  assert.equal(img.src,expected);
 }
 assert.equal(frames.length,0);
 requestedAt=0;
 show(stage,battle,enemy,'Guard',1);
 frames.shift()(200);
 frames.shift()(3000);
 assert.equal(img.src,'idle');
 assert.equal(frames.length,0);
 // Suspension can happen before any frame has been drawn.
 show(stage,battle,enemy,'Guard',1);
 frames.shift()(3000);
 assert.equal(img.src,'idle');
 assert.equal(frames.length,0);
});
