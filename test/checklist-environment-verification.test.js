'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'), boundary=source.indexOf("if('serviceWorker' in navigator");
assert.ok(boundary>0);
function harness(random=Math.random){
 const make=()=>({
  elements:{petName:{value:''}},subnodes:new Map(),_html:'',
  set innerHTML(v){this._html=v;this.children=[]},get innerHTML(){return this._html},
  querySelector(k){if(!this.subnodes.has(k))this.subnodes.set(k,make());return this.subnodes.get(k)},
  add(v){this.children.push(v)},appendChild(v){this.children.push(v)},
  children:[],open:false,disabled:false,style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return true}},
  createTHead(){return make()},createTBody(){return make()},insertRow(){return make()},insertCell(){const cell=make();this.lastChild=cell;return cell},
  selectedIndex:0,get selectedOptions(){return this.children.slice(this.selectedIndex,this.selectedIndex+1)},
  getContext(){if(!this.ctx){this.ctx={
   ops:[],clearRect(){},drawImage(){},
   fillRect(...r){this.ops.push(['rect',this.fillStyle,...r])},
   beginPath(){},arc(x,y){this.point=[x,y]},fill(){this.ops.push(['dot',this.fillStyle,...this.point])}
  }}return this.ctx},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},
  append(...children){this.children.push(...children)},click(){this.onclick?.()},after(el){this.afterNode=el},replaceChildren(){this.children=[];this._html=''}
 });
 const dom=new Map(),storage=new Map(),lists=new Map();let reloads=0,failSave=false;
 const math=Object.create(Math);math.random=random;let now=1000;
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>{if(failSave)throw Error('Storage unavailable');storage.set(k,v)},removeItem:k=>storage.delete(k)};
 const document={getElementById:()=>null,body:make(),querySelector:k=>{if(!dom.has(k))dom.set(k,make());return dom.get(k)},querySelectorAll:k=>lists.get(k)||[],addEventListener(){},createElement:make};
 const win={matchMedia:()=>({matches:false}),addEventListener(){}};
 const api=vm.runInNewContext(source.slice(0,boundary)+ `
 const originalBackpack=backpack, originalAi=ai;
 crawlerPose=()=>({});drawAnimal=()=>{};render=()=>{};ai=()=>{};feed=()=>{};notify=()=>{};caption=()=>{};showModal=()=>{};closeModal=()=>{};backpack=()=>{};openTab=()=>{};bossScreen=()=>{};beep=()=>{};
 function fixture(floor=2){const n=17;state={...fresh(),floor,chapter:'mine',character:{name:'Verifier',race:'Human'},x:8,y:8,guildTrained:true,identityLocked:floor>=4,patrolFloor:floor,rivalFloor:floor,hazardFloor:floor,discoveryFloor:floor,secretFloor:floor};bossFight=null;W=H=n;tiles=Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>x&&y&&x<n-1&&y<n-1?1:2));seen=tiles.map(row=>row.map(()=>false));entities=[];step=null;safeCheckpoint=null;switchingCampaign=false;lastRunNoiseAt=-Infinity;activeLoot=null;remoteLoot=null;}
 return {fixture,state:()=>state,tiles:()=>tiles,seen:()=>seen,writeCampaign,load,fieldSight,addEnemy:e=>entities.push(e),drawMini,reveal,expandedMapMarkers,recordMapCityVisit,discoveryMenu,openSecret,buildRiskShortcuts,installShortcutHazards,triggerHazard,miniTerrainNode:()=>miniTerrain,dungeonStoryKind,paintDungeonStory,fieldEncounterMenu,setModal:fn=>{showModal=fn},tier:id=>state.inventory.find(i=>i.id===id)?.qty??0,campaignRecord,observeGeneratedLayout:()=>{const widths=new Set(),shapes=new Set(),spec=variedRoomSpec,band=carveCorridorBand;variedRoomSpec=(...args)=>{const room=spec(...args);shapes.add(room.shape);return room};carveCorridorBand=(carve,x,y,w,h)=>{widths.add(w);return band(carve,x,y,w,h)};try{generate()}finally{variedRoomSpec=spec;carveCorridorBand=band}return {widths:[...widths],shapes:[...shapes]}},setMap:(w,h)=>{W=w;H=h;tiles=Array.from({length:h},()=>Array(w).fill(2));seen=tiles.map(r=>r.map(()=>false))},entities:()=>entities};})()`,
 {document,localStorage,Math:math,crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},location:{reload(){reloads++}},Image:class{},Option:class{constructor(text,value){Object.assign(this,{text,value})}},clearInterval(){},setTimeout(){},clearTimeout(){},window:win,performance:{now:()=>now}});
 return {api,storage,lists,setSaveFailure:value=>{failSave=value},advance:ms=>{now+=ms},node:document.querySelector,reloads:()=>reloads};
}
test('09.02 actual minimap paints remembered terrain and sight-limited red and white markers',()=>{
 const {api,node,advance}=harness();api.fixture(2);
 const mini=node('#minimap');mini.width=170;mini.height=170;
 const mob=(x,y,extra={})=>({x,y,type:'enemy',alive:true,rosterVersion:2,...extra});
 const live=mob(9,8),grub=mob(8,9,{passiveGrub:true}),body=mob(7,8,{alive:false}),hidden=mob(11,8),looted=mob(8,7,{alive:false,looted:true});
 for(const e of [live,grub,body,hidden,looted])api.addEnemy(e);
 api.tiles()[8][10]=2;api.reveal();
 assert.equal(api.seen()[8][9],true);assert.equal(api.seen()[8][11],false);
 api.drawMini();
 const ops=mini.getContext('2d').ops,base=api.miniTerrainNode().getContext('2d').ops;
 assert.ok(base.some(v=>v[1]==='#655e50'&&v[2]===90&&v[3]===80));
 assert.ok(!base.some(v=>v[2]===110&&v[3]===80),'undiscovered floor cell remains dark');
 assert.deepEqual(ops.filter(v=>v[1]==='#e34e4b'),[['dot','#e34e4b',95,85]]);
 assert.deepEqual(ops.filter(v=>v[1]==='#eeeeee'||v[1]==='#eee'),[['dot','#eeeeee',85,95],['rect','#eee',73,83,3,3]]);
 api.state().x=12;api.reveal();advance(180);ops.length=0;api.drawMini();
 assert.ok(ops.some(v=>v[1]==='#e34e4b'&&v[2]===115));assert.ok(!ops.some(v=>v[1]==='#e34e4b'&&v[2]===95));
 assert.equal(api.seen()[8][9],true,'moving away does not erase revealed terrain');
});

