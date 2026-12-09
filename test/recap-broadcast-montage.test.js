'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const a=source.indexOf('const recapMontageKinds='),b=source.indexOf('const EVACUATION_SECONDS=',a);
assert.ok(a>=0&&b>a);
const api=vm.runInNewContext(source.slice(a,b)+';({recapEpisodeProfile,recapMontagePlan,recapMontageFrame,paintRecapMontage})',{crawlerPose:()=>({width:96,height:128}),earlyCreatureArt:(kind)=>({kind}),realisticDingoArt:()=>({kind:'dingo'})});
test('six montage scenes use only matching-floor recorded events and label fictional gaps',()=>{
 const plan=api.recapMontagePlan(3,[{floor:2,line:'A guardian defeated.'},{floor:3,line:'Found a hidden chamber.'},{floor:3,line:'A rival died fighting a boss.'},{floor:3,line:'Keeper defeated on camera.'},{floor:3,line:'Escaped the collapse.'}]);
 assert.equal(plan.length,6);
 assert.equal(plan[0].caption,'Keeper defeated on camera.');
 assert.equal(plan[1].caption,'A rival died fighting a boss.');
 assert.equal(plan[2].caption,'Escaped the collapse.');
 assert.equal(plan[3].caption,'Found a hidden chamber.');
 assert.equal(plan[4].recorded,false);
 assert.ok(plan[4].caption.includes('fictional'));
 assert.ok(api.recapMontagePlan(4,[]).every(p=>!p.recorded));
});
test('montage rotates all six shots and reduced motion uses static poses',()=>{
 for(let i=0;i<6;i++){assert.equal(api.recapMontageFrame(i*36).index,i);assert.equal(api.recapMontageFrame(i*36+35).p,1);assert.equal(api.recapMontageFrame(i*36,true).p,.58)}
 assert.equal(api.recapMontageFrame(216).index,0);
 assert.equal(api.recapMontageFrame(NaN).index,0);
});
test('all five shots render distinct bounded artwork with source labels',()=>{
 const team={skin:[3,4],colors:['#123456','#abcdef']},signatures=new Set();
 for(const clip of api.recapMontagePlan(1,[])){
  const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},fillRect(...a){ops.push(['rect',...a,this.fillStyle])},fillText(...a){ops.push(['text',...a])},translate(...a){ops.push(['translate',...a])},rotate(...a){ops.push(['rotate',...a])},drawImage(...a){ops.push(['image',...a])}};
  api.paintRecapMontage(g,team,clip,.58,true);
  assert.equal(ops[0][0],'save');assert.equal(ops.at(-1)[0],'restore');
  assert.equal(ops.filter(o=>o[0]==='save').length,ops.filter(o=>o[0]==='restore').length);
  assert.ok(ops.length<210);
  assert.ok(ops.some(o=>o[0]==='text'&&o[1]==='DRAMATIZATION'));
  assert.ok(ops.some(o=>o[0]==='text'&&o[1]===clip.title));
  signatures.add(JSON.stringify(ops));
 }
 assert.equal(signatures.size,6);
});

test('episode palette and ordinary creature are floor-specific, with no future guardian spoilers',()=>{
 const profiles=[1,2,3].map(api.recapEpisodeProfile);
 assert.equal(new Set(profiles.map(p=>p.wall)).size,3);
 assert.deepEqual(profiles.map(p=>p.creature),['sewer-rat','flood-grub','dingo']);
 for(let f=4;f<=18;f++)assert.equal(api.recapEpisodeProfile(f).creature,null);
 const plan=api.recapMontagePlan(2,[{floor:2,line:'Defeated a flood grub.'},{floor:3,line:'Cage dingo defeated.'}]);
 assert.equal(plan.find(p=>p.kind==='field').caption,'Defeated a flood grub.');
 assert.equal(plan.find(p=>p.kind==='boss').recorded,false);
 assert.ok(plan.every(p=>p.episode.floorNumber===2));
 assert.equal(api.recapEpisodeProfile(NaN).floorNumber,1);
});
