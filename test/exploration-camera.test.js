'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('function explorationCamera('),end=source.indexOf('function paintForegroundWall(',start);
assert.ok(start>=0&&end>start);
const {explorationCamera,paintDepthQueue}=vm.runInNewContext(source.slice(start,end)+';({explorationCamera,paintDepthQueue})');
test('fixed overhead camera keeps the interpolated hero anchored on portrait, landscape and desktop',()=>{
 for(const [w,h,z] of [[390,250,1.32],[852,280,1.12],[960,600,2]])for(const [x,y] of [[4,7],[4.5,7],[4.5,7.5]]){
  const a=explorationCamera(x,y,w,h,z,32,'mine');
  assert.ok(Math.abs((x*32+16-a.camX)*a.scaleX-w*.5)<=.51);
  assert.ok(Math.abs((y*32+17.6-a.camY)*a.scaleY-h*.54)<=.51);
  assert.equal(a.scaleY,a.scaleX*.84);
  assert.ok(Math.abs(a.height*a.scaleY-h)<1e-8);
  assert.ok(Math.abs(a.width*a.scaleX-w)<1e-8);
 }
});
test('north-to-south foot-depth order is stable at equal depth',()=>{
 const seq=[];
 paintDepthQueue([{y:3,order:0,paint:()=>seq.push('south')},{y:1,order:1,paint:()=>seq.push('north')},{y:3,order:2,paint:()=>seq.push('tie')}]);
 assert.deepEqual(seq,['north','south','tie']);
});
test('non-field projection remains uncompressed',()=>{
 const a=explorationCamera(3,4,400,300,2,32,'create');
 assert.equal(a.scaleY,a.scaleX);
});

const movementStart=source.indexOf('function followerTrailPose('),movementEnd=source.indexOf('function resetFollowerTrail(',movementStart);
assert.ok(movementStart>=0&&movementEnd>movementStart);
const {followerTrailPose,movementVector}=vm.runInNewContext(source.slice(movementStart,movementEnd)+';({followerTrailPose,movementVector})');
test('followers stay on the traveled cardinal path at a turn and settle without jumping backward',()=>{
 const trail=[{x:2,y:3},{x:2,y:4},{x:1,y:4}],leader={x:3,y:3},open=()=>true;
 for(const p of [0,.25,.5,1]){
  const first=followerTrailPose(trail,0,leader,p,open),second=followerTrailPose(trail,1,leader,p,open);
  assert.equal(first.x,2+p);assert.equal(first.y,3);assert.equal(first.dir,'side');
  assert.equal(second.x,2);assert.equal(second.y,4-p);assert.equal(second.dir,'up');
 }
 const committed=[leader,...trail];
 assert.equal(followerTrailPose(committed,0,{x:4,y:3},0,open).x,3);
 assert.equal(followerTrailPose(committed,1,{x:4,y:3},0,open).y,3);
});
test('followers never interpolate across missing or blocked trail tiles',()=>{
 const trail=[{x:2,y:3}];
 assert.equal(followerTrailPose(trail,0,{x:3,y:3},.5,x=>x!==3).x,2);
 assert.equal(followerTrailPose(trail,0,{x:5,y:3},.5,()=>true).x,2);
 assert.equal(followerTrailPose(trail,1,{x:3,y:3},.5,()=>true),null);
});
test('active joystick owns both axes and keyboard remains cardinal',()=>{
 for(const [jx,jy,keys,want] of [[1,0,{w:true},[1,0]],[0,-1,{d:true},[0,-1]],[0,0,{d:true,s:true},[0,1]],[0,0,{a:true,d:true},[0,0]]]){
  assert.deepEqual(Array.from(movementVector(jx,jy,keys)),want);
 }
});

const transitionStart=source.indexOf('function explorationSceneKey('),transitionEnd=source.indexOf('function draw(){',transitionStart);
assert.ok(transitionStart>=0&&transitionEnd>transitionStart);
const {explorationSceneKey,roomFadeAlpha,doorwayOpening}=vm.runInNewContext(source.slice(transitionStart,transitionEnd)+';({explorationSceneKey,roomFadeAlpha,doorwayOpening})');
test('room identity changes across sanctuary wings, cities and floors but not walking',()=>{
 const s={floor:1,chapter:'mine',x:1,y:2};
 assert.equal(explorationSceneKey(s),'1/mine/field');
 s.x=2;assert.equal(explorationSceneKey(s),'1/mine/field');
 s.hall={index:2};assert.equal(explorationSceneKey(s),'1/mine/hall/2/main');
 s.hall.wing='dorm';assert.equal(explorationSceneKey(s),'1/mine/hall/2/dorm');
 delete s.hall;s.cityInterior={id:'forge'};assert.equal(explorationSceneKey(s),'1/mine/city/forge');
 delete s.cityInterior;s.floor=2;assert.equal(explorationSceneKey(s),'2/mine/field');
});
test('room fade decreases to zero and honors reduced motion',()=>{
 let prev=1;
 for(const t of [0,60,120,180,240,300]){
  const alpha=roomFadeAlpha(t);assert.ok(alpha>=0&&alpha<=prev);prev=alpha;
  assert.equal(roomFadeAlpha(t,true),0);
 }
 assert.equal(roomFadeAlpha(240),0);assert.equal(roomFadeAlpha(-1),0);
 for(const scene of ['1/descent/field','1/mine/hall/0/main','1/mine/hall/2/wash']){
  assert.equal(roomFadeAlpha(0,false,scene),.38);
  assert.ok(roomFadeAlpha(60,false,scene)<.38);
  assert.equal(roomFadeAlpha(240,false,scene),0);
  assert.equal(roomFadeAlpha(0,true,scene),0);
 }
 assert.equal(roomFadeAlpha(0,false,'1/mine/field'),.96);
});
test('door leaf opens only during a committed approach to that door',()=>{
 const m={nx:4,ny:5,start:0,duration:100},door={x:4,y:5};
 for(const [t,want] of [[0,0],[15,0],[50,.5],[85,1],[100,1]])assert.ok(Math.abs(doorwayOpening(m,door,t)-want)<1e-8);
 assert.equal(doorwayOpening(m,{x:3,y:5},50),0);
 assert.equal(doorwayOpening({...m,returning:true},door,50),0);
 assert.equal(doorwayOpening(null,door,50),0);
 assert.equal(doorwayOpening(m,door,50,true),1);
});

const encounterStart=source.indexOf('function encounterPerspective('),encounterEnd=source.indexOf('function battleTargetPoint(',encounterStart);
assert.ok(encounterStart>=0&&encounterEnd>encounterStart);
const {encounterPerspective,battleEffectPoint}=vm.runInNewContext(source.slice(encounterStart,encounterEnd)+';({encounterPerspective,battleEffectPoint})');
test('ordinary single encounters use angled framing without overriding boss and group formations',()=>{
 assert.equal(encounterPerspective({},false),true);
 for(const key of ['boss','chief','localBoss','cityPit'])assert.equal(encounterPerspective({[key]:true},false),false);
 assert.equal(encounterPerspective({},true),false);
});
test('combat effect targets use responsive fighter bounds and safe fallback',()=>{
 for(const [w,h] of [[320,160],[640,320],[840,180]]){
  const p=battleEffectPoint({left:w*.12,top:h*.2,width:w*.22,height:h*.6},w,h,{x:0,y:0});
  assert.ok(Math.abs(p.x-55.2)<1e-8);assert.ok(Math.abs(p.y-70.8)<1e-8);
 }
 const fallback={x:52,y:72};
 assert.equal(battleEffectPoint(null,0,0,fallback),fallback);
 assert.equal(battleEffectPoint({left:0,top:0,width:0,height:0},320,160,fallback),fallback);
});

test('all eighteen dungeon floors have distinct field battle architectural motifs',()=>{
 const start=source.indexOf('function fieldBattleMotif('),end=source.indexOf('function battleBackdrop(',start);
 const draw=vm.runInNewContext(source.slice(start,end)+';fieldBattleMotif');
 const signatures=new Set();
 for(const kind of ['brick','water','rail','circuit','archive','copper','lock','plank','mirror','furnace','platform','ash','salt','watch','tribunal','channel','crypt','bell']){
  const calls=[],g={fillRect(x,y,w,h){assert.ok(w>0&&h>0);calls.push(['rect',x,y,w,h])},beginPath(){},moveTo(...v){calls.push(['move',...v])},lineTo(...v){calls.push(['line',...v])},stroke(){}};
  draw(g,kind,'accent',['mid','light','dark']);
  assert.ok(calls.length>=4);signatures.add(JSON.stringify(calls));
 }
 assert.equal(signatures.size,18);
});
test('victory feedback reports earned experience without opening a modal',()=>{
 const start=source.indexOf('function presentFieldVictory('),end=source.indexOf('function bossScreen(',start);
 const messages=[],state={chapter:'mine',dead:false};
 const show=vm.runInNewContext(source.slice(start,end)+';presentFieldVictory',{state,bossFight:null,notify:v=>messages.push(v)});
 show({xp:8});show({xp:20,localBoss:true});show({xp:12,chief:true});
 state.dead=true;show({xp:4});state.dead=false;state.hall={index:0};show({xp:4});
 assert.equal(messages.length,3);assert.match(messages[0],/ENCOUNTER WON · \+8 XP · Loot remains/);
 assert.match(messages[1],/^LOCAL BOSS DEFEATED/);assert.match(messages[2],/^MINIBOSS DEFEATED/);
});

test('creature movement interpolation respects cardinal paths and visible walkable cells',()=>{
 const start=source.indexOf('function safeCreatureInterpolation('),end=source.indexOf('function prepareEnemyPose(',start);
 assert.ok(start>=0&&end>start);
 const can=vm.runInNewContext(source.slice(start,end)+';safeCreatureInterpolation');
 const p={x:1,y:1},open=()=>true;
 assert.equal(can(p,{x:2,y:1},open),true);
 assert.equal(can(p,{x:1,y:2},open),true);
 assert.equal(can(p,{x:2,y:2},open),false);
 assert.equal(can(p,{x:4,y:1},open),false);
 assert.equal(can(p,{x:2,y:1},x=>x!==1),false);
 assert.equal(can(p,{x:2,y:1},x=>x!==2),false);
 assert.equal(can({x:1.5,y:1},{x:2,y:1},open),true);
});

test('wall fixtures cannot cast light around blocked corners or through intervening walls',()=>{
 const start=source.indexOf('function wallFixtureReach('),end=source.indexOf('function torchReaches(',start);
 assert.ok(start>=0&&end>start);
 const reach=vm.runInNewContext(source.slice(start,end)+';wallFixtureReach');
 const a={x:0,y:0},open=()=>true;
 assert.equal(reach(a,{x:1,y:0},open),true);
 assert.equal(reach(a,{x:2,y:0},open),true);
 assert.equal(reach(a,{x:2,y:0},x=>x!==1),false);
 assert.equal(reach(a,{x:1,y:1},(x,y)=>!(x===1&&y===0)),false);
 assert.equal(reach(a,{x:1,y:1},open),true);
 assert.equal(reach(a,{x:3,y:0},open),false);
 assert.equal(reach(a,{x:1,y:0},()=>false),false);
});
test('raised wall crowns distinguish stone, wet, metal, timber and inlaid architecture',()=>{
 const start=source.indexOf('function wallCapProfile('),end=source.indexOf('function paintForegroundWall(',start);
 assert.ok(start>=0&&end>start);
 const paint=vm.runInNewContext(source.slice(start,end)+';paintWallCrown'),signatures=new Set();
 for(const kind of ['brick','water','rail','archive','mirror']){
  const calls=[],g={fillRect(...v){assert.ok(v[2]>0&&v[3]>0);calls.push([this.fillStyle,...v])}};
  paint(g,32,32,kind,1);signatures.add(JSON.stringify(calls));
 }
 assert.equal(signatures.size,5);
});

test('carried weapons have six distinct silhouettes across crawler walk poses',()=>{
 const start=source.indexOf('function carriedWeaponArt('),end=source.indexOf('function baseCrawlerPose(',start);
 assert.ok(start>=0&&end>start);
 const draw=vm.runInNewContext(source.slice(start,end)+';carriedWeaponArt'),signatures=new Set();
 for(const kind of ['knife','sword','hammer','contractblade','bow','staff']){
  for(const stride of [-1,0,1])for(const side of [false,true]){
   const calls=[],g={save(){},restore(){},translate(...v){calls.push(v)},fillRect(...v){assert.ok(v[2]>0&&v[3]>0);calls.push([this.fillStyle,...v])},beginPath(){},moveTo(...v){calls.push(v)},lineTo(...v){calls.push(v)},closePath(){},fill(){calls.push(this.fillStyle)}};
   draw(g,kind,18,stride,side);
   if(stride===0&&side)signatures.add(JSON.stringify(calls));
  }
 }
 assert.equal(signatures.size,6);
});

test('interior furniture and actors paint in stable foot-depth order',()=>{
 const start=source.indexOf('function interiorDepthQueue('),end=source.indexOf('function drawSanctuaryWing(',start);
 assert.ok(start>=0&&end>start);
 const api=vm.runInNewContext(source.slice(start,end)+';({interiorDepthQueue,paintInteriorThreshold})',{paintDepthQueue:q=>{q.sort((a,b)=>a.y-b.y||a.order-b.order);for(const entry of q)entry.paint()}});
 const order=[],depth=api.interiorDepthQueue();
 depth.add(4.84,()=>order.push('cabinet'));depth.add(3.84,()=>order.push('crawler'));depth.add(4.84,()=>order.push('resident'));depth.flush();
 assert.deepEqual(order,['crawler','cabinet','resident']);
 const widths=[];
 for(const p of [0,.25,.5,.75,1]){
  const g={fillRect(x,y,w,h){assert.ok(w>0&&h>0);if(this.fillStyle==='#73513b')widths.push(w)}};
  api.paintInteriorThreshold(g,0,0,p);
 }
 assert.deepEqual(widths,[22,17,11,6,2]);
});

test('sanctuary themes are deterministic and have six distinct decoration signatures',()=>{
 const start=source.indexOf('function sanctuaryDecorVariant('),end=source.indexOf('function sanctuaryResidents(',start);
 assert.ok(start>=0&&end>start);
 const api=vm.runInNewContext(source.slice(start,end)+';({sanctuaryDecorVariant,paintSanctuaryDecor,sanctuaryResidentSpawn})');
 const signatures=new Set();
 for(let i=0;i<6;i++){
  const decor=api.sanctuaryDecorVariant(1,i,'dorm'),calls=[];
  api.paintSanctuaryDecor({fillRect(...v){assert.ok(v[2]>0&&v[3]>0);calls.push([this.fillStyle,...v])}},decor);
  signatures.add(JSON.stringify(calls));
 }
 assert.equal(signatures.size,6);
 assert.equal(api.sanctuaryDecorVariant(2,1,'dorm').theme,api.sanctuaryDecorVariant(1,4,'dorm').theme);
 const open=(w,x,y)=>!(x===3&&y===3);
 assert.deepEqual(Array.from(api.sanctuaryResidentSpawn('dorm',[3,3],()=>false,open)),[3,2]);
 assert.deepEqual(Array.from(api.sanctuaryResidentSpawn('dorm',[3,3],(x,y)=>x===3&&y===2,open)),[2,3]);
 assert.equal(api.sanctuaryResidentSpawn('dorm',[3,3],()=>true,open),null);
 assert.deepEqual(Array.from(api.sanctuaryResidentSpawn('departed',[3,3],()=>true,open)),[3,3]);
});

test('sanctuary residents have distinct stories, room dialogue and staggered schedules',()=>{
 const start=source.indexOf('const residentPersonalities='),end=source.indexOf('function sanctuaryDecorVariant(',start);
 assert.ok(start>=0&&end>start);
 const api=vm.runInNewContext(source.slice(start,end)+';({residentPersonalities,residentSchedulePhase,residentContextLine,residentDestination})');
 assert.equal(Object.keys(api.residentPersonalities).length,5);
 for(const [name,persona] of Object.entries(api.residentPersonalities)){
  assert.ok(persona.story.length>25&&persona.advice.length>25);
  for(const [wing,line] of Object.entries(persona.rooms)){
   const base={name,line:'fallback'};
   assert.equal(api.residentContextLine(base,{wing},600),line);
   const repeat=api.residentContextLine(base,{wing,talked:true,shared:true,request:{done:true}},600);
   assert.match(repeat,/Good to see you again/);assert.match(repeat,/ration earlier/);assert.match(repeat,/Your help made a difference/);
   assert.match(api.residentContextLine(base,{wing},300),/recap/);
   assert.match(api.residentContextLine(base,{wing},120),/stairs/);
  }
 }
 assert.equal(api.residentSchedulePhase(180,850),0);
 assert.equal(api.residentSchedulePhase(184,850),1);
 const resident={seed:184,rooms:['storage','kitchen','lounge']};
 assert.equal(api.residentDestination(resident,850),'kitchen');
 assert.equal(api.residentDestination(resident,300),'lounge');
 assert.equal(api.residentDestination(resident,120),'departed');
});


test('sanctuary minimaps represent the active wing, service tiles, and actual exits',()=>{
 const start=source.indexOf('function sanctuaryMinimapCells('),end=source.indexOf('function drawMini(){',start);
 assert.ok(start>=0&&end>start);
 const api=vm.runInNewContext(source.slice(start,end)+';({sanctuaryMinimapCells,paintSanctuaryMinimap})');
 const doors=[{x:0,y:6,wing:'dorm'},{x:6,y:1,wing:'lounge'},{x:12,y:4,wing:'wash'}];
 const theme={x:2,y:6};
 const main=api.sanctuaryMinimapCells(null,theme,[[2,5]],[{x:11,y:2,kind:'tv'},{x:6,y:3,kind:'master'}],doors);
 assert.equal(main.filter(p=>p.kind==='door').length,3);
 assert.ok(main.some(p=>p.kind==='exit'&&p.x===6&&p.y===8));
 assert.ok(main.some(p=>p.kind==='furniture'&&p.x===2&&p.y===6));
 assert.ok(main.some(p=>p.service==='tv'&&p.x===11));
 const lounge=api.sanctuaryMinimapCells({},theme,[[6,2],[3,4]],[{x:6,y:2,kind:'tv'}],doors);
 assert.equal(lounge.filter(p=>p.kind==='door').length,0);
 assert.ok(lounge.some(p=>p.service==='tv'&&p.x===6));
 assert.ok(lounge.some(p=>p.kind==='furniture'&&p.x===3&&p.y===4));
 for(const [w,h] of [[240,180],[120,90],[320,100]]){
  const calls=[],g={fillRect(x,y,a,b){assert.ok(x>=0&&y>=0&&a>0&&b>0&&x+a<=w+.001&&y+b<=h+.001);calls.push([this.fillStyle,x,y,a,b])},fillText(s){assert.equal(s,'Broadcast lounge')}};
  api.paintSanctuaryMinimap(g,w,h,'Broadcast lounge',lounge,[{x:6,y:7,kind:'self'},{x:3,y:3,kind:'party'},{x:2,y:3,kind:'resident'},{x:-1,y:3,kind:'party'}]);
  assert.ok(calls.some(c=>c[0]==='#7fbfda'));
  assert.equal(calls.filter(c=>c[0]==='#65c9d5').length,1);
  assert.equal(calls.filter(c=>c[0]==='#fff1ba').length,1);
  assert.equal(calls.at(-1)[0],'#eeeeee');
 }
});


test('new sanctuary partitions preserve legacy geometry and keep every service reachable',()=>{
 const start=source.indexOf('const sanctuaryWings='),end=source.indexOf('function switchSanctuaryWing(',start);
 assert.ok(start>=0&&end>start);
 const api=vm.runInNewContext(source.slice(start,end)+';({sanctuaryWings,sanctuaryWingLayout,paintSanctuaryPartition})');
 for(const [kind,base] of Object.entries(api.sanctuaryWings)){
  const signatures=new Set();
  for(let variant=0;variant<=3;variant++){
   const wing=api.sanctuaryWingLayout(kind,variant),blocked=new Set(wing.furniture.map(p=>p.join('/')));
   if(variant===0)assert.equal(JSON.stringify(wing.furniture),JSON.stringify(base.furniture));
   else assert.ok(wing.partitions.length>0);
   signatures.add(JSON.stringify(wing.furniture));
   const queue=[[6,7]],visited=new Set(['6/7']);
   for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const a=x+dx,b=y+dy,k=a+'/'+b;
    if(a<1||a>11||b<2||b>7||blocked.has(k)||visited.has(k))continue;
    visited.add(k);queue.push([a,b]);
   }}
   assert.equal(visited.size,66-blocked.size,kind+'/'+variant);
   for(const s of wing.stations)assert.ok(queue.some(([x,y])=>Math.hypot(x-s.x,y-s.y)<=1.6),kind+'/'+variant+'/'+s.kind);
   assert.ok(!blocked.has('6/7')&&!blocked.has('6/8'));
   for(const [x,y] of wing.partitions){
    let calls=0;api.paintSanctuaryPartition({fillRect(a,b,w,h){assert.ok(w>0&&h>0);calls++}},x,y,kind);assert.ok(calls>=6);
   }
  }
  assert.equal(signatures.size,4);
 }
 assert.equal(api.sanctuaryWingLayout('missing',1),null);
});


