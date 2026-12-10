'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('function drawCrawlerSlice('),end=source.indexOf('function smoothPhase(',start);
assert.ok(start>=0&&end>start);
const character={race:'Human',skin:2,gender:'Man',hair:'Crop',shirt:'Jacket',shirtColor:'#667565',pants:'Trousers',pantsColor:'#414454',shoes:'Boots',shoeColor:'#53504b'};
const state={character,hp:100,maxHp:100,wounds:{},chapter:'mine',equipment:{},inventory:[]};
const context={state,skinTones:['#e6c8aa','#d3a680','#bb8d6c'],cachedArt:(c,k)=>c.get(k),retainArt:(c,k,v,n)=>{c.set(k,v);while(c.size>n)c.delete(c.keys().next().value);return v},document:{createElement(){const ops=[],g={scale(...a){ops.push(['scale',...a])},fillRect(...a){ops.push(['rect',...a,this.fillStyle])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])},save(){},restore(){},translate(...a){ops.push(['translate',...a])},drawImage(...a){ops.push(['image',...a])}};return {ops,getContext:()=>g}}}};
const api=vm.runInNewContext(source.slice(start,end)+';({drawCrawlerSlice,crawlerPose,baseCrawlerPose,walkArt,crawlerGait,crawlerWeaponGrip})',context);
test('HD art preserves all directions, wardrobe and equipment variants at fixed dimensions',()=>{
 for(const dir of ['up','down','side'])for(const gear of [{},{armor:'mail',weapon:'sword'},{armor:'wayfarer',weapon:'bow',charm:'glass'},{armor:'oathkeeper',weapon:'staff'}]){
  const images=Array.from({length:16},(_,i)=>api.baseCrawlerPose(dir,i,character,gear));
  for(const art of images){assert.equal(art.width,96);assert.equal(art.height,128);assert.ok(art.ops.some(o=>o[0]==='scale'&&o[1]===4&&o[2]===4));}
  assert.notDeepEqual(images[0].ops,images[4].ops);
  assert.equal(api.baseCrawlerPose(dir,15,character,gear),images[15]);
 }
 assert.ok(api.walkArt.size<=160);
});
test('crop coordinates scale with actual art resolution, preserving destination footprint',()=>{
 const calls=[],g={drawImage(...args){calls.push(args)}};
 for(const art of [{width:48,height:64},{width:96,height:128}]){
  api.drawCrawlerSlice(g,art,24,42,24,22,-3,0,12,11);
  const scale=art.width/48;assert.deepEqual(calls.pop(),[art,24*scale,42*scale,24*scale,22*scale,-3,0,12,11]);
 }
});
test('wound artwork retains resolution and scales marks to the HD grid',()=>{
 state.hp=20;state.wounds={bleed:true};
 const art=api.crawlerPose('down',0,character,{});
 assert.equal(art.width,96);assert.equal(art.height,128);
 assert.ok(art.ops.some(o=>o[0]==='image'&&o[3]===4));
 assert.ok(art.ops.some(o=>o[0]==='scale'&&o[1]===4&&o[2]===4));
 assert.equal(api.crawlerPose('down',0,character,{}),art);
 state.hp=100;state.wounds={};assert.notEqual(api.crawlerPose('down',0,character,{}),art);
});

test('walk and sprint keep one foot grounded and alternate the lifted leg',()=>{
 for(const mode of ['walk','run'])for(let i=0;i<16;i++){
  const p=api.crawlerGait(i,mode);
  assert.ok(p.legs.some(l=>l.lift===0));
  assert.equal(p.legs[0].offset+p.legs[1].offset,0);
  assert.ok(p.legs.every(l=>l.lift<=0));
 }
 const walk=api.crawlerGait(4,'walk'),run=api.crawlerGait(4,'run');
 assert.ok(run.legs[1].offset>walk.legs[1].offset);
 assert.ok(run.legs[1].lift<walk.legs[1].lift);
 assert.ok(run.legs[1].arm>walk.legs[1].arm);
 assert.equal(api.crawlerGait(12,'walk').legs[1].lift,0);
 assert.equal(api.crawlerGait(-1).phase,15);
 assert.equal(api.crawlerGait(NaN,'invalid').mode,'walk');
});
test('airborne pose lifts both feet, and distinct modes retain original canvas and cache bounds',()=>{
 assert.ok(api.crawlerGait(0,'jump').legs.every(l=>l.lift<0));
 for(const dir of ['up','down','side']){
  const walk=api.baseCrawlerPose(dir,4,character,{},'walk');
  const run=api.baseCrawlerPose(dir,4,character,{},'run');
  const jump=api.baseCrawlerPose(dir,4,character,{},'jump');
  assert.notDeepEqual(walk.ops,run.ops);assert.notDeepEqual(run.ops,jump.ops);
  for(const art of [walk,run,jump]){assert.equal(art.width,96);assert.equal(art.height,128)}
  assert.equal(api.baseCrawlerPose(dir,4,character,{},'jump'),jump);
 }
 assert.ok(api.walkArt.size<=160);
});

