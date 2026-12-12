'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('all floor wall fixtures animate inside their clip, retain glow caching and honor reduced motion',()=>{
 const a=source.indexOf('const fieldLightCache='),b=source.indexOf('function wallFixtureReach(',a),p=source.indexOf('const ambientColors='),q=source.indexOf(';',p)+1,r=source.indexOf('function retainArt('),end=source.indexOf('\n',r);
 assert.ok(a>=0&&b>a&&p>=0&&q>p&&r>=0&&end>r);
 const state={floor:1},ambientMotion={matches:false},stack=[],ops=[];let now=0,allocations=0;
 const ctx={globalAlpha:.7,fillStyle:'#123456',save(){stack.push([this.globalAlpha,this.fillStyle])},restore(){assert.ok(stack.length);[this.globalAlpha,this.fillStyle]=stack.pop()},beginPath(){},rect(...v){ops.push(['rect',...v])},clip(){ops.push(['clip'])},drawImage(img,...v){assert.equal(img.width,96);assert.equal(img.height,96);ops.push(['glow',this.globalAlpha,...v])},fillRect(...v){ops.push(['art',this.globalAlpha,this.fillStyle,...v])}};
 const document={createElement(){allocations++;return {getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})}}};
 const api=vm.runInNewContext(source.slice(p,q)+'\n'+source.slice(r,end)+'\n'+source.slice(a,b)+';({paintWallLight,wallFixtureFrame,fieldLightProfile,fieldLightPulse,fieldLightCache})',{state,ambientMotion,ctx,document,performance:{now:()=>now}});
 const render=(floor,x,y,time,reduced)=>{
  state.floor=floor;now=time;ambientMotion.matches=reduced;ops.length=0;api.paintWallLight(x*32,y*32,x,y);
  assert.deepEqual(ops.slice(0,2),[['rect',x*32,y*32,32,32],['clip']]);
  assert.deepEqual(ops[2],['glow',api.fieldLightPulse(time,x,y,reduced),x*32-32,y*32-39,80,80]);
  assert.ok(ops[2][1]>=.7&&ops[2][1]<=1);
  assert.ok(ops.length>8);
  for(const [type,alpha,color,px,py,w,h] of ops.slice(3)){
   assert.equal(type,'art');assert.equal(alpha,1);assert.ok(/^#[0-9a-f]{6}$/i.test(color));assert.ok(w>0&&h>0&&px>=x*32&&py>=y*32&&px+w<=(x+1)*32&&py+h<=(y+1)*32);
  }
  assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,.7);assert.equal(ctx.fillStyle,'#123456');
  return {all:JSON.stringify(ops),art:JSON.stringify(ops.slice(3))};
 };
 const kinds=new Set();
 for(let floor=1;floor<=18;floor++)for(const [x,y] of [[0,0],[2,7],[9,3]]){
  kinds.add(api.fieldLightProfile(floor).kind);
  const frames=[],still=[];
  for(const time of [0,125,250,375,500]){
   frames.push(render(floor,x,y,time,false).art);still.push(render(floor,x,y,time,true).all);
  }
  assert.ok(new Set(frames).size>=2);assert.equal(frames[0],frames[4]);assert.equal(new Set(still).size,1);
 }
 assert.equal(kinds.size,3);assert.equal(allocations,18);assert.equal(api.fieldLightCache.size,18);
});
