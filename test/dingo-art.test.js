'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function dingoPose('),end=source.indexOf('function ecologySprite(',start);
assert.ok(start>=0&&end>start);
const cache=new Map(),canvases=[];
const api=vm.runInNewContext(source.slice(start,end)+';({dingoPose,realisticDingoArt})',{
 creatureAppearance:e=>{e.appearanceSeed??=0},customEnemyArt:cache,cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},
 document:{createElement(){const ops=[],g={fillRect(...a){ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){},restore(){},translate(...a){ops.push(['translate',...a])}};const c={ops,getContext:()=>g};canvases.push(c);return c}}
});
test('dingo has twelve deterministic walking poses, diagonal gait and a separate bite',()=>{
 const phases=new Set();
 for(let i=0;i<12;i++){const p=api.dingoPose(i);phases.add(JSON.stringify(p.legs));assert.equal(p.phase,i);assert.equal(p.legs.length,4);assert.equal(p.jaw,0);assert.equal(JSON.stringify(p),JSON.stringify(api.dingoPose(i+12)));assert.ok(p.legs.every(l=>[l.footX,l.footY,l.kneeX,l.kneeY].every(Number.isInteger)));assert.equal(p.legs[0].footX-p.legs[0].x,p.legs[3].footX-p.legs[3].x);}
 assert.ok(phases.size>=10);assert.equal(api.dingoPose(-1).phase,11);
 const bite=api.dingoPose(0,true);assert.equal(bite.jaw,6);assert.ok(bite.headX>0);assert.ok(bite.legs.filter(l=>!l.hind).every(l=>l.footX>l.x));
});
test('dedicated art uses bounded shared pose cache, stable variants and distinct attack drawing',()=>{
 const e={appearanceSeed:0};const rest=api.realisticDingoArt(e,0),bite=api.realisticDingoArt(e,0,true);assert.equal(rest.width,80);assert.equal(rest.height,64);assert.notEqual(JSON.stringify(rest.ops),JSON.stringify(bite.ops));assert.strictEqual(api.realisticDingoArt(e,12),rest);
 const variant=api.realisticDingoArt({appearanceSeed:1<<23},0);assert.notEqual(JSON.stringify(rest.ops),JSON.stringify(variant.ops));
 for(let i=0;i<12;i++)for(let v=0;v<3;v++)for(const a of [false,true])api.realisticDingoArt({appearanceSeed:v<<23},i,a);
 assert.equal(cache.size,72);assert.ok(source.includes("dingo:realisticDingoArt"));assert.ok(source.includes("base==='dingo'?realisticDingoArt(e,frame,true)"));assert.ok(source.includes("e.sprite==='dingo')return realisticDingoArt(e,frame)"));
});