test('carried gear follows the animated hand in each direction and motion',()=>{
 for(const dir of ['up','down','side'])for(const mode of ['walk','run','jump'])for(const woman of [false,true])for(let frame=0;frame<16;frame++){
  const gait=api.crawlerGait(frame,mode),arm=dir==='up'?0:1,pose=gait.legs[arm];
  for(const kind of ['knife','sword','hammer','contractblade','staff','bow']){
   const grip=api.crawlerWeaponGrip(dir,gait,woman,kind);
   assert.equal(grip.x,(arm?(woman?15:16):(woman?6:5))+(dir==='side'?-pose.arm:0)+1.5);
   assert.equal(grip.y,19+Math.round(pose.swing)-(mode==='jump'?1:0));
   assert.equal(grip.localY,kind==='bow'?15:kind==='staff'?20:21);
   const art=api.baseCrawlerPose(dir,frame,{...character,gender:woman?'Woman':'Man'},{weapon:kind},mode);
   assert.ok(art.ops.some(o=>o[0]==='translate'&&o[1]===grip.x&&o[2]===grip.y-grip.localY));
  }
 }
 assert.ok(api.walkArt.size<=160);
});

test('armor shoulders follow the gait and material details vary by viewing direction',()=>{
 const palettes={steel:'#343c45',mail:'#293b50',oathkeeper:'#303c4e',coat:'#594326',wayfarer:'#263e38'};
 for(const [armor,shadow] of Object.entries(palettes))for(const mode of ['walk','run','jump'])for(const woman of [false,true]){
  const profile={...character,gender:woman?'Woman':'Man'};
  for(const dir of ['up','down','side'])for(const frame of [0,4,12]){
   const gait=api.crawlerGait(frame,mode),art=api.baseCrawlerPose(dir,frame,profile,{armor},mode);
   for(let arm=0;arm<2;arm++){
    const pose=gait.legs[arm],x=(arm?(woman?15:16):(woman?6:5))+(dir==='side'?-pose.arm:0),y=12+Math.round(pose.swing)-(mode==='jump'?1:0);
    assert.ok(art.ops.some(o=>o[0]==='rect'&&o[1]===x&&o[2]===y&&o[3]===3&&o[4]===(['coat','wayfarer'].includes(armor)?3:2)&&o[5]===shadow));
   }
   assert.equal(art.width,96);assert.equal(art.height,128);
  }
  const front=api.baseCrawlerPose('down',0,profile,{armor},mode),back=api.baseCrawlerPose('up',0,profile,{armor},mode),side=api.baseCrawlerPose('side',0,profile,{armor},mode);
  assert.notDeepEqual(front.ops,back.ops);assert.notDeepEqual(front.ops,side.ops);
 }
 assert.ok(api.walkArt.size<=160);
});