test('neutral held joystick suppresses keyboard and movement stays cardinal',()=>{
 assert.deepEqual(Array.from(movementVector(0,0,{d:true},true)),[0,0]);
 assert.deepEqual(Array.from(movementVector(0,0,{d:true},false)),[1,0]);
 assert.deepEqual(Array.from(movementVector(1,1,{},true)),[1,0]);
 assert.deepEqual(Array.from(movementVector(-.2,.8,{},true)),[0,1]);
});
test('reversing a walking step preserves interpolated position and toggles commitment',()=>{
 const start=source.indexOf('function reverseWalkStep('),end=source.indexOf('function resetFollowerTrail(',start);
 assert.ok(start>=0&&end>start);
 const reverse=vm.runInNewContext(source.slice(start,end)+';reverseWalkStep');
 const point=(m,now)=>{const p=Math.max(0,Math.min(1,(now-m.start)/m.duration));return [m.x+(m.nx-m.x)*p,m.y+(m.ny-m.y)*p]};
 for(const duration of [160,275,340])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const frac of [.05,.3,.75,.95]){
  const m={x:5,y:5,nx:5+dx,ny:5+dy,start:100,duration},now=100+duration*frac;
  const before=point(m,now);
  assert.equal(reverse(m,dx,dy,now),false);
  assert.equal(reverse(m,-dx,-dy,now),true);
  assert.equal(m.returning,true);assert.equal(m.nx,5);assert.equal(m.ny,5);
  assert.ok(point(m,now).every((v,i)=>Math.abs(v-before[i])<1e-8));
  const later=now+duration*frac*.5,mid=point(m,later);
  assert.equal(reverse(m,dx,dy,later),true);
  assert.equal(m.returning,false);assert.equal(m.nx,5+dx);assert.equal(m.ny,5+dy);
  assert.ok(point(m,later).every((v,i)=>Math.abs(v-mid[i])<1e-8));
 }
 assert.equal(reverse(null,1,0,0),false);
});


