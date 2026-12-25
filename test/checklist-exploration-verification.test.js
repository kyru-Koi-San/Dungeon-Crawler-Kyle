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
 return {fixture,state:()=>state,tiles:()=>tiles,seen:()=>seen,writeCampaign,load,updateStamina,canSprint,staminaAmount,fieldSight,torchReaches,lightShade,useItem,tier:id=>state.inventory.find(i=>i.id===id)?.qty??0,emitRunningNoise,addEnemy:e=>entities.push(e)};})()`,
 {document,localStorage,Math:math,crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},location:{reload(){reloads++}},Image:class{},Option:class{constructor(text,value){Object.assign(this,{text,value})}},clearInterval(){},setTimeout(){},clearTimeout(){},window:win,performance:{now:()=>now}});
 return {api,storage,lists,setSaveFailure:value=>{failSave=value},advance:ms=>{now+=ms},node:document.querySelector,reloads:()=>reloads};
}
test('04.08 resting and walking recover sprint fatigue; exhaustion persists through a save round trip',()=>{
 const {api}=harness();api.fixture();const st=api.state();
 assert.equal(api.staminaAmount(st),100);while(api.canSprint(st))api.updateStamina(st,true,.1);
 assert.equal(st.stamina,0);assert.equal(st.runExhausted,true);
 for(let i=0;i<15;i++)api.updateStamina(st,false,.1);
 const recovered=st.stamina;assert.ok(recovered>0&&recovered<25);assert.equal(api.canSprint(st),false);
 api.writeCampaign();api.fixture();assert.equal(api.load(),true);const reloaded=api.state();
 assert.equal(reloaded.stamina,recovered);assert.equal(api.canSprint(reloaded),false);
 for(let i=0;i<10;i++)api.updateStamina(reloaded,false,.1);
 assert.equal(api.canSprint(reloaded),true);
 for(let i=0;i<100;i++)api.updateStamina(reloaded,false,.1);
 assert.equal(reloaded.stamina,100);
});
test('09.05 torch consumes exactly one, reveals extra tiles but not through masonry, and survives reload',()=>{
 const {api}=harness();api.fixture();
 api.state().inventory=[{id:'torch',name:'Torch',qty:2}];
 api.tiles()[7][8]=2;
 assert.equal(api.fieldSight(14,8),false);
 assert.equal(api.fieldSight(8,4),false);
 api.useItem('torch',true);
 assert.equal(api.tier('torch'),1);
 assert.equal(api.state().torchTurns,40);
 assert.equal(api.fieldSight(14,8),true);
 assert.equal(api.seen()[8][14],true);
 assert.equal(api.torchReaches(8,4),false);
 assert.equal(api.seen()[4][8],false);
 assert.ok(api.lightShade(5,7,0)<api.lightShade(5,5,0));
 api.fixture();assert.equal(api.load(),true);
 assert.equal(api.tier('torch'),1);assert.equal(api.state().torchTurns,40);
 assert.equal(api.fieldSight(14,8),true);assert.equal(api.fieldSight(8,4),false);
});
test('06.12 running noise reaches nearby enemies around corners, respects distance and walls, and is disabled in sanctuaries',()=>{
 const {api}=harness();api.fixture();
 const enemy=(x,y)=>({x,y,type:'enemy',sprite:'sewer-rat',alive:true});
 const near=enemy(10,8),sealed=enemy(8,5),far=enemy(15,15);
 for(const [x,y] of [[8,4],[7,5],[9,5],[8,6]])api.tiles()[y][x]=2;
 for(const e of [near,sealed,far])api.addEnemy(e);
 api.emitRunningNoise(8,8);assert.ok(near.pursuit>0);assert.equal(near.lastSeen.x,8);
 assert.equal(sealed.lastSeen,undefined);assert.equal(far.lastSeen,undefined);
 api.fixture();const outside=enemy(10,8);api.addEnemy(outside);
 api.state().hall={index:0,x:6,y:6};
 api.emitRunningNoise(8,8);assert.equal(outside.lastSeen,undefined);
});