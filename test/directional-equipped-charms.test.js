'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('directional HD charms preserve equipped-only artwork, animation and sprite cache',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('function smoothPhase(',a);
 assert.ok(a>=0&&b>a);
 const character={race:'Human',skin:2,gender:'Man',hair:'Crop',shirt:'Jacket',shirtColor:'#667565',pants:'Trousers',pantsColor:'#414454',shoes:'Boots',shoeColor:'#53504b'};
 const state={character,hp:100,maxHp:100,wounds:{},chapter:'mine',equipment:{},inventory:[]};
 const context={state,skinTones:['#e6c8aa','#d3a680','#bb8d6c'],cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},document:{createElement(){const ops=[],stack=[],g={fillStyle:'',scale(...a){ops.push(['scale',...a])},fillRect(...a){assert.ok(a.every(Number.isFinite));ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},translate(...a){ops.push(['translate',...a])},drawImage(...a){ops.push(['image',...a])}};return {ops,stack,getContext:()=>g}}}};
 const api=vm.runInNewContext(source.slice(a,b)+';({baseCrawlerPose,crawlerPose,crawlerGait,walkArt})',context);
 const colors={glass:'#78e5f2',iron:'#a6a8b7',mercylight:'#a6e8b6',bell:'#e0aa41'};
 const clasp=art=>art.ops.some(o=>o[0]==='rect'&&o[1]===10&&o[2]===10.75&&o[3]===4&&o[4]===.5&&o[5]==='#ad945f');
 for(const [charm,color] of Object.entries(colors))for(const gender of ['Man','Woman'])for(const frame of [0,4,12])for(const mode of ['walk','run','jump'])for(const armor of [undefined,'steel']){
  const profile={...character,gender},gear={armor,charm,weapon:'sword'};
  for(const dir of ['up','down','side']){
   const art=api.baseCrawlerPose(dir,frame,profile,gear,mode);
   assert.equal(art.width,96);assert.equal(art.height,128);assert.equal(art.stack.length,0);
   assert.equal(clasp(art),dir==='up');
   assert.equal(art.ops.some(o=>o[0]==='fill'&&o[1]===color),dir!=='up');
   assert.equal(art.ops.some(o=>o[0]==='scale'&&o[1]===.85&&o[2]===1),dir==='side');
   if(dir!=='up'){const {stride}=api.crawlerGait(frame,mode);assert.ok(art.ops.some(o=>o[0]==='translate'&&o[1]===Math.round(stride*2)/2+(dir==='side'?3:0)&&o[2]===Math.round(Math.abs(stride)*2)/2))}
   assert.equal(api.baseCrawlerPose(dir,frame,profile,gear,mode),art);assert.ok(api.walkArt.size<=160);
  }
 }
 const plain=api.crawlerPose('down',0);state.inventory=[{id:'glass-1',slot:'charm',look:'glass'}];
 assert.equal(api.crawlerPose('down',0),plain);
 state.equipment.charm='glass-1';const worn=api.crawlerPose('down',0);assert.notEqual(worn,plain);assert.ok(worn.ops.some(o=>o[0]==='fill'&&o[1]===colors.glass));
 state.chapter='surface';assert.equal(api.crawlerPose('down',0),plain);
 state.chapter='mine';delete state.equipment.charm;assert.equal(api.crawlerPose('down',0),plain);
});