test('pet trail uses cardinal paths and never sidesteps through blocked corners',()=>{
 const start=source.indexOf('function petTrailScene('),end=source.indexOf('function setPetTile(',start);
 assert.ok(start>=0&&end>start);
 const {petTrailScene,petTrailPose}=vm.runInNewContext(source.slice(start,end)+';({petTrailScene,petTrailPose})');
 const leader={x:5,y:5},trail={x:4,y:5};
 for(const p of [0,.1,.25,.5,.75,1]){
  const turn=petTrailPose(trail,leader,{x:5,y:5+p},p,()=>true);
  assert.equal(turn.x,4+p);assert.equal(turn.y,5);
  const narrow=petTrailPose(trail,leader,{x:5-p,y:5},p,(x,y)=>y===5);
  assert.equal(narrow.x,4+p);assert.equal(narrow.y,5);
  const open=petTrailPose(trail,leader,{x:5-p,y:5},p,()=>true);
  assert.ok(Math.abs(open.y-5)<=.281);
  const oneSide=petTrailPose(trail,leader,{x:5-p,y:5},p,(x,y)=>y!==6);
  assert.ok(oneSide.y<=5);
 }
 assert.equal(petTrailPose(trail,leader,leader,0,()=>false),null);
 assert.equal(petTrailPose({x:3,y:5},leader,leader,0,()=>true),null);
 const s={floor:1,chapter:'mine',hall:{index:0,wing:'lounge'}};
 assert.notEqual(petTrailScene(s),petTrailScene({...s,hall:{index:0,wing:'dorm'}}));
 assert.notEqual(petTrailScene(s),petTrailScene({...s,hall:null}));
 assert.notEqual(petTrailScene(s),petTrailScene({...s,floor:2}));
});