test('human facial silhouettes distinguish profile, front and rear without changing sprite dimensions',()=>{
 for(const gender of ['Man','Woman'])for(const skin of [0,1,2])for(const hair of ['Shaved','Crop','Bob','Ponytail','Braid','Curls','Pixie']){
  const profile={...character,gender,skin,hair};
  const side=api.baseCrawlerPose('side',0,profile,{}),front=api.baseCrawlerPose('down',0,profile,{}),back=api.baseCrawlerPose('up',0,profile,{});
  const eyes=art=>art.ops.filter(o=>o[0]==='rect'&&o[5]==='#312c2a'&&o[2]===6).length;
  assert.equal(eyes(side),1);assert.equal(eyes(front),2);assert.equal(eyes(back),0);
  assert.ok(side.ops.some(o=>o[0]==='line'&&o[1]===17&&o[2]===7));
  assert.ok(!front.ops.some(o=>o[0]==='line'&&o[1]===17&&o[2]===7));
  for(const art of [side,front,back]){assert.equal(art.width,96);assert.equal(art.height,128)}
 }
 assert.ok(api.walkArt.size<=160);
});

test('equipped charms retain directional chain visibility and distinct pendant colors',()=>{
 const colors={glass:'#78e5f2',iron:'#a6a8b7',mercylight:'#a6e8b6',bell:'#e0aa41'};
 for(const [charm,color] of Object.entries(colors))for(const frame of [0,4,12])for(const mode of ['walk','run','jump']){
  const back=api.baseCrawlerPose('up',frame,character,{charm},mode);
  assert.ok(back.ops.some(o=>o[0]==='rect'&&o[1]===10&&o[2]===10.75&&o[5]==='#ad945f'));
  assert.ok(!back.ops.some(o=>o[0]==='fill'&&o[1]===color));
  for(const dir of ['down','side']){
   const art=api.baseCrawlerPose(dir,frame,character,{charm},mode);
   assert.ok(art.ops.some(o=>o[0]==='fill'&&o[1]===color));
   assert.equal(art.ops.some(o=>o[0]==='scale'&&o[1]===.85&&o[2]===1),dir==='side');
  }
 }
 assert.ok(api.walkArt.size<=160);
});

test('ground shadows attenuate with jump height and retain positive bounded geometry',()=>{
 const a=source.indexOf('function crawlerGroundShadow('),b=source.indexOf('function drawHero(',a);
 assert.ok(a>=0&&b>a);
 const shadow=vm.runInNewContext(source.slice(a,b)+';({crawlerGroundShadow,drawCrawlerGroundShadow})');
 for(const running of [false,true])for(const mounted of [false,true]){
  const ground=shadow.crawlerGroundShadow(0,running,mounted),air=shadow.crawlerGroundShadow(12,running,mounted);
  assert.ok(air.rx<ground.rx&&air.ry<ground.ry&&air.alpha<ground.alpha);
  assert.equal(air.contact,0);
  for(const h of [-10,0,3,6,9,12,100,NaN]){
   const shape=shadow.crawlerGroundShadow(h,running,mounted);
   assert.ok(shape.rx>0&&shape.ry>0&&shape.alpha>=0&&shape.contact>=0);
   const calls=[],g={save(){},restore(){},beginPath(){},fill(){},ellipse(...args){calls.push(args)}};
   shadow.drawCrawlerGroundShadow(g,20,30,shape);
   assert.ok(calls.every(c=>c[0]===20&&c[1]===30));
   assert.equal(calls.length,shape.contact>0?2:1);
  }
 }
 assert.ok(shadow.crawlerGroundShadow(0,true).rx>shadow.crawlerGroundShadow().rx);
});


