'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function mireCastingPose('),end=source.indexOf('function realisticSkeletonArt(',start);
assert.ok(start>=0&&end>start);
const cache=new Map();
const api=vm.runInNewContext(source.slice(start,end)+';({mireCastingPose,realisticMireArt})',{
 humanoidAnatomy:()=>({shape:0,accessory:0,side:0}),customEnemyArt:cache,cachedArt:(c,k)=>c.get(k),
 retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},
 document:{createElement(){const ops=[],g={fillRect(...a){ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){},restore(){},translate(...a){ops.push(['translate',...a])}};return {ops,getContext:()=>g}}}
});
test('mire casting poses raise staff without changing walking poses or phase wrapping',()=>{
 for(let i=0;i<12;i++){const rest=api.mireCastingPose(i),cast=api.mireCastingPose(i,true);
  assert.equal(rest.raise,0);assert.equal(rest.flare,0);assert.ok(cast.raise>=5&&cast.raise<=8);assert.ok(cast.flare>=1&&cast.flare<=3);assert.equal(cast.step,0);assert.equal(JSON.stringify(cast),JSON.stringify(api.mireCastingPose(i+12,true)));
 }
 assert.equal(api.mireCastingPose(-1).phase,11);
});
test('cast art changes silhouette and gem color and preserves cache identity',()=>{
 const e={name:'Mire leprechaun'},rest=api.realisticMireArt(e,3),cast=api.realisticMireArt(e,3,true);
 assert.equal(cast.width,64);assert.equal(cast.height,64);assert.notEqual(JSON.stringify(rest.ops),JSON.stringify(cast.ops));
 assert.ok(cast.ops.some(op=>op[0]==='rect'&&op.at(-1)==='#eaf2b2'));assert.ok(!rest.ops.some(op=>op.at(-1)==='#eaf2b2'));
 assert.strictEqual(cast,api.realisticMireArt(e,15,true));
 for(let i=0;i<12;i++)for(const a of [false,true])api.realisticMireArt(e,i,a);
 assert.equal(cache.size,24);
 assert.ok(source.includes("'mire-leprechaun':realisticMireArt"));
 assert.ok(source.includes("!ambientMotion.matches&&!e.boss&&!e.passiveGrub&&strike>0&&base==='flood-grub'?realisticGrubArt(e,frame,true)"));
 assert.ok(source.includes("!ambientMotion.matches&&!e.boss&&strike>0&&base==='mire-leprechaun'?realisticMireArt(e,frame,true)"));
});
