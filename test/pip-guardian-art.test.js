'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function pipGuardianPose('),end=source.indexOf('function humanoidAnatomy(',start);
assert.ok(start>=0&&end>start);const cache=new Map();
const api=vm.runInNewContext(source.slice(start,end)+';({pipGuardianPose,pipGuardianArt,guardianSprite})',{
 customEnemyArt:cache,cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},
 document:{createElement(){const ops=[],g={fillRect(...a){ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){},restore(){},translate(...a){ops.push(['translate',...a])},rotate(a){ops.push(['rotate',a])},scale(...a){ops.push(['scale',...a])}};return {ops,getContext:()=>g}}}
});
test('Pip guardian uses unique cached 112-pixel art for four gait and four attack phases',()=>{
 const signatures=new Set();
 for(let frame=0;frame<4;frame++)for(let pose=0;pose<4;pose++){
  const p=api.pipGuardianPose(frame,pose),art=api.guardianSprite(3,frame,pose);
  assert.equal(art.width,112);assert.equal(art.height,112);assert.ok(Object.values(p).every(Number.isFinite));
  assert.strictEqual(art,api.guardianSprite(3,frame+4,pose));assert.ok(art.ops.length>150);signatures.add(JSON.stringify(art.ops));
 }
 assert.equal(signatures.size,16);assert.equal(cache.size,16);
 assert.equal(api.pipGuardianPose(-1,99).pose,3);assert.equal(api.pipGuardianPose(-1,-1).phase,3);
});
test('other guardians keep their previous renderer and dimensions',()=>{
 for(const f of [6,9,12,15,18]){const art=api.guardianSprite(f,0,0);assert.equal(art.width,96);assert.equal(art.height,96);}
 assert.equal(api.guardianSprite(1),null);
});