function animationHelper(name){
 const a=source.indexOf('function '+name+'('),b=source.indexOf('\n}',a)+2;
 assert.ok(a>=0&&b>a,name);
 return vm.runInNewContext(source.slice(a,b)+';'+name);
}
function animationCanvas(){
 const ops=[];let depth=0;
 const g={globalAlpha:1,save(){depth++},restore(){depth--;assert.ok(depth>=0)}};
 for(const name of ['beginPath','closePath','moveTo','lineTo','ellipse','fill','stroke','fillRect']){
  g[name]=(...args)=>{assert.ok(args.every(Number.isFinite),name);assert.ok(g.globalAlpha>=0&&g.globalAlpha<=1,name);ops.push([name,...args]);};
 }
 return {g,ops,depth:()=>depth};
}
test('jump visual progresses through sixteen frames and bounded landing recovery',()=>{
 const jump=animationHelper('crawlerJumpVisual');
 assert.equal(jump(-1,400),null);assert.equal(jump(NaN,400),null);assert.equal(jump(0,0),null);
 for(let i=0;i<16;i++){const p=jump(i*25,400);assert.equal(p.frame,i);assert.equal(p.airborne,true);assert.equal(p.squash,1)}
 assert.equal(jump(400,400).airborne,false);
 assert.ok(jump(400,400).squash<jump(500,400).squash);
 assert.equal(jump(550,400),null);
});
test('field healing renders anchored finite shapes only during its effect window',()=>{
 const paint=animationHelper('drawFieldHealVisual');
 for(const reduced of [false,true])for(const elapsed of [-Infinity,-1,0,450,899,900]){
  const {g,ops,depth}=animationCanvas();paint(g,50,60,elapsed,reduced);assert.equal(depth(),0);
  if(elapsed<0||elapsed>=900){assert.equal(ops.length,0);continue}
  assert.ok(ops.some(o=>o[0]==='ellipse'&&o[1]===50&&o[2]===60));
  assert.equal(ops.filter(o=>o[0]==='fillRect').length,reduced?0:16);
 }
});
test('combat effect painters balance canvas state and render finite geometry at progress boundaries',()=>{
 const names=['paintCombatHealing','paintCombatShield','paintCombatPoison','paintLegendaryRelic','paintElementalImpact'];
 for(const name of names){
  const paint=animationHelper(name),kinds=name==='paintElementalImpact'?['fire','frost','lightning','burst']:[null];
  for(const kind of kinds)for(const reduced of [false,true])for(const p of [-1,0,.25,.5,.99,1,2,NaN]){
   const {g,ops,depth}=animationCanvas();
   if(kind)paint(g,kind,'#abcdef',p,reduced);else paint(g,'#abcdef',p,reduced);
   assert.equal(depth(),0,name);assert.ok(ops.length>0,name);
  }
 }
});


test('directional crawler shadows follow light direction and stay clipped to the ground tile',()=>{
 const project=animationHelper('crawlerProjectedShadow');
 const shape={rx:9,ry:3,alpha:.42,contact:.24};
 assert.equal(project(shape,null),null);assert.equal(project(shape,{dx:0,dy:0,strength:1}),null);
 assert.equal(project(shape,{dx:1,dy:0,strength:.01}),null);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1]]){
  const p=project(shape,{dx,dy,strength:1});
  assert.ok(Math.abs(Math.hypot(p.dx,p.dy)-7)<.0001);
  assert.ok(p.dx*dx+p.dy*dy>0);assert.ok(p.rx>shape.rx);
 }
 const a=source.indexOf('function crawlerGroundShadow('),b=source.indexOf('function drawHero(',a);
 const draw=vm.runInNewContext(source.slice(a,b)+';drawCrawlerGroundShadow');
 const clips=[],ellipses=[],g={save(){},restore(){},beginPath(){},fill(){},clip(){},rect(...args){clips.push(args)},ellipse(...args){ellipses.push(args)}};
 draw(g,50,60,shape,{dx:1,dy:0,strength:1},32);
 assert.deepEqual(clips,[[32,32,32,32]]);
 assert.equal(ellipses[0][0],57);assert.equal(ellipses[1][0],50);
});


test('wall light fixture art animates deterministically and respects reduced motion',()=>{
 const frame=animationHelper('wallFixtureFrame'),paint=animationHelper('paintWallFixture');
 for(const kind of ['flame','crystal','lamp']){
  const renders=[];
  for(const reduced of [false,true])for(const time of [0,125,250,375]){
   const pose=frame(kind,time,0,0,reduced),{g,ops}=animationCanvas();
   paint(g,32,64,kind,'#c6b08a',pose);
   assert.ok(ops.length>5);
   assert.ok(ops.every(o=>o[0]!=='fillRect'||(o[1]>=32&&o[2]>=64&&o[1]+o[3]<=64&&o[2]+o[4]<=96)));
   if(reduced)assert.equal(JSON.stringify(pose),JSON.stringify(frame(kind,0,0,0,true)));
   else renders.push(JSON.stringify(pose));
  }
  assert.equal(new Set(renders).size,4);
 }
});


