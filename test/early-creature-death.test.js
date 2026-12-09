'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const earlyCreatureDeathStyles='),end=source.indexOf('function spriteDraw(',start);
assert.ok(start>=0&&end>start);
const api=vm.runInNewContext(source.slice(start,end)+';({deathStyle,earlyCreatureDeathPose,creatureDeathPhase,paintEarlyDeathTrace})',{enemySprite:e=>e.sprite});
test('early species have unique settle silhouettes; guardians and other families retain old styles',()=>{
 const species=['sewer-rat','dingo','goblin','mire-leprechaun','flood-grub'];
 const styles=species.map(sprite=>api.deathStyle({sprite}));assert.equal(new Set(styles).size,5);
 assert.equal(new Set(styles.map(s=>JSON.stringify(api.earlyCreatureDeathPose(s,1)))).size,5);
 assert.equal(api.deathStyle({sprite:'goblin',hostileCrawler:true}),'crawler');
 assert.equal(api.deathStyle({sprite:'flood-grub',boss:true}),'ooze');
 assert.equal(api.deathStyle({sprite:'wraith'}),'spirit');
 for(const style of styles)for(let i=0;i<=20;i++){
  const t=i/20,p=api.earlyCreatureDeathPose(style,t),q=api.earlyCreatureDeathPose(style,t,-1);
  assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.sx>0&&p.sy>0);
  assert.ok(Math.abs(p.x)<=4&&Math.abs(p.y)<=4&&Math.abs(p.rotation)<=1.31);
  assert.equal(p.x+q.x,0);assert.equal(p.rotation+q.rotation,0);
 }
});
test('reduced motion, reload and completed death use the same stable settled pose',()=>{
 for(const sprite of ['sewer-rat','dingo','goblin','mire-leprechaun','flood-grub']){
  const style=api.deathStyle({sprite}),phase=api.creatureDeathPhase(style,0),d=phase.duration;
  assert.equal(phase.t,0);assert.equal(api.creatureDeathPhase(style,d/2).ease,.5);
  for(const end of [api.creatureDeathPhase(style,d),api.creatureDeathPhase(style,Infinity),api.creatureDeathPhase(style,0,true)]){
   assert.equal(end.ease,1);assert.equal(end.t,1);
  }
  const calls=[],ctx={save(){},restore(){},fillRect(...a){calls.push(a)}};
  api.paintEarlyDeathTrace(ctx,style,.5,.5,3);assert.ok(calls.length>=3);
  assert.ok(calls.every(([x,y,w,h])=>x>=-16&&x+w<=16&&y>=-16&&y+h<=9));
  calls.length=0;api.paintEarlyDeathTrace(ctx,style,1,1,3);assert.equal(calls.length,0);
 }
});