test('remembered terrain remains readable but unknown terrain is masked',()=>{
 const a=source.indexOf('function dungeonDarkZone('),b=source.indexOf('function lightShade(',a);
 assert.ok(a>=0&&b>a);
 const {dungeonDarkZone,rememberedTerrainShade}=vm.runInNewContext(source.slice(a,b)+';({dungeonDarkZone,rememberedTerrainShade})');
 for(let floor=1;floor<=18;floor++){
  const dark=dungeonDarkZone(floor);
  assert.equal(rememberedTerrainShade(false,false,dark),1);
  assert.equal(rememberedTerrainShade(true,true,dark),0);
  assert.equal(rememberedTerrainShade(true,false,dark),dark?.64:.14);
 }
 assert.equal(dungeonDarkZone(1),false);
 assert.equal(dungeonDarkZone(2),true);
});


test('running stamina drains only during sprint and recovers with hysteresis',()=>{
 const a=source.indexOf('function staminaAmount('),b=source.indexOf('function strideDuration(',a);
 assert.ok(a>=0&&b>a);
 const {staminaAmount,updateStamina,canSprint}=vm.runInNewContext(source.slice(a,b)+';({staminaAmount,updateStamina,canSprint})');
 const s={};assert.equal(staminaAmount(s),100);assert.equal(canSprint(s),true);
 for(let i=0;i<60;i++)updateStamina(s,true,.1);
 assert.equal(s.stamina,0);assert.equal(canSprint(s),false);
 for(let i=0;i<20;i++)updateStamina(s,false,.1);
 assert.ok(s.stamina<25);assert.equal(canSprint(s),false);
 updateStamina(s,false,.1);assert.equal(canSprint(s),true);
 for(let i=0;i<100;i++)updateStamina(s,false,.1);
 assert.equal(s.stamina,100);
 assert.equal(staminaAmount({stamina:NaN}),100);
 assert.equal(staminaAmount({stamina:-5}),0);
});
test('running noise travels around open corners, not through sealed walls or to passive mobs',()=>{
 const a=source.indexOf('function territoryProfile('),b=source.indexOf('function enemyTracking(',a);
 assert.ok(a>=0&&b>a);
 const {runningNoiseDistances,hearRunningNoise}=vm.runInNewContext(source.slice(a,b)+';({runningNoiseDistances,hearRunningNoise})');
 const origin={x:2,y:2},blocked=(x,y)=>x<0||y<0||x>8||y>8||x===3&&y!==4;
 const path=runningNoiseDistances(2,2,10,(x,y)=>!blocked(x,y));
 assert.equal(path.get('4,2'),6);
 const enemy={type:'enemy',alive:true,sprite:'sewer-rat',x:4,y:2};
 assert.equal(hearRunningNoise(enemy,origin,path),true);
 assert.equal(enemy.lastSeen.x,2);assert.equal(enemy.pursuit,4);
 assert.equal(hearRunningNoise({...enemy,passiveGrub:true},origin,path),false);
 assert.equal(hearRunningNoise({...enemy,boss:true},origin,path),false);
 const sealed=runningNoiseDistances(2,2,10,(x,y)=>x>=0&&x<3&&y>=0&&y<9);
 assert.equal(hearRunningNoise(enemy,origin,sealed),false);
});


