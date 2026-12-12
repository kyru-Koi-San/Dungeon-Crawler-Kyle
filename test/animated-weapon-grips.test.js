'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('HD equipped weapons follow animated hands without changing sprite dimensions or cache bounds',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('function smoothPhase(',a);
 assert.ok(a>=0&&b>a);
 const character={race:'Human',skin:2,gender:'Man',hair:'Crop',shirt:'Jacket',shirtColor:'#667565',pants:'Trousers',pantsColor:'#414454',shoes:'Boots',shoeColor:'#53504b'};
 const state={character,hp:100,maxHp:100,wounds:{},chapter:'mine',equipment:{},inventory:[]};
 const context={state,skinTones:['#e6c8aa','#d3a680','#bb8d6c'],cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},document:{createElement(){const ops=[],stack=[],g={fillStyle:'',scale(...a){ops.push(['scale',...a])},fillRect(...a){assert.ok(a.every(Number.isFinite));ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},translate(...a){ops.push(['translate',...a])},drawImage(...a){ops.push(['image',...a])}};return {ops,stack,getContext:()=>g}}}};
 const api=vm.runInNewContext(source.slice(a,b)+';({drawCrawlerSlice,crawlerPose,baseCrawlerPose,walkArt,crawlerGait,crawlerWeaponGrip})',context);
 for(const dir of ['up','down','side'])for(const mode of ['walk','run','jump'])for(const woman of [false,true])for(let frame=0;frame<16;frame++){
  const gait=api.crawlerGait(frame,mode),arm=dir==='up'?0:1,pose=gait.legs[arm],profile={...character,gender:woman?'Woman':'Man'};
  for(const kind of ['knife','sword','hammer','contractblade','staff','bow']){
   const grip=api.crawlerWeaponGrip(dir,gait,woman,kind),gear={weapon:kind};
   assert.equal(grip.x,(arm?(woman?15:16):(woman?6:5))+(dir==='side'?-pose.arm:0)+1.5);
   assert.equal(grip.y,19+Math.round(pose.swing)-(mode==='jump'?1:0));
   assert.equal(grip.localY,kind==='bow'?15:kind==='staff'?20:21);
   const art=api.baseCrawlerPose(dir,frame,profile,gear,mode);
   assert.equal(art.width,96);assert.equal(art.height,128);assert.equal(art.stack.length,0);
   assert.ok(art.ops.some(o=>o[0]==='translate'&&o[1]===grip.x&&o[2]===grip.y-grip.localY));
   assert.ok(art.ops.some(o=>o[0]==='rect'&&o[1]===grip.x-.75&&o[2]===grip.y-.75&&o[3]===1.5&&o[4]===1.5));
   assert.equal(api.baseCrawlerPose(dir,frame,profile,gear,mode),art);
   assert.ok(api.walkArt.size<=160);
  }
 }
 state.inventory=[{id:'sword-1',slot:'weapon',look:'sword'}];
 const unarmed=api.crawlerPose('down',0);state.equipment.weapon='sword-1';const armed=api.crawlerPose('down',0);
 assert.notEqual(unarmed,armed);
 state.chapter='surface';assert.equal(api.crawlerPose('down',0),unarmed);
 state.chapter='mine';delete state.equipment.weapon;assert.equal(api.crawlerPose('down',0),unarmed);
});