test('09.06 save/reload preserves map discovery and visited static indicators without keeping stale live markers',()=>{
 const {api}=harness();api.fixture(6);const st=api.state();
 const site={id:'market',x:9,y:8};st.cityServiceFloor=6;st.cityServices=[site];
 st.sanctuaries=[{x:6,y:8,visitedGuild:true,door:{x:7,y:8},room:{x:5,y:7,w:2,h:3}}];
 const foe={x:8,y:9,type:'enemy',alive:true,rosterVersion:2};
 const fallen={x:9,y:9,type:'enemy',alive:false,rosterVersion:2};
 api.addEnemy(foe);api.addEnemy({...foe,y:10});api.addEnemy(fallen);api.reveal();assert.equal(api.recordMapCityVisit(st,site),true);
 const marks=()=>Array.from(api.expandedMapMarkers(api.state(),api.entities(),api.seen(),api.fieldSight),v=>v.kind).sort();
 assert.deepEqual(marks(),['body','city','mobs','sanctuary']);
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 assert.deepEqual(marks(),['body','city','mobs','sanctuary']);
 assert.equal(api.seen()[8][9],true);assert.equal(api.seen()[14][14],false);
 api.state().x=14;api.state().y=14;api.reveal();
 assert.deepEqual(marks(),['city','sanctuary']);
 assert.equal(api.seen()[8][9],true);
});