test('field sprint noise throttles repeats and cannot originate in a sanctuary or cross its threshold', () => {
 const a = source.indexOf('function territoryProfile(');
 const b = source.indexOf('function enemyTracking(', a);
 assert.ok(a >= 0 && b > a);
 const rat = (x, y, extra = {}) => ({type: 'enemy', alive: true, sprite: 'sewer-rat', x, y, ...extra});
 const aroundCorner = rat(4, 2);
 const beyondHearingRange = rat(9, 2);
 const passive = rat(4, 3, {passiveGrub: true});
 const state = {chapter: 'mine', hall: null, retreatGrace: 0};
 const sanctuary = new Set();
 const sounds = [];
 let now = 0;
 const emit = vm.runInNewContext(source.slice(a, b) + '\n;emitRunningNoise', {
  state, entities: [aroundCorner, beyondHearingRange, passive],
  performance: {now: () => now},
  solid: (x, y) => x < 1 || x > 12 || y < 1 || y > 6 || (x === 3 && y !== 4),
  sanctuaryAt: (x, y) => sanctuary.has(`${x},${y}`), tile: () => 1,
  beep: (...args) => sounds.push(args)
 });
 const clearAlert = () => { delete aroundCorner.lastSeen; delete aroundCorner.pursuit; };

 emit(2, 2);
 assert.equal(aroundCorner.pursuit, 4);
 assert.equal(aroundCorner.lastSeen.x, 2);
 assert.equal(aroundCorner.lastSeen.y, 2);
 assert.equal(beyondHearingRange.lastSeen, undefined);
 assert.equal(passive.lastSeen, undefined);
 assert.equal(sounds.length, 1);

 clearAlert();
 now = 399;
 emit(2, 2);
 assert.equal(aroundCorner.lastSeen, undefined);
 assert.equal(sounds.length, 1);
 now = 400;
 emit(2, 2);
 assert.equal(aroundCorner.pursuit, 4);
 assert.equal(sounds.length, 2);

 clearAlert();
 now = 800;
 state.hall = {index: 0};
 emit(2, 2);
 state.hall = null;
 sanctuary.add('2,2');
 emit(2, 2);
 sanctuary.delete('2,2');
 state.retreatGrace = 1;
 emit(2, 2);
 state.retreatGrace = 0;
 assert.equal(aroundCorner.lastSeen, undefined);
 assert.equal(sounds.length, 2);

 sanctuary.add('3,4');
 emit(2, 2);
 assert.equal(aroundCorner.lastSeen, undefined);
 assert.equal(sounds.length, 3);
});

