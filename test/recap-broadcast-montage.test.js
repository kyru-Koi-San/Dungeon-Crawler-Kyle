'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const a=source.indexOf('const recapMontageKinds='),b=source.indexOf('const EVACUATION_SECONDS=',a);
assert.ok(a>=0&&b>a);
const api=vm.runInNewContext(source.slice(a,b)+';({recapMontagePlan,recapMontageFrame,paintRecapMontage})',{crawlerPose:()=>({width:96,height:128})});
test('five montage scenes use only matching-floor recorded events and label fictional gaps',()=>{
 const plan=api.recapMontagePlan(3,[{floor:2,line:'A guardian defeated.'},{floor:3,line:'Found a hidden chamber.'},{floor:3,line:'A rival died fighting a boss.'},{floor:3,line:'Keeper defeated on camera.'},{floor:3,line:'Escaped the collapse.'}]);
 assert.equal(plan.length,5);
 assert.equal(plan[0].caption,'Keeper defeated on camera.');
 assert.equal(plan[1].caption,'A rival died fighting a boss.');
 assert.equal(plan[2].caption,'Escaped the collapse.');
 assert.equal(plan[3].caption,'Found a hidden chamber.');
 assert.equal(plan[4].recorded,false);
 assert.ok(plan[4].caption.includes('fictional'));
 assert.ok(api.recapMontagePlan(4,[]).every(p=>!p.recorded));
});
test('montage rotates all five shots and reduced motion uses static poses',()=>{
 for(let i=0;i<5;i++){assert.equal(api.recapMontageFrame(i*36).index,i);assert.equal(api.recapMontageFrame(i*36+35).p,1);assert.equal(api.recapMontageFrame(i*36,true).p,.58)}
 assert.equal(api.recapMontageFrame(180).index,0);
 assert.equal(api.recapMontageFrame(NaN).index,0);
});
test('all five shots render distinct bounded artwork with source labels',()=>{
 const team={skin:[3,4],colors:['#123456','#abcdef']},signatures=new Set();
 for(const clip of api.recapMontagePlan(1,[])){
  const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},fillRect(...a){ops.push(['rect',...a,this.fillStyle])},fillText(...a){ops.push(['text',...a])},translate(...a){ops.push(['translate',...a])},rotate(...a){ops.push(['rotate',...a])},drawImage(...a){ops.push(['image',...a])}};
  api.paintRecapMontage(g,team,clip,.58,true);
  assert.equal(ops[0][0],'save');assert.equal(ops.at(-1)[0],'restore');
  assert.equal(ops.filter(o=>o[0]==='save').length,ops.filter(o=>o[0]==='restore').length);
  assert.ok(ops.length<180);
  assert.ok(ops.some(o=>o[0]==='text'&&o[1]==='DRAMATIZATION'));
  assert.ok(ops.some(o=>o[0]==='text'&&o[1]===clip.title));
  signatures.add(JSON.stringify(ops));
 }
 assert.equal(signatures.size,5);
});