test('foreground wall extensions add bounded opaque masonry above the existing crown',()=>{
 const a=source.indexOf('function wallCapProfile('),b=source.indexOf('function paintForegroundWall(',a);
 assert.ok(a>=0&&b>a);
 const paint=vm.runInNewContext(source.slice(a,b)+';paintForegroundWallExtension');
 for(const kind of ['brick','water','rail','circuit','archive','copper','lock','plank','mirror','furnace','platform','ash','salt','watch','tribunal','channel','crypt','bell'])for(const variant of [0,1]){
  const {g,ops}=animationCanvas();paint(g,32,64,kind,variant);
  assert.ok(ops.some(o=>o[0]==='fillRect'&&o[1]===32&&o[2]===52&&o[3]===32&&o[4]===4));
  assert.ok(ops.every(o=>o[1]>=32&&o[1]+o[3]<=64&&o[2]>=52&&o[2]+o[4]<=56));
 }
});


test('cached floor material relief remains deterministic and inside tile bounds',()=>{
 const paint=animationHelper('paintTerrainMaterial');
 for(const kind of ['brick','water','rail','circuit','archive','copper','lock','plank','mirror','furnace','platform','ash','salt','watch','tribunal','channel','crypt','bell'])for(let variant=0;variant<12;variant++){
  const a=animationCanvas(),b=animationCanvas();
  paint(a.g,kind,variant,'#bca27a');paint(b.g,kind,variant,'#bca27a');
  assert.deepEqual(a.ops,b.ops);
  assert.ok(a.ops.length>=3&&a.ops.length<=6);
  assert.ok(a.ops.every(o=>o[0]==='fillRect'&&o[1]>=0&&o[2]>=0&&o[1]+o[3]<=32&&o[2]+o[4]<=32));
 }
});


test('wall fixture rendering clips glow and preserves stable reduced-motion artwork',()=>{
 const a=source.indexOf('function wallFixtureFrame('),b=source.indexOf('function wallFixtureReach(',a);
 assert.ok(a>=0&&b>a);
 for(const kind of ['flame','crystal','lamp']){
  const render=(time,reduced,x,y)=>{
   const ops=[],stack=[],color='#c6b08a';
   const ctx={globalAlpha:.7,fillStyle:'#123456',save(){stack.push([this.globalAlpha,this.fillStyle])},restore(){[this.globalAlpha,this.fillStyle]=stack.pop()},beginPath(){},rect(...v){ops.push(['rect',...v])},clip(){ops.push(['clip'])},drawImage(_,...v){ops.push(['glow',this.globalAlpha,...v])},fillRect(...v){ops.push(['art',this.fillStyle,this.globalAlpha,...v])}};
   const paint=vm.runInNewContext(source.slice(a,b)+';paintWallLight',{ctx,state:{floor:1},performance:{now:()=>time},ambientMotion:{matches:reduced},fieldLightProfile:()=>({kind,color}),fieldLightPulse:(t,u,v,r)=>r?.85:.85+.15*Math.sin(t/160+u*7+v*3),fieldLightArt:()=>({})});
   paint(x*32,y*32,x,y);
   assert.deepEqual(ops.slice(0,2),[['rect',x*32,y*32,32,32],['clip']]);
   assert.equal(ops[2][0],'glow');assert.ok(ops[2][1]>=.7&&ops[2][1]<=1);
   for(const [, ,alpha,px,py,w,h] of ops.filter(o=>o[0]==='art')){
    assert.equal(alpha,1);assert.ok(w>0&&h>0&&px>=x*32&&py>=y*32&&px+w<=(x+1)*32&&py+h<=(y+1)*32);
   }
   assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,.7);assert.equal(ctx.fillStyle,'#123456');
   return ops;
  };
  for(const [x,y] of [[0,0],[2,7],[9,3]]){
   const still=render(0,true,x,y),frames=[];
   for(const t of [0,125,250,375,500]){
    assert.deepEqual(render(t,true,x,y),still);
    frames.push(JSON.stringify(render(t,false,x,y).filter(o=>o[0]==='art')));
   }
   assert.ok(new Set(frames).size>=2,kind);assert.equal(frames[0],frames[4],kind);
  }
 }
});

