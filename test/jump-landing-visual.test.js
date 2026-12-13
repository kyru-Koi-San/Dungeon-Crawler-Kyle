'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('jump pose advances independently of walking and recovers smoothly after landing',()=>{
 const a=source.indexOf('function crawlerJumpVisual('),b=source.indexOf('function drawHero(',a);assert.ok(a>=0&&b>a);
 const pose=vm.runInNewContext(source.slice(a,b)+';crawlerJumpVisual');
 for(const t of [-Infinity,NaN,-1,610,1000])assert.equal(pose(t,460),null);
 for(let i=0;i<16;i++){const p=pose((i+.5)*460/16,460);assert.equal(p.airborne,true);assert.equal(p.frame,i);assert.equal(p.squash,1)}
 let previous=.85;for(let t=460;t<610;t+=5){const p=pose(t,460);assert.equal(p.airborne,false);assert.ok(p.squash>=.86&&p.squash<1&&p.squash>=previous);previous=p.squash}
});
test('actual player renderer keeps tucked airborne crop and grounded recovery, with mounted and reduced-motion guards',()=>{
 const a=source.indexOf('function crawlerJumpVisual('),b=source.indexOf('const guardianThemes=',a);assert.ok(a>=0&&b>a);
 const sh=source.indexOf('function crawlerProjectedShadow(');
 const code=source.slice(sh>=0?sh:a,b)+';drawHero';
 for(const dir of ['up','down','left'])for(const walking of [false,true])for(const reduced of [false,true])for(const mounted of [false,true])for(const elapsed of [0,29,115,230,345,459,460,500,609,610,800]){
  const state={chapter:'mine',x:2,y:3,facing:dir,bike:mounted?{mounted:true,durability:100}:null},ops=[],stack=[],ctx={fillStyle:'#abc',globalAlpha:1,filter:'none',save(){stack.push([this.fillStyle,this.globalAlpha,this.filter])},restore(){assert.ok(stack.length);[this.fillStyle,this.globalAlpha,this.filter]=stack.pop()},beginPath(){},rect(){},clip(){},ellipse(){},fill(){},fillRect(){},translate(){},scale(...v){ops.push(['scale',...v])},transform(){},drawImage(_, ...v){ops.push(['image',...v])}};
  const now=1000+elapsed,step=walking?{start:now-40,duration:160,x:2,y:3,nx:3,ny:3}:null;
  const draw=vm.runInNewContext(code,{state,ctx,TILE:32,ambientMotion:{matches:reduced},performance:{now:()=>now},step,stepCount:1,RUN_MS:80,jumpStarted:1000,JUMP_MS:460,jumpHeight:t=>t>0&&t<460?Math.sin(Math.PI*t/460)*12:0,hurtAt:-Infinity,attackCooldown:0,attackStarted:0,crawlerPose(dir,frame,_c,_g,motion){ops.push(['pose',frame,motion]);return {}},drawCrawlerSlice(_g,_p,...v){ops.push(['slice',...v])},drawBikeAndThought(){},creatureLightSample:()=>({brightness:1,dx:1,dy:0,strength:.6}),creatureSpriteFilter:()=> 'brightness(1.00)'});
  draw(2,3,false);assert.equal(stack.length,0);
  const p=ops.find(v=>v[0]==='pose'),air=!reduced&&!mounted&&elapsed>0&&elapsed<460,land=!reduced&&!mounted&&elapsed>=460&&elapsed<610;
  assert.ok(p);
  if(air){assert.equal(p[1],Math.min(15,Math.floor(elapsed/460*16)));assert.equal(p[2],'jump');assert.ok(ops.some(v=>v[0]==='slice'&&v[1]===0&&v[2]===40&&v[8]===9));}
  else assert.equal(p[2],'walk');
  const squash=ops.filter(v=>v[0]==='scale'&&v[1]>1&&v[2]<1);
  assert.equal(squash.length,land?1:0);
  if(land){assert.ok(squash[0][2]>=.86&&squash[0][2]<1);assert.ok(ops.some(v=>v[0]==='image'&&v[1]===-12&&v[2]===-32&&v[4]===32))}
 }
});
