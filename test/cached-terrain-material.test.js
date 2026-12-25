'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
function graphics(src=source){
 const a=src.indexOf('const terrainCache='),b=src.indexOf('const fieldLightCache=',a),r=src.indexOf('function rng('),end=src.indexOf('\n',r);
 assert.ok(a>=0&&b>a&&r>=0&&end>r);
 let allocations=0;
 function canvas(){const ops=[],g={fillStyle:'',strokeStyle:'',lineWidth:1};for(const n of ['fillRect','beginPath','moveTo','lineTo','stroke','arc'])g[n]=(...v)=>ops.push([n,...v,n==='fillRect'?g.fillStyle:g.strokeStyle]);return {ops,getContext:()=>g}}
 const api=vm.runInNewContext(src.slice(r,end)+'\n'+src.slice(a,b)+';({terrainArt,terrainCache,floorArchitecture,paintTerrainMaterial})',{document:{createElement(){allocations++;return canvas()}}});
 return {...api,canvas,allocations:()=>allocations};
}
test('all 18 floor material palettes and 12 variants remain deterministic, bounded and cached',()=>{
 const api=graphics();
 for(let biome=0;biome<18;biome++)for(let variant=0;variant<12;variant++){
  const [kind,accent]=api.floorArchitecture[biome],a=api.canvas(),b=api.canvas();
  api.paintTerrainMaterial(a.getContext(),kind,variant,accent);
  api.paintTerrainMaterial(b.getContext(),kind,variant,accent);
  assert.deepEqual(a.ops,b.ops);
  assert.ok(a.ops.length>=3&&a.ops.length<=6);
  assert.ok(a.ops.every(([n,x,y,w,h])=>n==='fillRect'&&x>=0&&y>=0&&w>0&&h>0&&x+w<=32&&y+h<=32));
  const count=api.allocations(),floor=api.terrainArt(biome,variant,false),wall=api.terrainArt(biome,variant,true);
  assert.equal(floor.width,32);assert.equal(floor.height,32);assert.equal(wall.width,32);assert.equal(wall.height,32);
  assert.notEqual(floor,wall);assert.equal(api.terrainArt(biome,variant,false),floor);assert.equal(api.terrainArt(biome,variant,true),wall);assert.equal(api.allocations(),count+2);
  const contains=ops=>ops.some((_,i)=>JSON.stringify(ops.slice(i,i+a.ops.length))===JSON.stringify(a.ops));
  assert.ok(contains(floor.ops));assert.equal(contains(wall.ops),false);
  assert.ok(api.terrainCache.size<=72);
 }
 assert.equal(api.allocations(),432);assert.equal(api.terrainCache.size,72);
});
