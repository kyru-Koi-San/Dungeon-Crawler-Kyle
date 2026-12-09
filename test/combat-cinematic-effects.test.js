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