test('foreground wall extension respects discovered approach and map edge',()=>{
 const a=source.indexOf('function wallCapProfile('),b=source.indexOf('function drawFieldLoot(',a);
 assert.ok(a>=0&&b>a);
 const kinds=['brick','water','rail','circuit','archive','copper','lock','plank','mirror','furnace','platform','ash','salt','watch','tribunal','channel','crypt','bell'];
 for(let i=0;i<kinds.length;i++)for(const discovered of [false,true])for(const y of [0,1,2]){
  const ops=[],seen=Array.from({length:3},()=>[false,false,false]);
  if(y>0)seen[y-1][1]=discovered;
  const ctx={fillRect(...v){ops.push(v)}};
  const paint=vm.runInNewContext(source.slice(a,b)+';paintForegroundWall',{ctx,state:{floor:i+1},floorArchitecture:kinds.map(k=>[k]),seen,TILE:32});
  paint(1,y);
  assert.ok(ops.some(o=>o[0]===32&&o[1]===y*32-8&&o[2]===32&&o[3]===8));
  assert.equal(ops.some(o=>o[1]<y*32-8),discovered&&y>0);
 }
});


test('inventory-only gear does not change the crawler sprite or cache key',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('function smoothPhase(',a);
 const local={...state,chapter:'mine',hp:100,maxHp:100,wounds:{},equipment:{},inventory:[]};
 const render=vm.runInNewContext(source.slice(a,b)+';({gearLook,crawlerPose})',{...context,state:local});
 const items=[{id:'contract-breaker-17',slot:'weapon',look:'knife'},{id:'wayfarer-coat-3',slot:'armor',look:'steel'},{id:'mercy-lantern-8',slot:'charm',look:'bell'},{id:'spare-bow',slot:'weapon',look:'bow'}];
 for(const dir of ['up','down','side'])for(const motion of ['walk','run','jump']){
  local.equipment={};local.inventory=[];
  const bare=render.crawlerPose(dir,4,local.character,undefined,motion);
  local.inventory=items.slice();
  assert.equal(render.crawlerPose(dir,4,local.character,undefined,motion),bare);
  local.equipment={weapon:items[0].id,armor:items[1].id,charm:items[2].id};
  assert.equal(JSON.stringify(render.gearLook()),JSON.stringify({weapon:'contractblade',armor:'wayfarer',charm:'mercylight'}));
  const equipped=render.crawlerPose(dir,4,local.character,undefined,motion);
  assert.notDeepEqual(equipped.ops,bare.ops);
  local.inventory=items.slice().reverse();
  assert.equal(render.crawlerPose(dir,4,local.character,undefined,motion),equipped);
  local.equipment={weapon:'missing-id'};
  assert.equal(render.crawlerPose(dir,4,local.character,undefined,motion),bare);
  local.equipment={weapon:items[0].id};
  for(const chapter of ['surface','create']){
   local.chapter=chapter;
   assert.equal(render.crawlerPose(dir,4,local.character,undefined,motion),bare);
  }
  local.chapter='mine';
 }
});
test('projected shadows stay bounded and preserve canvas state while walking, running and jumping',()=>{
 const a=source.indexOf('function crawlerGroundShadow('),b=source.indexOf('function drawHero(',a);
 const api=vm.runInNewContext(source.slice(a,b)+';({crawlerGroundShadow,crawlerProjectedShadow,drawCrawlerGroundShadow})');
 for(const running of [false,true])for(const mounted of [false,true])for(const lift of [0,6,12])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1]])for(const strength of [.1,.5,1,2]){
  const shape=api.crawlerGroundShadow(lift,running,mounted),light={dx,dy,strength},p=api.crawlerProjectedShadow(shape,light);
  assert.ok(Math.abs(Math.hypot(p.dx,p.dy)-7*Math.min(1,strength))<1e-8);
  assert.ok(p.dx*dx+p.dy*dy>0&&p.alpha<=.18&&p.rx>0&&p.ry>0);
  const stack=[],ops=[],g={fillStyle:'#abcdef',save(){stack.push(this.fillStyle)},restore(){this.fillStyle=stack.pop()},beginPath(){},fill(){},clip(){ops.push(['clip'])},rect(...v){ops.push(['rect',...v])},ellipse(...v){assert.ok(v.every(Number.isFinite));ops.push(['ellipse',...v])}};
  api.drawCrawlerGroundShadow(g,63,63,shape,light,32);
  assert.deepEqual(ops.slice(0,2),[['rect',32,32,32,32],['clip']]);
  assert.equal(ops.filter(o=>o[0]==='ellipse').length,shape.contact>0?3:2);
  assert.equal(stack.length,0);assert.equal(g.fillStyle,'#abcdef');
 }
});


