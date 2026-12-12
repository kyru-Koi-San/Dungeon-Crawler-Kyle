'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('player shadow projects away from light without altering the contact ellipse or leaking canvas state',()=>{
 const a=source.indexOf('function crawlerProjectedShadow('),b=source.indexOf('function drawHero(',a);
 assert.ok(a>=0&&b>a);
 const api=vm.runInNewContext(source.slice(a,b)+';({crawlerProjectedShadow,drawPlayerProjectedShadow})');
 for(const running of [false,true])for(const lift of [0,4,8,12])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[0,0]])for(const strength of [0,.05,.25,.75,1,2,NaN]){
  const shape={rx:9+(running?1:0)-lift*.22,ry:3-lift*.1},light={dx,dy,strength},ops=[],stack=[];
  const g={fillStyle:'#abcdef',save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},beginPath(){},rect(...v){ops.push(['rect',...v])},clip(){ops.push(['clip'])},ellipse(...v){ops.push(['ellipse',...v])},fill(){ops.push(['fill',this.fillStyle])}};
  const projected=api.crawlerProjectedShadow(shape,light);
  api.drawPlayerProjectedShadow(g,50,59,shape,light);
  assert.equal(stack.length,0);assert.equal(g.fillStyle,'#abcdef');
  if(!Number.isFinite(strength)||strength<=.05||Math.hypot(dx,dy)<.01){assert.equal(projected,null);assert.equal(ops.length,0);continue}
  assert.ok(Math.abs(Math.hypot(projected.dx,projected.dy)-7*Math.min(1,strength))<1e-8);
  assert.ok(projected.dx*dx+projected.dy*dy>0);assert.ok(projected.rx>=shape.rx);assert.equal(projected.ry,shape.ry);
  assert.deepEqual(ops.slice(0,2),[['rect',32,32,32,32],['clip']]);
  assert.deepEqual(ops[2],['ellipse',50+projected.dx,59+projected.dy,projected.rx,projected.ry,projected.angle,0,Math.PI*2]);
  assert.equal(ops[3][0],'fill');assert.ok(projected.alpha>0&&projected.alpha<=.18);
 }
 assert.equal(api.crawlerProjectedShadow({rx:9,ry:3},null),null);
});
test('actual drawHero samples dungeon light once and preserves the legacy shadow in all scenes',()=>{
 const a=source.indexOf('function crawlerProjectedShadow('),b=source.indexOf('const guardianThemes=',a);
 assert.ok(a>=0&&b>a);
 const state={chapter:'mine',x:2,y:3,facing:'down'},ambientMotion={matches:true},ops=[],stack=[];let samples=0;
 const ctx={fillStyle:'#abcdef',save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},beginPath(){},rect(...v){ops.push(['rect',...v])},clip(){ops.push(['clip'])},ellipse(...v){ops.push(['ellipse',...v])},fill(){ops.push(['fill',this.fillStyle])},translate(){},scale(){},drawImage(){}};
 const api=vm.runInNewContext(source.slice(a,b)+';drawHero',{state,ctx,TILE:32,ambientMotion,performance:{now:()=>1000},step:null,stepCount:0,RUN_MS:80,jumpStarted:-Infinity,JUMP_MS:300,jumpHeight:()=>0,hurtAt:-Infinity,attackCooldown:0,attackStarted:0,crawlerPose:()=>({}),drawBikeAndThought(){},drawCrawlerFollowers(){},creatureSpriteFilter:(_base,light)=>'brightness('+light.brightness.toFixed(2)+')',creatureLightSample(x,y){samples++;assert.equal(x,state.x);assert.equal(y,state.y);return {dx:1,dy:0,strength:1,brightness:1.1}}});
 for(const [chapter,hall,city,followers,expected] of [['mine',null,null,false,true],['surface',null,null,false,false],['descent',null,null,false,false],['mine',{},null,false,false],['mine',null,{},false,false],['mine',null,null,true,false]]){
  Object.assign(state,{chapter,hall,cityInterior:city});ops.length=0;samples=0;api(2,3,followers);
  assert.equal(samples,expected?1:0);assert.equal(stack.length,0);
  assert.equal(ops.filter(o=>o[0]==='ellipse').length,expected?2:1);
  assert.deepEqual(ops.filter(o=>o[0]==='ellipse').at(-1),['ellipse',80,123,9,3,0,0,Math.PI*2]);
  assert.deepEqual(ops.filter(o=>o[0]==='fill').at(-1),['fill','#0008']);
 }
});