test('sanctuaries start empty, stagger arrivals and retain saved residents',()=>{
 const a=source.indexOf('function sanctuaryResidentSpawn('),b=source.indexOf('function sanctuaryResidents(',a);
 assert.ok(a>=0&&b>a);
 const context={residentDestination:(p,seconds)=>seconds<=120?'departed':p.rooms[0]};
 const refugeStart=source.indexOf('function basicRefuge('),refugeEnd=source.indexOf('function basicRefugeWalkable(',refugeStart);
 assert.ok(refugeStart>=0&&refugeEnd>refugeStart);
 const {sanctuaryArrivalDue,stageSanctuaryArrivals}=vm.runInNewContext(source.slice(refugeStart,refugeEnd)+source.slice(a,b)+';({sanctuaryArrivalDue,stageSanctuaryArrivals})',context);
 const roster=Array.from({length:5},(_,i)=>({name:'Resident '+i,rooms:['dorm']}));
 const run={floor:1,chapter:'descent',guildTrained:false,collapseLeft:900},h={index:0,wing:'dorm',x:5,y:7},q={};
 const open=(w,x,y)=>x>=1&&x<=11&&y>=2&&y<=7&&!(x===6&&y>=6);
 const stage=()=>stageSanctuaryArrivals(q,h,run,roster,open,{nx:7,ny:7});
 assert.equal(stage(),0);assert.equal(q.residents.length,0);
 Object.assign(run,{chapter:'mine',guildTrained:true,collapseLeft:721});
 assert.equal(stage(),0);
 run.collapseLeft=720;assert.equal(stage(),1);assert.equal(q.residents.length,1);
 assert.notDeepEqual([q.residents[0].x,q.residents[0].y],[5,7]);
 assert.notDeepEqual([q.residents[0].x,q.residents[0].y],[7,7]);
 q.residents[0].trust=3;q.residents[0].recruited=true;
 assert.equal(stage(),0);
 run.collapseLeft=645;assert.equal(stage(),1);
 assert.equal(q.residents[0].trust,3);assert.equal(q.residents[0].recruited,true);
 assert.equal(stage(),0);
 run.collapseLeft=120;assert.equal(stage(),0);
 assert.equal(sanctuaryArrivalDue({...run,collapseLeft:810,floor:2},0,0),true);
 assert.equal(sanctuaryArrivalDue({...run,collapseLeft:810,floor:2},1,0),false);
 assert.equal(sanctuaryArrivalDue({...run,collapseLeft:600,guildTrained:false},0,0),false);
 const reloaded=JSON.parse(JSON.stringify(q));assert.equal(stageSanctuaryArrivals(reloaded,h,run,roster,open),0);
 assert.equal(reloaded.residents[0].trust,3);
 const basic={refugeKind:'basic'};
 assert.equal(stageSanctuaryArrivals(basic,h,{...run,collapseLeft:600},roster,open),0);
 assert.equal(basic.residents,undefined);
});


