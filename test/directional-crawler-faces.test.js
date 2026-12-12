'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('directional HD faces retain hair, body variants, equipment and race overlays',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('function smoothPhase(',a);
 assert.ok(a>=0&&b>a);
 const character={race:'Human',skin:2,gender:'Man',hair:'Crop',shirt:'Jacket',shirtColor:'#667565',pants:'Trousers',pantsColor:'#414454',shoes:'Boots',shoeColor:'#53504b'};
 const state={character,hp:100,maxHp:100,wounds:{},chapter:'mine',equipment:{},inventory:[]};
 const context={state,skinTones:['#e6c8aa','#d3a680','#bb8d6c'],cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},document:{createElement(){const ops=[],stack=[],g={fillStyle:'',scale(...a){ops.push(['scale',...a])},fillRect(...a){assert.ok(a.every(Number.isFinite));ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},translate(...a){ops.push(['translate',...a])},drawImage(...a){ops.push(['image',...a])}};return {ops,stack,getContext:()=>g}}}};
 const api=vm.runInNewContext(source.slice(a,b)+';({baseCrawlerPose,walkArt})',context);
 const eyes=art=>art.ops.filter(o=>o[0]==='rect'&&o[5]==='#312c2a'&&o[2]===6).length;
 const nose=art=>art.ops.some(o=>o[0]==='line'&&o[1]===17&&o[2]===7);
 const check=art=>{assert.equal(art.width,96);assert.equal(art.height,128);assert.equal(art.stack.length,0);assert.ok(api.walkArt.size<=160)};
 for(const gender of ['Man','Woman'])for(const skin of [0,1,2])for(const hair of ['Shaved','Crop','Bob','Ponytail','Braid','Curls','Pixie'])for(const mode of ['walk','run','jump'])for(const frame of [0,4,12]){
  const profile={...character,gender,skin,hair},gear={armor:'steel',weapon:'sword',charm:'glass'};
  const side=api.baseCrawlerPose('side',frame,profile,gear,mode),front=api.baseCrawlerPose('down',frame,profile,gear,mode),back=api.baseCrawlerPose('up',frame,profile,gear,mode);
  assert.equal(eyes(side),1);assert.equal(eyes(front),2);assert.equal(eyes(back),0);
  assert.ok(nose(side));assert.ok(!nose(front));assert.ok(!nose(back));
  for(const art of [side,front,back])check(art);
  assert.equal(api.baseCrawlerPose('up',frame,profile,gear,mode),back);
 }
 const races=['Human','Elf','Cat','Dog','Mutant Crab','Wizard','Zombie','Dwarf'];
 for(const race of races)for(const dir of ['up','down','side']){
  const profile={...character,race},art=api.baseCrawlerPose(dir,0,profile,{});
  check(art);
  if(race!=='Human'&&!(race==='Elf'&&dir==='up'))assert.notDeepEqual(art.ops,api.baseCrawlerPose(dir,0,character,{}).ops);
 }
});
