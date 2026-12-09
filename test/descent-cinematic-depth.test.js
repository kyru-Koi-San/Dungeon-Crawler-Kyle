'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const a=source.indexOf('function entranceFlight('),b=source.indexOf('let surfaceQuakeUntil',a);
assert.ok(a>=0&&b>a);
const api=vm.runInNewContext(source.slice(a,b)+';({entranceFlight,stairMotion,entranceMaterial,paintEntranceTile,entranceLightPlan,paintEntranceLighting})');
function canvas(){
 const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},fillRect(...v){ops.push(['rect',...v,this.fillStyle])},createRadialGradient(...v){ops.push(['gradient',...v]);return {addColorStop(){}}}};
 return {ops,g};
}
test('descent preserves three flights and distinctly darkens their masonry',()=>{
 for(const [y,f] of [[2,0],[3,1],[12,1],[13,0],[15,2],[24,2],[25,0],[27,3],[36,3],[37,0]])assert.equal(api.entranceFlight(y),f);
 const palettes=[3,15,27].map(api.entranceMaterial);
 assert.equal(new Set(palettes.map(p=>p.floor)).size,3);
 assert.equal(new Set(palettes.map(p=>p.wall)).size,3);
 const brightness=c=>[1,3,5].reduce((n,i)=>n+parseInt(c.slice(i,i+2),16),0);
 assert.ok(brightness(palettes[0].floor)>brightness(palettes[1].floor)&&brightness(palettes[1].floor)>brightness(palettes[2].floor));
 assert.equal(api.stairMotion(3,4,.125).active,true);
 assert.equal(api.stairMotion(13,13,.5).active,false);
});
test('masonry, rails, stairs and guild entrance stay inside tile footprints',()=>{
 for(let y=0;y<42;y++)for(let x=0;x<11;x++){
  const t=x===5&&y===39?3:x>=3&&x<=7&&y>=1&&y<=39?1:2;
  const c=canvas();api.paintEntranceTile(c.g,x,y,t);
  assert.ok(c.ops.length<=38);
  for(const [,a,b,w,h] of c.ops)assert.ok(a>=x*32&&b>=y*32&&a+w<=(x+1)*32&&b+h<=(y+1)*32);
 }
});
test('descent lighting is visibility bounded and static under reduced motion',()=>{
 const a=api.entranceLightPlan(3,0,true);
 assert.deepEqual(a,api.entranceLightPlan(3,12345,true));
 assert.notDeepEqual(api.entranceLightPlan(3,0),api.entranceLightPlan(3,400));
 assert.ok(a.radius>api.entranceLightPlan(33,0,true).radius);
 const c=canvas();api.paintEntranceLighting(c.g,(x,y)=>x===3&&y===9,0,true);
 assert.equal(c.ops.filter(o=>o[0]==='gradient').length,1);
 assert.equal(c.ops[0][0],'save');assert.equal(c.ops.at(-1)[0],'restore');
 const d=canvas();api.paintEntranceLighting(d.g,()=>false,0,true);
 assert.equal(d.ops.length,2);
 assert.match(source,/if\(state.chapter==='descent'\)paintEntranceLighting\(ctx,visible,now,ambientMotion.matches\)/);
});
