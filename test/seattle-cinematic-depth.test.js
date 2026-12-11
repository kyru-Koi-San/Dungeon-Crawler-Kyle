'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const a=source.indexOf('function seattleFilmSkyline('),b=source.indexOf('function surfaceCutscene(',a),c=source.indexOf('function seattleStreetDetail('),d=source.indexOf('function surfaceRuinedBlock(',c);
assert.ok(a>=0&&b>a&&c>=0&&d>c);
const api=vm.runInNewContext(source.slice(a,b)+source.slice(c,d)+';({seattleFilmSkyline,seattleFilmDustPlan,paintSeattleFilmDust,seattleStreetDetail,paintSeattleStreetDetail})');
function canvas(){const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},fillRect(...v){ops.push(['rect',...v,this.fillStyle,this.globalAlpha])}};return {ops,g}}
test('skyline has deterministic silhouettes and damage-dependent windows',()=>{
 const a=canvas(),b=canvas(),c=canvas();
 api.seattleFilmSkyline(a.g,0);api.seattleFilmSkyline(b.g,0);api.seattleFilmSkyline(c.g,1);
 assert.deepEqual(a.ops,b.ops);assert.ok(c.ops.length<a.ops.length);assert.ok(a.ops.length<220);
 assert.equal(a.ops[0][0],'save');assert.equal(a.ops.at(-1)[0],'restore');
});
test('collapse dust is bounded and reduced motion freezes the pattern',()=>{
 assert.equal(api.seattleFilmDustPlan(0,500).length,0);
 const a=api.seattleFilmDustPlan(1,0,true);
 assert.deepEqual(a,api.seattleFilmDustPlan(1,5000,true));
 assert.notDeepEqual(api.seattleFilmDustPlan(1,0),api.seattleFilmDustPlan(1,500));
 assert.equal(a.length,12);
 for(const p of a){assert.ok(p.x>=0&&p.x<384&&p.y>=0&&p.y<216&&p.alpha>=0&&p.alpha<=.12)}
 const c=canvas();api.paintSeattleFilmDust(c.g,1,500,true);
 assert.equal(c.ops[0][0],'save');assert.equal(c.ops.at(-1)[0],'restore');
});
test('road details stay within tiles and do not alter the walkable map',()=>{
 for(let x=4;x<41;x++)for(let y=5;y<38;y++){
  const c=canvas();api.paintSeattleStreetDetail(c.g,x,y);
  assert.ok(c.ops.length<=11);
  for(const [,a,b,w,h] of c.ops)assert.ok(a>=x*32&&b>=y*32&&a+w<=(x+1)*32&&b+h<=(y+1)*32);
 }
 assert.match(source,/if\(W>=44\)paintSeattleStreetDetail\(ctx,x,y\)/);
});
