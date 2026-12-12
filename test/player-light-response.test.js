'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('player sprite uses dungeon light once, composes damage flash and restores canvas filter',()=>{
 const a=source.indexOf('function drawHero('),b=source.indexOf('const guardianThemes=',a),f=source.indexOf('function creatureSpriteFilter('),e=source.indexOf('function paintCreatureShadow(',f);
 assert.ok(a>=0&&b>a&&f>=0&&e>f);
 const s=source.indexOf('function crawlerProjectedShadow(');
 const code=source.slice(f,e)+'\n'+source.slice(s>=0?s:a,b)+';drawHero';
 for(const [chapter,hall,city,followers,lit] of [['mine',null,null,false,true],['surface',null,null,false,false],['descent',null,null,false,false],['mine',{},null,false,false],['mine',null,{},false,false],['mine',null,null,true,false]])for(const brightness of [.68,.85,1,1.24])for(const hurt of [false,true])for(const motion of ['idle','walk','run','jump','mounted','strike'])for(const reduced of [false,true]){
  const state={chapter,hall,cityInterior:city,x:2,y:3,facing:'left',bike:motion==='mounted'?{mounted:true,durability:100}:null},ops=[],stack=[];
  let samples=0;const ctx={filter:'none',fillStyle:'#abcdef',globalAlpha:1,imageSmoothingEnabled:true,save(){stack.push([this.filter,this.fillStyle,this.globalAlpha,this.imageSmoothingEnabled])},restore(){assert.ok(stack.length);[this.filter,this.fillStyle,this.globalAlpha,this.imageSmoothingEnabled]=stack.pop()},beginPath(){},rect(){},clip(){},ellipse(){},fill(){},fillRect(){},translate(){},scale(){},transform(){},drawImage(){ops.push(['sprite',this.filter,this.imageSmoothingEnabled])}};
  const step=motion==='walk'||motion==='run'?{start:970,duration:motion==='run'?80:160,x:2,y:3,nx:3,ny:3}:null;
  const draw=vm.runInNewContext(code,{state,ctx,TILE:32,ambientMotion:{matches:reduced},performance:{now:()=>1000},step,stepCount:1,RUN_MS:80,jumpStarted:motion==='jump'?900:-Infinity,JUMP_MS:300,jumpHeight:()=>motion==='jump'?7:0,stairMotion:()=>({active:true,lift:2,frame:3}),hurtAt:hurt?950:-Infinity,attackCooldown:motion==='strike'?1:0,attackStarted:900,crawlerPose:()=>({}),drawCrawlerSlice(g){ops.push(['sprite',g.filter,g.imageSmoothingEnabled])},drawStrike(g){ops.push(['strike',g.filter,g.imageSmoothingEnabled])},drawBikeAndThought(){assert.equal(ctx.filter,'none')},drawCrawlerFollowers(){},creatureLightSample(x,y,now){samples++;assert.equal(x,state.x);assert.equal(y,state.y);assert.equal(now,1000);return {brightness,dx:1,dy:0,strength:.75}}});
  draw(2.4,3,followers);
  const flash='brightness(1.35) sepia(.35)',expected=lit?'brightness('+brightness.toFixed(2)+')'+(hurt?' '+flash:''):hurt?flash:'none';
  assert.equal(samples,lit?1:0);assert.ok(ops.length>0);
  assert.ok(ops.every(([kind,filter,smooth])=>kind===(motion==='strike'?'strike':'sprite')&&filter===expected&&smooth===false));
  assert.equal(stack.length,0);assert.equal(ctx.filter,'none');assert.equal(ctx.imageSmoothingEnabled,true);
 }
});
