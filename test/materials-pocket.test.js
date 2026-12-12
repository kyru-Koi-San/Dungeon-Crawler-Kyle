'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),stop=source.indexOf("if('serviceWorker' in navigator");
assert.ok(stop>0);
function harness(){
 const nodes=new Map(),storage=new Map(),lists=new Map();let html='';
 const make=()=>({classList:{contains:()=>true,add(){},remove(){},toggle(){}},dataset:{},style:{},getContext(){return {}},addEventListener(){}});
 const node=k=>{if(!nodes.has(k))nodes.set(k,make());return nodes.get(k)};
 const document={body:make(),querySelector:node,querySelectorAll:k=>lists.get(k)||[],addEventListener(){}};
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 const window={matchMedia:()=>({matches:false}),addEventListener(){}};
 const api=vm.runInNewContext(source.slice(0,stop)+`
 render=()=>{};feed=()=>{};notify=()=>{};drawOutfit=()=>{};outfitPanel=()=>'';showModal=globalThis.capture;
 function fixture(){
  state={...fresh(),chapter:'mine',floor:4,guildTrained:true,identityLocked:true,x:8,y:8,character:{name:'Fixture',race:'Human'},sanctuaries:[]};
  W=H=18;tiles=Array.from({length:H},()=>Array(W).fill(1));seen=tiles.map(row=>row.map(()=>true));
  entities=[];bossFight=null;bagPage=0;bagSection='general';
 }
 return {fixture,state:()=>state,backpack,isCraftingMaterial,craftingPocketIds,craftAt,dismantleGear,receivePartyLoot,receiveLoot,quantity,writeCampaign,load,
    party:net=>{window.DCKNet=net},show:(p)=>{bagSection=p;bagPage=0;backpack()}};
 })()`,{document,localStorage,window,Image:class{},capture:v=>{html=v},performance:{now:()=>1000},setTimeout(){},clearTimeout(){}});
 return {api,node,html:()=>html,slots:()=>[...html.matchAll(/data-slot="\d+" title="([^"]+)"/g)].map(m=>m[1])};
}

test('materials pocket shows each current material exactly once and leaves supplies, gear and boxes separate',()=>{
 const {api,node,html,slots}=harness();api.fixture();
 const st=api.state(),ids=[...api.craftingPocketIds];
 api.receiveLoot(Object.fromEntries([...ids,'food','dock-knife-1','box-Bronze'].map(id=>[id,1])));
 assert.equal(ids.length,12);
 const before=JSON.stringify(st.inventory),names=st.inventory.filter(api.isCraftingMaterial).map(i=>i.name);
 assert.equal(names.length,ids.length);assert.equal(new Set(names).size,ids.length);
 api.show('materials');assert.match(html(),/Pocket 1 \/ 1 · 12 stacks/);assert.equal(slots().length,12);
 assert.doesNotMatch(html(),/id="bagHot"/);
 if(!html().includes('aria-pressed="true">Organize A–Z'))node('#bagOrganize').onclick();
 assert.deepEqual(slots(),[...names].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'})));
 api.show('general');assert.deepEqual(slots(),['Dock knife','Trail ration']);
 api.show('boxes');assert.deepEqual(slots(),['Bronze loot box']);
 assert.equal(JSON.stringify(st.inventory),before);
});

test('material loot, crafting and dismantling share the same stacks through save reload',()=>{
 const {api,slots}=harness();api.fixture();const st=api.state(),acks=[];
 const guest={inRoom:true,isHost:false,roomCode:'material-test',ackLoot:id=>acks.push(id)};
 api.party(guest);
 const id='a'.repeat(32),delivery={delivery:id,items:{scrap:3,fuel:2,'gem-ruby':1,'dock-knife-1':1}};
 assert.equal(api.receivePartyLoot(delivery),true);assert.equal(api.receivePartyLoot(delivery),true);
 assert.equal(acks.length,2);assert.equal(api.quantity('scrap'),3);
 const workshop={kind:'craft',x:9,y:8},forge={id:'forge',x:8,y:9};
 st.worksites=[workshop];st.cityServices=[forge];
 assert.equal(api.craftAt(workshop,'torch'),false);assert.equal(api.quantity('scrap'),3);
 api.party(null);
 assert.equal(api.craftAt(workshop,'torch'),true);
 assert.equal(api.quantity('scrap'),2);assert.equal(api.quantity('fuel'),1);assert.equal(api.quantity('torch'),1);
 assert.equal(api.dismantleGear(forge,st.inventory.find(i=>i.id==='dock-knife-1')),true);
 assert.equal(api.quantity('scrap'),3);assert.equal(api.quantity('dock-knife-1'),0);
 api.show('materials');assert.equal(slots().length,3);assert.ok(slots().includes('Ruby'));
 api.writeCampaign();api.fixture();assert.equal(api.load(),true);
 api.party(guest);assert.equal(api.receivePartyLoot(delivery),true);assert.equal(api.quantity('scrap'),3);
 assert.equal(api.quantity('torch'),1);assert.equal(api.quantity('gem-ruby'),1);assert.equal(api.quantity('dock-knife-1'),0);
 api.show('materials');assert.equal(slots().length,3);
});