test('09.03 a field cache and secret reward are one-time, and procedural shortcuts carry working hazards',()=>{
 const {api,node}=harness(()=>.9);
 api.fixture(1);let st=api.state();
 const cache={id:'1-0',kind:'cache',x:9,y:8,used:false};
 st.discoveries=[cache];api.discoveryMenu(cache);
 node('#discoverUse').onclick();node('#discoverUse').onclick();
 assert.equal(cache.used,true);assert.equal(st.gold,16);assert.equal(api.tier('tonic'),1);assert.equal(api.campaignRecord().finds,1);
 const secret={kind:'vault',x:9,y:8,cx:12,cy:8,dx:1,dy:0,approachX:8,approachY:8};
 st.secrets=[secret];for(let y=6;y<=10;y++)for(let x=9;x<=14;x++)api.tiles()[y][x]=2;
 api.openSecret(secret);api.openSecret(secret);
 assert.equal(secret.opened,true);assert.equal(api.tiles()[8][9],1);assert.equal(api.tiles()[8][10],1);assert.equal(api.tiles()[8][12],1);
 assert.equal(api.entities().filter(e=>e.type==='loot').length,1);assert.equal(api.campaignRecord().finds,2);
 for(const floor of [2,3,4]){
  api.fixture(floor);api.setMap(37,35);st=api.state();st.x=32;st.y=30;st.collapseLeft=800;
  for(let y=2;y<=19;y++)for(const x of [2,3,4,9,10,11,16,17,18])api.tiles()[y][x]=1;
  for(let x=2;x<=32;x++)api.tiles()[19][x]=1;
  for(let y=19;y<=30;y++)api.tiles()[y][32]=1;
  api.buildRiskShortcuts();if(st.shortcuts.length)break;
 }
 assert.ok(st.shortcuts.length>0);
 const route=st.shortcuts[0];assert.ok(route.savedSteps>0);assert.ok(route.cells.every(p=>api.tiles()[p.y][p.x]===1));
 st.hazards={};api.installShortcutHazards();
 const {x,y}=route.hazard;assert.equal(st.hazards[y*37+x].shortcut,true);
 assert.equal(api.triggerHazard(x,y),true);assert.ok(st.hp<100);assert.equal(st.hazards[y*37+x].spent,true);
 assert.equal(api.triggerHazard(x,y),false);
});

test('08.04 real floor generation uses varied footprints and switches corridor width by layout',()=>{
 const {api}=harness(()=>.45);
 for(const [floor,theme,width] of [[1,'vault',3],[4,'signal',4]]){
  api.fixture(floor);const {shapes,widths}=api.observeGeneratedLayout();
  assert.equal(api.state().layoutTheme,theme);
  assert.deepEqual(Array.from(widths),[width]);
  for(const shape of ['alcove','gallery','ring','stepped','twin','cross','diamond','octagon'])assert.ok(shapes.includes(shape),shape);
  const tiles=api.tiles(),{x,y}=api.state();assert.equal(tiles[y][x],1);
  const ends=tiles.flat().filter(v=>v===3);assert.equal(ends.length,1);
 }
});

test('09.04 abandoned camps and belongings have distinct art and a genuine safe-or-risky encounter',()=>{
 const {api,node}=harness(()=>.9);const ctx=node('#game').getContext('2d');
 api.fixture(2);api.setMap(64,64);const sites=new Map();
 for(let y=1;y<63;y++)for(let x=1;x<63;x++){
  const kind=api.dungeonStoryKind(2,x,y);if(kind>=0&&!sites.has(kind))sites.set(kind,[x,y]);
 }
 assert.ok(sites.has(0)&&sites.has(1));
 const draw=point=>{ctx.ops.length=0;api.paintDungeonStory(...point,0,0);return ctx.ops.slice()};
 const pack=draw(sites.get(0)),camp=draw(sites.get(1));
 assert.ok(pack.length>0&&camp.length>0);assert.notDeepEqual(pack,camp);
 assert.deepEqual(draw(sites.get(1)),camp,'scene detail must stay deterministic');
 const [x,y]=sites.get(1);api.state().sanctuaries=[{x,y}];assert.deepEqual(draw([x,y]),[]);
 for(const risky of [false,true]){
  api.fixture(2);const st=api.state(),event={kind:'event',eventKind:0,x:9,y:8,eventRoll:.01};
  st.discoveries=[event];let html='';api.setModal(s=>{html=s});api.fieldEncounterMenu(event);
  assert.match(html,/cold campfire/);assert.match(html,/Recover scattered rations/);assert.match(html,/Search the abandoned backpack/);
  const select=node(risky?'#eventRisk':'#eventSafe').onclick;select();select();
  assert.equal(event.choice,risky?'risk':'safe');assert.equal(api.tier(risky?'wire':'food'),risky?3:1);
  assert.equal(st.hp,risky?90:100);assert.equal(api.campaignRecord().finds,1);
  api.writeCampaign();api.fixture(2);assert.equal(api.load(),true);
  assert.equal(api.state().discoveries[0].used,true);assert.equal(api.campaignRecord().finds,1);
 }
});