test('original destruction cues and descent composition have bounded audio envelopes',()=>{
 const music=fs.readFileSync('music.js','utf8');
 const end=music.indexOf('window.startDungeonAudio');
 const {disasterSoundPlan,descentMusicCell}=vm.runInNewContext(music.slice(0,end)+';({disasterSoundPlan,descentMusicCell})');
 for(const kind of ['collapse','aftershock','stair']){
  const plan=disasterSoundPlan(kind);assert.ok(plan.length>=2&&plan.length<=8);
  for(const [type,delay,length,from,to,volume] of plan){
   assert.ok(['rumble','crash','glass','debris','siren'].includes(type));
   assert.ok(delay>=0&&length>0&&delay+length<=4);
   assert.ok(from>0&&to>0&&volume>0&&volume<=.2);
  }
 }
 assert.equal(disasterSoundPlan('unknown').length,0);
 assert.ok(disasterSoundPlan('collapse').some(n=>n[0]==='siren'));
 const signatures=new Set();
 for(let p=0;p<24;p++){
  const c=descentMusicCell(p);assert.equal(c.beat,.52);
  assert.ok(c.notes.length<=3);
  for(const [pitch,length,volume,type,offset] of c.notes){assert.ok(pitch>=20&&pitch<=84&&length>0&&volume>0&&volume<=.1&&offset>=0&&offset<.52);assert.ok(['triangle','sine'].includes(type));}
  signatures.add(JSON.stringify(c.notes));assert.deepEqual(c,descentMusicCell(p+24));
 }
 assert.ok(signatures.size>=12);
});

