'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
test('directional HD armor follows arm gait and retains equipped weapon placement',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('function smoothPhase(',a);
 assert.ok(a>=0&&b>a);
 const character={race:'Human',skin:2,gender:'Man',hair:'Crop',shirt:'Jacket',shirtColor:'#667565',pants:'Trousers',pantsColor:'#414454',shoes:'Boots',shoeColor:'#53504b'};
 const state={character,hp:100,maxHp:100,wounds:{},chapter:'mine',equipment:{},inventory:[]};
 const context={state,skinTones:['#e6c8aa','#d3a680','#bb8d6c'],cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},document:{createElement(){const ops=[],stack=[],g={fillStyle:'',scale(...a){ops.push(['scale',...a])},fillRect(...a){assert.ok(a.every(Number.isFinite));ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){stack.push(this.fillStyle)},restore(){assert.ok(stack.length);this.fillStyle=stack.pop()},translate(...a){ops.push(['translate',...a])},drawImage(...a){ops.push(['image',...a])}};return {ops,stack,getContext:()=>g}}}};
 const api=vm.runInNewContext(source.slice(a,b)+';({crawlerPose,baseCrawlerPose,walkArt,crawlerGait,grip:typeof crawlerWeaponGrip==="function"?crawlerWeaponGrip:null})',context);
 const palettes={steel:'#343c45',mail:'#293b50',oathkeeper:'#303c4e',coat:'#594326',wayfarer:'#263e38'};
 for(const [armor,shadow] of Object.entries(palettes))for(const mode of ['walk','run','jump'])for(const woman of [false,true]){
  const profile={...character,gender:woman?'Woman':'Man'};
  for(const dir of ['up','down','side'])for(const frame of [0,4,12])for(const weapon of [undefined,'sword']){
   const gait=api.crawlerGait(frame,mode),gear={armor,weapon},art=api.baseCrawlerPose(dir,frame,profile,gear,mode);
   for(let arm=0;arm<2;arm++){
    const pose=gait.legs[arm],x=(arm?(woman?15:16):(woman?6:5))+(dir==='side'?-pose.arm:0),y=12+Math.round(pose.swing)-(gait.mode==='jump'?1:0);
    assert.ok(art.ops.some(o=>o[0]==='rect'&&o[1]===x&&o[2]===y&&o[3]===3&&o[4]===(['coat','wayfarer'].includes(armor)?3:2)&&o[5]===shadow));
   }
   if(weapon&&api.grip){const grip=api.grip(dir,gait,woman,weapon);assert.ok(art.ops.some(o=>o[0]==='translate'&&o[1]===grip.x&&o[2]===grip.y-grip.localY));}
   assert.equal(art.width,96);assert.equal(art.height,128);assert.equal(art.stack.length,0);
   assert.equal(api.baseCrawlerPose(dir,frame,profile,gear,mode),art);assert.ok(api.walkArt.size<=160);
  }
  const front=api.baseCrawlerPose('down',0,profile,{armor},mode),back=api.baseCrawlerPose('up',0,profile,{armor},mode),side=api.baseCrawlerPose('side',0,profile,{armor},mode);
  assert.notDeepEqual(front.ops,back.ops);assert.notDeepEqual(front.ops,side.ops);
 }
 const bare=api.crawlerPose('down',0);state.inventory=[{id:'steel-1',slot:'armor',look:'steel'}];assert.equal(api.crawlerPose('down',0),bare);
 state.equipment.armor='steel-1';assert.notEqual(api.crawlerPose('down',0),bare);
 state.chapter='surface';assert.equal(api.crawlerPose('down',0),bare);
});