test('duel animation renders the selected weapon and move with finite geometry and balanced canvas state',()=>{
 const a=source.indexOf('function drawCrawlerSlice('),b=source.indexOf('let allyTrail=',a);
 assert.ok(a>=0&&b>a);
 const moves=[[null,'punch'],[null,'kick'],[null,'stomp'],['knife','stab'],['knife','cut'],['sword','slash'],['sword','thrust'],['hammer','smash'],['hammer','overhead'],['contractblade','slash'],['staff','staffstrike'],['staff','staffsweep'],['bow','quickshot'],['bow','aimedshot']];
 const local={...state,chapter:'mine',hp:100,maxHp:100,wounds:{},equipment:{},inventory:[]},battle={};
 const run=(weapon,action,reduced)=>{
  local.inventory=weapon?[{id:'fixture',slot:'weapon',look:weapon}]:[];
  local.equipment=weapon?{weapon:'fixture'}:{};
  let frames=[],ops=[],stack=[],requested=0;
  const g={globalAlpha:1,fillStyle:'#abcdef',save(){stack.push([this.globalAlpha,this.fillStyle])},restore(){assert.ok(stack.length>0);[this.globalAlpha,this.fillStyle]=stack.pop()}};
  for(const name of ['clearRect','translate','rotate','beginPath','moveTo','lineTo','closePath','stroke','fill','arc','fillRect']){
   g[name]=(...args)=>{assert.ok(args.every(Number.isFinite),name);assert.ok(g.globalAlpha>=0&&g.globalAlpha<=1,name);ops.push([name,...args,g.fillStyle]);};
  }
  g.drawImage=(img,...args)=>{assert.ok(img.width===96&&img.height===128);assert.ok(args.every(Number.isFinite));ops.push(['image',...args]);};
  const stage={isConnected:true,querySelector:()=>({getContext:()=>g})};
  const env={...context,state:local,bossFight:battle,window:{matchMedia:()=>({matches:reduced})},battleFrames:(duration,draw,valid)=>{
   requested=duration;assert.ok(valid());stage.isConnected=false;assert.equal(valid(),false);stage.isConnected=true;
   for(const phase of reduced?[0,1]:[0,.2,.35,.5,.65,.8,1]){ops=[];draw(phase);assert.equal(stack.length,0);assert.equal(g.globalAlpha,1);assert.equal(g.fillStyle,'#abcdef');assert.ok(ops.some(o=>o[0]==='image'));frames.push(JSON.stringify(ops));}
  }};
  const api=vm.runInNewContext(source.slice(a,b)+';({playDuelStrike,crawlerStrikeTiming})',env);
  const timing=api.crawlerStrikeTiming(weapon||undefined,action);
  api.playDuelStrike(stage,battle,action);
  assert.equal(requested,reduced?1:timing.duration);
  assert.ok(timing.contact>0&&timing.contact<1);
  if(reduced)assert.equal(frames[0],frames[1]);else assert.ok(new Set(frames).size>=3);
  return frames;
 };
 const rendered=new Map();
 for(const [weapon,action] of moves)for(const reduced of [false,true]){
  const frames=run(weapon,action,reduced);
  if(!reduced)rendered.set((weapon||'bare')+'/'+action,frames);
 }
 for(const [a,b] of [['bare/punch','bare/kick'],['bare/kick','bare/stomp'],['knife/stab','knife/cut'],['sword/slash','hammer/smash'],['hammer/smash','hammer/overhead'],['staff/staffstrike','staff/staffsweep'],['bow/quickshot','bow/aimedshot']])assert.notDeepEqual(rendered.get(a),rendered.get(b));
});