test('scenery contact shadows are distinct, deterministic and confined to their ground tile',()=>{
 const a=source.indexOf('const sceneryShadowFootprints='),b=source.indexOf('function wallCapProfile(',a);
 assert.ok(a>=0&&b>a);
 const paint=vm.runInNewContext(source.slice(a,b)+';paintSceneryContactShadow');
 const signatures=new Set();
 for(let art=0;art<9;art++){
  const calls=[],g={fillRect(x,y,w,h){assert.ok([x,y,w,h].every(Number.isInteger));assert.ok(x>=96&&y>=160&&w>0&&h>0&&x+w<=128&&y+h<=192);calls.push([this.fillStyle,x,y,w,h])}};
  assert.equal(paint(g,3,5,art),true);
  assert.equal(calls.length,3);signatures.add(JSON.stringify(calls));
  assert.equal(calls[2][0],'#080b12a0');
 }
 assert.equal(signatures.size,9);
 for(const art of [-1,9,NaN,'1',null])assert.equal(paint({fillRect(){assert.fail('invalid art painted')}},0,0,art),false);
});

test('resize repaints after canvas pixel reset and skips unchanged dimensions',()=>{
 const a=source.indexOf('function playfieldDimensions('),b=source.indexOf('function sizePlayfield(',a);
 assert.ok(a>=0&&b>a);
 const {playfieldDimensions,applyPlayfieldDimensions}=vm.runInNewContext(source.slice(a,b)+';({playfieldDimensions,applyPlayfieldDimensions})');
 const dims=playfieldDimensions(400,300,true,3);
 assert.equal(dims.width,600);assert.equal(dims.height,450);assert.equal(dims.zoom,1.5*1.12);
 const target={width:960,height:600};let paints=0;
 const repaint=()=>{paints++;assert.equal(target.width,600);assert.equal(target.height,450)};
 assert.equal(applyPlayfieldDimensions(target,dims,repaint),true);
 assert.equal(applyPlayfieldDimensions(target,dims,repaint),false);
 assert.equal(applyPlayfieldDimensions(target,null,repaint),false);
 assert.equal(paints,1);
 assert.equal(playfieldDimensions(0,300,true,3),null);
 assert.equal(playfieldDimensions(400,300,false,3).width,960);
});
