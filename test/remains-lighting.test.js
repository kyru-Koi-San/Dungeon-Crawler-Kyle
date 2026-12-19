'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const test=require('node:test');
const source=fs.readFileSync('game.js','utf8');
function extract(start,end){
 const a=source.indexOf('function '+start+'('),b=source.indexOf('function '+end+'(',a+1);
 assert.ok(a>=0&&b>a);
 return source.slice(a,b);
}
function fixture(style,light,age=Infinity){
 const calls=[],stack=[];
 const ctx={filter:'none',globalAlpha:1,fillStyle:'',save(){stack.push([this.filter,this.globalAlpha,this.fillStyle]);calls.push(['save']);},restore(){assert.ok(stack.length);[this.filter,this.globalAlpha,this.fillStyle]=stack.pop();calls.push(['restore']);},fillRect(...a){calls.push(['fillRect',this.filter,...a]);}};
 for(const name of ['beginPath','rect','clip','ellipse','fill','translate'])ctx[name]=(...a)=>calls.push([name,...a]);
 let samples=0;
 const {drawRemains}=vm.runInNewContext(extract('creatureDeathPhase','spriteDraw')+extract('creatureSpriteFilter','paintCreatureShadow')+'\n({drawRemains})',{
  ctx,TILE:32,deathStyle:()=>style,creatureDeathClocks:new Map(),performance:{now:()=>1000},
  ambientMotion:{matches:false},creatureRenderSize:()=>({w:40,h:50}),
  creatureLightSample:()=>{samples++;return light;},
  drawCorpseSprite:(e,s,t,l)=>calls.push(['sprite',s,t,l]),
  earlyCreatureDeathPose:()=>false,
 });
 const e={x:2,y:3};
 // The clock map is empty, which intentionally exercises settled/reloaded remains.
 drawRemains(e);
 assert.equal(stack.length,0);
 assert.equal(ctx.filter,'none');
 return {calls,samples};
}
test('settled creature shadows project away from light and stay inside the tile',()=>{
 const light={brightness:1.12,dx:1,dy:0,strength:.8};
 const {calls,samples}=fixture('machine',light);
 assert.equal(samples,1);
 assert.deepEqual(calls.find(c=>c[0]==='rect'),['rect',64,96,32,32]);
 const ellipses=calls.filter(c=>c[0]==='ellipse');
 assert.equal(ellipses.length,2);
 assert.equal(ellipses[0][1],84.8);
 assert.equal(ellipses[1][1],80);
 assert.ok(calls.findIndex(c=>c[0]==='clip')<calls.findIndex(c=>c[0]==='ellipse'));
 assert.equal(calls.find(c=>c[0]==='sprite')[3],light);
 assert.ok(calls.filter(c=>c[0]==='fillRect').every(c=>c[1]==='brightness(1.12)'));
});
test('neutral remains keep only the original centered ground shadow',()=>{
 const {calls}=fixture('fallen',{brightness:1,dx:0,dy:0,strength:0});
 assert.deepEqual(calls.filter(c=>c[0]==='ellipse').map(c=>c.slice(1,3)),[[80,120]]);
});
test('bones, spirit and ooze fragments share the same local brightness',()=>{
 for(const style of ['bones','spirit','ooze']){
  const {calls,samples}=fixture(style,{brightness:.72,dx:0,dy:0,strength:0});
  assert.equal(samples,1);
  const fragments=calls.filter(c=>c[0]==='fillRect');
  assert.ok(fragments.length>0);
  assert.ok(fragments.every(c=>c[1]==='brightness(0.72)'));
 }
});
