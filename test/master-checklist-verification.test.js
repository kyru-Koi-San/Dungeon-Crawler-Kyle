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
 return {fixture, state:()=>state, tiles:()=>tiles, seen:()=>seen, saveKey,slotKey,writeCampaign,persistCampaign,load,campaignMenu,updateStamina,canSprint,staminaAmount,fieldSight,torchReaches,lightShade,useItem,guardianRewardTier,ancestries,skillPaths,subclasses,chooseClass,chooseSubclass,trainBranch,guildIdentity,guardianRelic,guardianGem,emitRunningNoise,addEnemy:e=>entities.push(e),achievementBanner,isPaused:()=>pauseStarted!==null,personalMenusLocked, 
 battle:e=>{entities.push(e);bossFight={e,group:[],turn:1,partyActions:{}}},bossTurn,resolvedStrike,
 tier:id=>state.inventory.find(i=>i.id===id)?.qty??0,
 hotUse,assignHot,prepared,worksiteMenu,craftAt,rideWear,strideDuration,achievementEntry,ridiculous,
 captureModal:fn=>{let html='';const stop={},original=showModal;showModal=content=>{html=content;throw stop};try{fn()}catch(e){if(e!==stop)throw e}finally{showModal=original}return html},
 renderEncounter:()=>encounterScreen(), setModal:fn=>{showModal=fn},
 inspectItem,inspectOwned,revealBoxReward,loot,oddEquipmentFlags,physicalStrikeDamage,storageMenu,receivePartyLoot,acceptPartyAction,equipItem,
 populateWorksites, grubCampAction, grubCampProfile, actualCraftCost, craftRecipes, craftingLevel, animateTurn, enemyTick, encounter:()=>bossFight,
 setEncounterProbe:fn=>{beginBoss=fn}, installParty:net=>{window.DCKNet=net},
 floorEnemy, bossIntent, marketResale, cityMarket, moveStack, dismantleGear, strikeBreakable, receiveLoot,
 skillsPanel,trainRace,spellLoadoutPanel,
 renderSpellCommands:()=>encounterScreen(true),
 openActualSkillBag:(()=>{return ()=>{backpack=originalBackpack;drawOutfit=()=>{};bagSection='skills';backpack()}})(),
 guildMaster, setDialogueProbe:fn=>{dialogueFrame=fn}, placeAnimal,meetAnimal,petVictory,petStats,companionMenu,
 recruitRival,recruitedCrawlers,allyReaction,allyMood,partyBond,mediateParty,changeAllyLoyalty,
 gearLook,rollReward,equippedCondition,wearEquipped,wornPenalty,forgeRepair,relicOffense,relicDefense,finishStep,
 probeQuips:fn=>{caption=fn;ai=originalAi;return quips.slice()},
 citySupplyMenu,cityGearStock,cityGearBuy,factionBoard,factionShop,factionRecord,changeFaction,recordReputation,campaignRecord,
 factionStoryMenu,factionStoryResolve,tickFactionAmbush,factionPatrols,tickFactionPatrols,campDefenseMenu,
 drawMini,reveal,expandedMapMarkers,recordMapCityVisit,discoveryMenu,openSecret,buildRiskShortcuts,installShortcutHazards,triggerHazard,
 miniTerrainNode:()=>miniTerrain,
 dungeonStoryKind,paintDungeonStory,fieldEncounterMenu,
 observeGeneratedLayout:()=>{const widths=new Set(),shapes=new Set(),spec=variedRoomSpec,band=carveCorridorBand;variedRoomSpec=(...args)=>{const room=spec(...args);shapes.add(room.shape);return room};carveCorridorBand=(carve,x,y,w,h)=>{widths.add(w);return band(carve,x,y,w,h)};try{generate()}finally{variedRoomSpec=spec;carveCorridorBand=band}return {widths:[...widths],shapes:[...shapes]}},
 setMap:(w,h)=>{W=w;H=h;tiles=Array.from({length:h},()=>Array(w).fill(2));seen=tiles.map(r=>r.map(()=>false))},
 entities:()=>entities, consumeRealLoot:source=>{drawLoot=()=>{};startLoot([{source,index:entities.indexOf(source),name:source.name}],null);transferLoot('all')}};})()`,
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
test('15.02 eight playable ancestries, six classes and twelve distinct subclass paths',()=>{
 const {api,node}=harness();assert.equal(new Set(api.ancestries).size,8);
 for(const race of api.ancestries){
  api.fixture(4);api.state().identityLocked=false;
  api.guildIdentity();node('#ascRace').value=race;node('#ascConfirm').onclick();node('#ascLock').onclick();
  assert.equal(api.state().character.race,race);assert.equal(api.state().identityLocked,true);
  api.fixture(4);assert.equal(api.load(),true);assert.equal(api.state().character.race,race);
 }
 const jobs=Object.keys(api.skillPaths);assert.equal(jobs.length,6);
 assert.deepEqual(Object.keys(api.subclasses).sort(),jobs.slice().sort());
 const chosen=[];
 for(const job of jobs)for(let choice=0;choice<2;choice++){
  api.fixture(4);const st=api.state();st.identityLocked=false;st.skillPoints=25;
  api.chooseClass(job);assert.equal(st.specialization,job);
  st.identityLocked=true;api.chooseSubclass(choice);assert.equal(st.subclass,undefined);
  st.floor=8;api.chooseSubclass(choice);assert.equal(st.subclass,undefined);
  for(const [branch] of api.skillPaths[job].nodes){api.trainBranch(branch);api.trainBranch(branch);}
  api.chooseSubclass(choice);assert.equal(st.subclass,api.subclasses[job][choice][0]);chosen.push(st.subclass);
 }
 assert.equal(new Set(chosen).size,12);
});
test('24.04 all three manual slots use actual menu actions, Cancel is non-destructive, and restart preserves slots',()=>{
 const {api,storage,node,reloads}=harness();api.fixture(1);
 const autosave=()=>JSON.parse(storage.get(api.saveKey));
 const slot=i=>JSON.parse(storage.get(api.slotKey(i)));
 const actions=i=>node('#saveSlots').children[i-1].children.slice(2);
 const confirmation=label=>node('#campaignNotice').children.find(x=>x.textContent===label);
 api.persistCampaign();assert.equal(autosave().state.gold,0);
 api.campaignMenu();assert.equal(actions(1)[1].disabled,true);
 for(let i=1;i<=3;i++){
  api.state().gold=i*11;actions(i)[0].onclick();assert.equal(slot(i).state.gold,i*11);
 }
 api.state().gold=99;api.persistCampaign();assert.equal(autosave().state.gold,99);
 actions(2)[0].onclick();confirmation('Cancel').onclick();assert.equal(slot(2).state.gold,22);
 actions(2)[0].onclick();confirmation('Confirm').onclick();assert.equal(slot(2).state.gold,99);
 actions(1)[1].onclick();confirmation('Cancel').onclick();assert.equal(reloads(),0);assert.equal(autosave().state.gold,99);
 actions(3)[1].onclick();confirmation('Confirm').onclick();assert.equal(reloads(),1);assert.equal(autosave().state.gold,33);
 api.fixture(1);assert.equal(api.load(),true);assert.equal(api.state().gold,33);
 api.campaignMenu();node('#freshCampaign').onclick();confirmation('Cancel').onclick();assert.equal(reloads(),1);
 node('#freshCampaign').onclick();confirmation('Confirm').onclick();assert.equal(reloads(),2);assert.equal(storage.has(api.saveKey),false);
 assert.deepEqual([1,2,3].map(i=>slot(i).state.gold),[11,99,33]);
});
test('07.06 six guardian victories award guaranteed premium tiers, appropriate relics and bonus gold',()=>{
 const {api}=harness();
 for(const floor of [3,6,9,12,15,18]){
  api.fixture(floor);const st=api.state();st.power=100;st.achievements.push('Management Has Been Terminated');
  const e={x:9,y:8,hp:1,max:1,atk:1,armor:0,xp:1,type:'enemy',name:'Guardian '+floor,boss:true,alive:true,sprite:'bone-champion'};
  api.battle(e);api.bossTurn('attack',100,'punch');
  const tier=floor===18?'Celestial':floor>=9?'Legendary':'Gold';
  assert.equal(e.alive,false,'floor '+floor);
  assert.equal(api.guardianRewardTier(floor),tier);
  assert.equal(api.tier('box-Gold'),tier==='Gold'?2:1);
  if(tier!=='Gold')assert.equal(api.tier('box-'+tier),1);
  assert.ok(st.gold>=250+floor*50);
  assert.equal(api.tier(api.guardianGem(floor)),1);
  const relic=api.guardianRelic(floor);
  if(relic)assert.equal(api.tier(relic),1);
 }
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
test('21.03 broadcast animation is wired and Skip advances the real queue then restores field input',()=>{
 const {api,node}=harness();api.fixture();
 const css=fs.readFileSync('style.css','utf8'), html=fs.readFileSync('index.html','utf8');
 assert.match(html,/<dialog id="awardScreen"[\s\S]*?<div class="award-medal"/);
 assert.match(css,/\.award-medal\{[^}]*animation:medal-sway/);
 assert.match(css,/@keyframes medal-sway/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.award-medal\{animation:none/);
 api.achievementBanner('First blood','Gold');api.achievementBanner('Scavenger',null);
 assert.equal(node('#awardScreen').open,true);assert.equal(api.isPaused(),true);
 assert.equal(node('#awardName').textContent,'First blood');assert.match(node('#awardReward').textContent,/Gold loot box/);
 node('#awardSkip').onclick();assert.equal(node('#awardName').textContent,'Scavenger');assert.equal(api.isPaused(),true);assert.equal(node('#awardReward').hidden,true);
 node('#awardSkip').onclick();assert.equal(node('#awardScreen').open,false);assert.equal(api.isPaused(),false);
});

test('05.11 a fresh human fights unarmed, X uses only assigned stock, and later learned spells are separate',()=>{
 const {api}=harness();api.fixture(1);
 const st=api.state();
 assert.equal(st.mp,0);assert.equal(st.maxMp,0);assert.equal(st.inventory.length,0);
 assert.match(api.captureModal(api.hotUse),/No eligible items/);
 const ration={id:'food',name:'Trail ration',qty:1};st.inventory.push(ration);st.hp=60;
 assert.equal(api.assignHot(ration),true);assert.equal(ration.qty,1);
 api.hotUse();assert.equal(ration.qty,0);assert.equal(st.hp,75);
 assert.match(api.captureModal(api.hotUse),/No eligible items/);
 assert.equal(st.mp,0);
 const enemy={x:9,y:8,hp:10,max:10,alive:true,type:'enemy',name:'Rat',sprite:'sewer-rat'};
 api.battle(enemy);
 const floorOne=api.captureModal(api.renderEncounter);
 for(const move of ['punch','kick','stomp'])assert.match(floorOne,new RegExp('data-boss="'+move+'"'));
 assert.doesNotMatch(floorOne,/data-boss="(?:spells|focus)"|Arc Pulse/);
 assert.equal(api.prepared().length,0);
 api.fixture(4);api.state().identityLocked=false;api.chooseClass('Arcanist');api.state().identityLocked=true;
 api.state().spellLoadout=['arcPulse','mend'];
 assert.deepEqual(Array.from(api.prepared()),['mend']);
 api.battle(enemy);
 assert.match(api.captureModal(api.renderEncounter),/data-boss="spells"/);
});

test('05.11 saved owners retain the retired award and its recorded prize without the obsolete instruction',()=>{
 const {api}=harness();const name='Unauthorized Indoor Fireworks';
 api.fixture(1);api.state().achievements.push(name);api.state().achievementPrizes={[name]:'Silver'};
 api.writeCampaign();api.fixture(1);assert.equal(api.load(),true);
 assert.deepEqual(Array.from(api.state().achievements),[name]);
 const journal=api.achievementEntry(name);
 assert.match(journal,/Unauthorized Indoor Fireworks/);assert.match(journal,/Legacy achievement/);
 assert.match(journal,/Silver loot box ×1/);assert.doesNotMatch(journal,/Arc Pulse/);
 assert.equal(api.tier('box-Silver'),0);
});

test('19.01 / 19.02 / 19.04 craft, mount, move faster, dismount, break down once, repair and reload a goblin bike',()=>{
 let random=.5;
 const {api,node}=harness(()=>random);api.fixture(3);
 const st=api.state(),site={x:9,y:8,kind:'craft'};
 st.worksiteFloor=3;st.worksites=[site];
 st.inventory=Object.entries({scrap:7,rubber:3,wire:3,fuel:2}).map(([id,qty])=>({id,name:id,qty}));
 const walk=api.strideDuration();let html='';api.setModal(v=>{html=v});
 assert.equal(api.craftAt({...site},'bike'),false);
 api.worksiteMenu(site);assert.match(html,/GOBLIN WORKSHOP/);
 node('#recipe-bike').onclick();assert.equal(st.bike.durability,100);assert.equal(st.bike.mounted,false);
 for(const [id,n] of Object.entries({scrap:2,rubber:0,wire:1,fuel:0}))assert.equal(api.tier(id),n);
 assert.equal(api.craftAt(site,'bike'),false);
 assert.match(html,/Mount bike · 100%/);node('#bikeMount').onclick();
 assert.equal(st.bike.mounted,true);assert.ok(api.strideDuration()<walk);
 api.rideWear();assert.equal(st.bike.durability,99);
 random=.01;api.rideWear();assert.equal(st.bike.durability,87);
 api.worksiteMenu(site);assert.match(html,/Dismount bike/);node('#bikeMount').onclick();
 assert.equal(st.bike.mounted,false);assert.equal(api.strideDuration(),walk);api.rideWear();assert.equal(st.bike.durability,87);
 api.worksiteMenu(site);node('#bikeMount').onclick();for(let i=0;i<8;i++)api.rideWear();
 assert.equal(st.bike.durability,0);assert.equal(st.bike.mounted,false);assert.equal(api.tier('scrap'),4);
 api.rideWear();assert.equal(api.tier('scrap'),4);
 api.fixture(3);assert.equal(api.load(),true);assert.equal(api.state().bike.durability,0);
 const restoredSite=api.state().worksites[0];
 api.worksiteMenu(restoredSite);assert.doesNotMatch(html,/Mount bike/);node('#recipe-repair').onclick();
 assert.equal(api.state().bike.durability,100);assert.equal(api.tier('scrap'),2);assert.equal(api.tier('wire'),0);
 node('#bikeMount').onclick();api.fixture(3);assert.equal(api.load(),true);
 assert.equal(api.state().bike.mounted,true);assert.ok(api.strideDuration()<walk);
});

test('21.02 / 21.04 named achievement broadcasts describe real loot tiers and cannot re-award after reload',()=>{
 const {api,node}=harness();api.fixture();
 const rows=[['Local Pest Control','Bronze',/first dungeon enemy/],['Estate Sale Enthusiast','Silver',/fifteen loot containers/],['Population Control Department','Celestial',/one hundred dungeon enemies/]];
 for(const [name,tier,description] of rows){
  api.ridiculous(name,tier);api.ridiculous(name,tier);
  assert.equal(node('#awardName').textContent,name);assert.match(node('#awardDescription').textContent,description);
  assert.match(node('#awardReward').textContent,new RegExp(tier+' loot box'));
  assert.equal(api.tier('box-'+tier),1);node('#awardSkip').onclick();
 }
 assert.equal(node('#awardScreen').open,false);
 api.writeCampaign();api.fixture();assert.equal(api.load(),true);
 for(const [name,tier,description] of rows){
  api.ridiculous(name,tier);assert.equal(api.tier('box-'+tier),1);
  assert.equal(api.state().achievements.filter(n=>n===name).length,1);assert.match(api.achievementEntry(name),description);
  assert.match(api.achievementEntry(name),new RegExp(tier+' loot box'));
 }
 assert.equal(node('#awardScreen').open,false);
});

test('18.01 Floor 2 has communities, while Floor 3 onward places reachable workshop tiles',()=>{
 const {api}=harness(()=>.5);
 for(let floor=1;floor<=18;floor++){
  api.fixture(floor);api.populateWorksites();
  const st=api.state(),sites=st.worksites;
  assert.equal(sites.length,floor===1?0:floor===2?8:6,'floor '+floor);
  for(const site of sites){
   assert.equal(site.kind,floor===2?'grub':'craft');
   assert.equal(api.tiles()[site.y][site.x],1);
   assert.ok(Math.hypot(site.x-st.x,site.y-st.y)>8);
  }
  assert.equal(new Set(sites.map(v=>v.x+','+v.y)).size,sites.length);
  api.populateWorksites();assert.equal(st.worksites,sites,'workshops must not re-roll on the same floor');
 }
});

test('18.04 workshop costs, independent mastery and material checks survive reload',()=>{
 const {api}=harness(()=>.5);api.fixture(4);
 const st=api.state(),site={x:9,y:8,kind:'craft'};
 st.worksiteFloor=4;st.worksites=[site];
 st.inventory=Object.entries({scrap:60,wire:40,fuel:30,rubber:20,food:15,tonic:10}).map(([id,qty])=>({id,name:id,qty}));
 const recipe=id=>api.craftRecipes.find(r=>r.id===id);
 const cost=(id)=>({...api.actualCraftCost(recipe(id))});
 const amounts=()=>Object.fromEntries(api.state().inventory.map(i=>[i.id,i.qty]));
 assert.deepEqual(cost('bike'),{scrap:5,rubber:3,wire:2,fuel:2});
 for(let i=0;i<5;i++)assert.equal(api.craftAt(site,'torch'),true);
 assert.equal(api.craftingLevel(st.craftingXP.Engineering),2);
 assert.equal(st.craftingXP.Alchemy,undefined);
 const before=amounts();assert.equal(api.craftAt(site,'rail-hammer-2'),true);
 assert.equal(api.tier('scrap'),before.scrap-7);assert.equal(st.craftingXP.Blacksmithing,5);
 assert.equal(api.craftAt(site,'tonic'),true);
 assert.equal(st.craftingXP.Alchemy,2);assert.equal(st.craftingXP.Engineering,10);
 st.craftingXP.Engineering=25;assert.deepEqual(cost('bike'),{scrap:4,rubber:3,wire:2,fuel:2});
 st.craftingXP.Engineering=90;assert.deepEqual(cost('bike'),{scrap:4,rubber:2,wire:2,fuel:2});
 api.writeCampaign();api.fixture(4);assert.equal(api.load(),true);
 const restoredSite=api.state().worksites[0];
 assert.deepEqual({...api.state().craftingXP},{Engineering:90,Blacksmithing:5,Alchemy:2});
 api.installParty({inRoom:true,isHost:false});const guestStock=amounts();
 assert.equal(api.craftAt(restoredSite,'bike'),false);assert.deepEqual(amounts(),guestStock);
 api.installParty({inRoom:true,isHost:true});
 assert.deepEqual(cost('bike'),{scrap:5,rubber:3,wire:2,fuel:2});
 api.installParty(null);
 api.state().inventory.find(i=>i.id==='fuel').qty=1;
 const shortStock=amounts();assert.equal(api.craftAt(restoredSite,'bike'),false);
 assert.deepEqual(amounts(),shortStock);assert.equal(api.state().bike,undefined);
});

test('06.13 fleeing strong enemies gives a movement window, respects walls and sanctuary protection, and pursuit expires',async()=>{
 const {api}=harness(()=>.5);api.fixture(2);
 const st=api.state();
 const make=(atk,boss=false)=>({x:9,y:8,hp:100,max:100,alive:true,atk,cool:1,boss,type:'enemy',name:'Sentry',sprite:'goblin'});
 const reengaged=[];api.setEncounterProbe(e=>reengaged.push(e));
 let foe=make(1);api.battle(foe);await api.animateTurn('retreat');
 assert.equal(api.encounter(),null);assert.equal(foe.pursuit,0);assert.equal(foe.avoid,8);
 api.enemyTick(.2);assert.equal(reengaged.length,0);
 api.fixture(2);const runner=api.state();
 foe=make(8);api.battle(foe);await api.animateTurn('retreat');
 assert.equal(api.encounter(),null);assert.equal(foe.pursuit,10);assert.equal(runner.retreatGrace,2);
 api.enemyTick(.2);assert.equal(reengaged.length,0);assert.equal(runner.hp,100);
 runner.x=6;runner.y=8;
 for(let i=0;i<8;i++)api.enemyTick(.2);
 assert.ok(foe.x<9,'a clear lane lets the strong enemy follow');
 const wallX=5;for(let y=0;y<17;y++)api.tiles()[y][wallX]=2;
 runner.x=3;runner.y=8;runner.sanctuaries=[{room:{x:2,y:7,w:3,h:3},door:{x:6,y:7}}];
 api.enemyTick(.2);assert.equal(runner.hp,100);assert.ok(foe.x>wallX);
 runner.sanctuaries=[];
 for(let i=0;i<80;i++)api.enemyTick(.2);
 assert.ok(foe.x>wallX);assert.ok(foe.pursuit<=0);assert.equal(foe.lastSeen,undefined);assert.equal(reengaged.length,0);
 api.fixture(2);foe=make(8,true);api.battle(foe);await api.animateTurn('retreat');
 assert.equal(api.encounter().e,foe);
});

test('18.02 all four grub communities grant distinct supplies and enforce one-time safe transactions',()=>{
 const {api}=harness(()=>.5);
 const names=new Set();
 for(let type=0;type<4;type++){
  api.fixture(2);const st=api.state(),site={x:9,y:8,kind:'grub',campType:type};
  st.worksites=[site];st.worksiteFloor=2;
  st.inventory=[{id:'food',name:'Trail ration',qty:10},{id:'tonic',name:'Health potion',qty:2}];
  const profile=api.grubCampProfile(site);names.add(profile.name);
  const danger={x:10,y:8,alive:true,type:'enemy',sprite:'goblin'};
  api.addEnemy(danger);assert.equal(api.grubCampAction(site,'claim'),false);
  danger.alive=false;
  assert.equal(api.grubCampAction(site,'claim'),true);
  for(const [id,n] of Object.entries(profile.reward))assert.equal(api.tier(id),({food:10,tonic:2}[id]??0)+n);
  assert.equal(api.grubCampAction(site,'claim'),false);
  const food=api.tier('food'), traded=api.tier(profile.trade);
  assert.equal(api.grubCampAction(site,'trade'),true);assert.equal(api.tier('food'),food-2);assert.equal(api.tier(profile.trade),traded+3);
  const tonic=api.tier('tonic');
  const resident={x:9,y:9,alive:true,type:'enemy',sprite:'flood-grub',passiveGrub:true,community:true,hp:4,max:10};
  api.addEnemy(resident);assert.equal(api.grubCampAction(site,'donate'),true);assert.equal(resident.hp,9);assert.equal(api.tier('tonic'),tonic-1);
  api.fixture(2);assert.equal(api.load(),true);
  const restored=api.state().worksites[0];
  for(const action of ['claim','trade','donate'])assert.equal(api.grubCampAction(restored,action),false);
  assert.equal(api.tier('food'),food-2);assert.equal(api.tier('tonic'),tonic-1);
 }
 assert.equal(names.size,4);
});

test('06.05 Floor 1 llama cargo goes from the corpse to a city sale, never duplicates',()=>{
 const {api,lists,node}=harness(()=>.8);api.fixture(1);
 const llama=api.floorEnemy(1,4,9,8);assert.equal(llama.sprite,'pack-llama');
 assert.equal(llama.contents.find(x=>x.id==='meth-cargo').qty,1);
 assert.notEqual(api.floorEnemy(2,4,9,8).sprite,'pack-llama');
 llama.alive=false;llama.hp=0;api.addEnemy(llama);
 api.consumeRealLoot(llama);assert.equal(api.tier('meth-cargo'),1);assert.equal(api.state().gold,5);
 assert.equal(llama.looted,true);assert.equal(llama.contents.length,0);
 api.consumeRealLoot(llama);assert.equal(api.tier('meth-cargo'),1);assert.equal(api.state().gold,5);
 const st=api.state();st.tradeInventory=[];assert.equal(api.moveStack(st.inventory,st.tradeInventory,st.inventory.find(i=>i.id==='meth-cargo'),1),true);
 st.floor=6;api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 const exchange=api.state(),cargo=exchange.tradeInventory[0];
 assert.deepEqual([6,12,18].map(f=>api.marketResale(cargo,f)),[30,60,90]);
 const sell=node('market sale');sell.dataset.sell='0';lists.set('[data-sell]',[sell]);
 let html='';api.setModal(v=>{html=v});api.cityMarket();assert.match(html,/Sealed meth cargo.*30 gold each/);
 sell.onclick();sell.onclick();assert.equal(exchange.gold,35);assert.equal(cargo.qty,0);
 assert.match(html,/Move items to For sale/);
});

test('06.07 leprechaun mist is telegraphed, blocked by guard, and curable after reload',()=>{
 const {api}=harness(()=>.8);
 for(const guard of [true,false]){
  api.fixture(2);
  const leprechaun=api.floorEnemy(2,1,9,8);assert.equal(leprechaun.sprite,'mire-leprechaun');
  const near=api.floorEnemy(2,0,10,8),far=api.floorEnemy(2,0,14,8);
  const nearHp=near.hp,farHp=far.hp;
  api.battle(leprechaun);api.addEnemy(near);api.addEnemy(far);
  api.encounter().turn=2;assert.equal(api.bossIntent(api.encounter()),'SICKENING MIST');
  api.bossTurn(guard?'guard':'attack',guard?0:1);
  assert.equal(!!api.state().wounds?.sick,!guard);
  assert.equal(near.budded,true);assert.equal(near.hp,nearHp-3);
  assert.equal(!!far.budded,false);assert.equal(far.hp,farHp);
  if(!guard){
   api.receiveLoot({tonic:1});api.writeCampaign();api.fixture(2);assert.equal(api.load(),true);
   assert.equal(api.state().wounds.sick,true);
   api.useItem('tonic',true);assert.equal(!!api.state().wounds.sick,false);assert.equal(api.tier('tonic'),0);
  }
 }
});

test('06.08 cage dingos appear in the Floor 3 roster and coordinate only with a living dingo',()=>{
 const {api}=harness(()=>.8);api.fixture(3);
 const roster=f=>Array.from({length:14},(_,i)=>api.floorEnemy(f,i,9,8));
 const alpha=roster(3).find(e=>e.sprite==='dingo'),partner=api.floorEnemy(3,2,10,8);
 assert.ok(alpha);assert.equal(partner.sprite,'dingo');
 for(const f of [1,2,4])assert.equal(roster(f).some(e=>e.sprite==='dingo'),false);
 api.battle(alpha);api.addEnemy(partner);
 api.encounter().turn=3;api.encounter().group=[1];
 assert.equal(api.bossIntent(api.encounter()),'PACK STRIKE');
 partner.alive=false;assert.notEqual(api.bossIntent(api.encounter()),'PACK STRIKE');
});

test('18.03 actual scenery salvage feeds recipes and dismantling protects the last equipped copy',()=>{
 const {api}=harness(()=>.8);api.fixture(6);
 const st=api.state(),ore={x:9,y:8,kind:'ore deposit',hp:2},cabinet={x:8,y:9,kind:'rusted cabinet',hp:1};
 st.breakables=[ore,cabinet];
 assert.equal(api.strikeBreakable(),true);assert.equal(api.entities().length,0);
 assert.equal(api.strikeBreakable(),true);assert.equal(ore.broken,true);
 api.consumeRealLoot(api.entities()[0]);assert.equal(api.tier('scrap'),3);assert.equal(api.tier('tempered-alloy'),1);
 assert.equal(api.strikeBreakable(),true);api.consumeRealLoot(api.entities()[1]);assert.equal(api.tier('wire'),2);assert.equal(api.tier('rubber'),1);
 assert.equal(api.strikeBreakable(),false);
 const workshop={x:9,y:8,kind:'craft'},forge={x:8,y:9,id:'forge'};
 st.worksites=[workshop];st.cityServices=[forge];
 assert.equal(api.craftAt(workshop,'tonic'),true);assert.equal(api.tier('tonic'),1);assert.equal(api.tier('scrap'),2);assert.equal(api.tier('wire'),1);
 api.receiveLoot({'rail-hammer-2':2});
 const hammer=st.inventory.find(i=>i.id==='rail-hammer-2');assert.ok(hammer);
 st.equipment={weapon:hammer.id};
 assert.equal(api.dismantleGear(forge,hammer),true);assert.equal(hammer.qty,1);assert.equal(api.tier('scrap'),4);assert.equal(api.tier('wire'),2);
 assert.equal(api.dismantleGear(forge,hammer),false);assert.equal(hammer.qty,1);
});

test('17.05 loot credits gold and stacks supplies; only usable supplies are consumed',()=>{
 const {api}=harness(()=>.8);api.fixture(2);const st=api.state();
 const cache={x:8,y:9,type:'loot',name:'Supplies',alive:true,contents:[{id:'gold',qty:17},{id:'tonic',qty:2},{id:'torch',qty:1},{id:'food',qty:2},{id:'wire',qty:3}]};
 api.addEnemy(cache);api.consumeRealLoot(cache);
 assert.equal(st.gold,17);assert.equal(cache.alive,false);assert.equal(api.tier('wire'),3);
 api.useItem('tonic',true);assert.equal(api.tier('tonic'),2);
 st.hp=40;api.useItem('food',true);assert.equal(api.tier('food'),1);assert.equal(st.hp,55);
 api.useItem('tonic',true);assert.equal(api.tier('tonic'),1);assert.ok(st.hp>55);
 api.useItem('torch',true);assert.equal(api.tier('torch'),0);assert.equal(st.torchTurns,40);
 api.writeCampaign();api.fixture(2);assert.equal(api.load(),true);assert.equal(api.state().gold,17);assert.equal(api.tier('wire'),3);assert.equal(api.tier('tonic'),1);
});

test('14.06 Rowan remains Ratfolk and his old Floor 13 story resumes after reload',()=>{
 const {api}=harness();api.fixture(1);
 const messages=[];api.setDialogueProbe((speaker,line,profile,choices)=>messages.push({speaker,line,profile,choices}));
 api.guildMaster();assert.equal(messages.length,0);
 api.state().hall={index:0,x:6,y:6};
 api.guildMaster();const first=messages.at(-1);
 assert.equal(first.speaker,'Guild Master Rowan');assert.equal(first.profile.ratMaster,true);assert.equal(first.profile.race,'Ratfolk');
 assert.match(first.line,/different dungeon.*cannot tell you/);
 first.choices[0].run();assert.equal(api.state().rowanIntroPage,1);
 api.fixture(1);assert.equal(api.load(),true);api.guildMaster();
 const second=messages.at(-1);assert.match(second.line,/floor thirteen.*never made it past/);
 second.choices[0].run();messages.at(-1).choices[0].run();
 assert.equal(api.state().rowanIntroduced,true);assert.equal(api.state().rowanIntroPage,undefined);
 assert.ok(messages.at(-1).choices.some(x=>x.label==='Guild services'));
});

test('20.01 companion recruitment requires trust and room, and actual menu controls assign roles and equipment',()=>{
 const {api,node}=harness();api.fixture(3);
 const make=(id,temper='friendly',trust=2)=>({id,trust,profile:{name:id,level:2,temper,gear:{}}});
 const alice=make('Alice'),bob=make('Bob');
 assert.equal(api.recruitRival(make('Wary','wary')),false);
 assert.equal(api.recruitRival(make('New', 'friendly',1)),false);
 api.installParty({inRoom:true,isHost:false});assert.equal(api.recruitRival(alice),false);api.installParty(null);
 assert.equal(api.recruitRival(alice),true);assert.equal(api.recruitRival(alice),false);
 assert.equal(api.recruitRival(bob),true);assert.equal(api.recruitRival(make('Third')),false);
 api.receiveLoot({'rail-hammer-2':1});
 api.companionMenu();const body=node('#companionBody'),area=body.children.at(-1);
 assert.match(area.innerHTML,/Recruited crawlers · 2\/2/);
 const card=area.children[0];const role=card.querySelector('select');role.value='Guardian';role.onchange();
 const equip=card.children.find(b=>b.textContent?.startsWith('Equip '));assert.ok(equip);equip.onclick();
 assert.equal(api.tier('rail-hammer-2'),0);
 api.fixture(3);assert.equal(api.load(),true);
 assert.equal(api.recruitedCrawlers()[0].role,'Guardian');
 assert.equal(api.recruitedCrawlers()[0].gear.weapon.id,'rail-hammer-2');
 api.companionMenu();const restoredCard=body.children.at(-1).children[0];
 restoredCard.children.find(b=>b.textContent?.startsWith('Return ')).onclick();
 assert.equal(api.tier('rail-hammer-2'),1);assert.equal(api.recruitedCrawlers()[0].gear.weapon,undefined);
});

test('20.02 personalities respond differently to retreat and challenges; loyalty and mediation persist',()=>{
 const {api}=harness();api.fixture(4);
 for(const id of ['I','M'])assert.equal(api.recruitRival({id,trust:2,profile:{name:id,temper:'friendly',level:2,gear:{}}}),true);
 let [ideal,merc]=api.recruitedCrawlers();ideal.personality='Idealist';merc.personality='Mercenary';
 api.allyReaction('challenge');
 assert.deepEqual([ideal.loyalty,merc.loyalty],[53,67]);assert.ok(api.partyBond().score<0);
 ideal.personality='Survivor';api.allyReaction('retreat');assert.deepEqual([ideal.loyalty,merc.loyalty],[56,63]);
 assert.equal(api.mediateParty(),true);assert.equal(api.mediateParty(),false);
 api.changeAllyLoyalty(ideal,-999,'Test lower bound');assert.equal(ideal.loyalty,0);assert.equal(api.allyMood(ideal),'Ready to leave');
 api.changeAllyLoyalty(merc,999,'Test upper bound');assert.equal(merc.loyalty,100);assert.equal(api.allyMood(merc),'Devoted');
 api.writeCampaign();api.fixture(4);assert.equal(api.load(),true);
 [ideal,merc]=api.recruitedCrawlers();assert.deepEqual([ideal.personality,merc.personality,ideal.loyalty,merc.loyalty],['Survivor','Mercenary',0,100]);
 assert.equal(api.mediateParty(),false);
});

test('20.04 pet gear can be given, equipped, and returned without duplicating it, with benefits from the real stats',()=>{
 const {api,node}=harness();api.fixture(1);
 api.state().pet={species:'dog',crawler:true,level:1,wins:0};
 api.receiveLoot({'rail-hammer-2':1});
 api.companionMenu();const body=node('#companionBody');
 const button=(prefix)=>body.children[0].children.find(x=>x.textContent?.startsWith(prefix));
 const before=api.petStats().power;
 button('Give ').onclick();assert.equal(api.tier('rail-hammer-2'),0);assert.equal(api.state().pet.pack.length,1);
 button('Equip ').onclick();assert.equal(api.state().pet.pack.length,0);assert.equal(api.petStats().power,before+6);
 api.fixture(1);assert.equal(api.load(),true);assert.equal(api.petStats().power,before+6);
 api.companionMenu();button('Unequip ').onclick();button('Return ').onclick();
 assert.equal(api.petStats().power,before);assert.equal(api.tier('rail-hammer-2'),1);assert.equal(api.state().pet.pack.length,0);
});

test('20.07 strays join once, rare Pet boxes transform them, and the menu tracks the real five-win progression',()=>{
 let random=.2;const {api,node}=harness(()=>random);api.fixture(1);
 api.placeAnimal();const animal=api.state().wildAnimal;assert.ok(animal);assert.ok(['cat','dog','rabbit'].includes(animal.species));
 api.meetAnimal();const befriend=node('#befriend').onclick;befriend();befriend();
 assert.equal(api.state().pet.species,animal.species);assert.equal(api.state().pet.crawler,false);assert.equal(api.tier('box-Pet'),1);
 random=.08;api.useItem('box-Pet',true);assert.equal(api.tier('biscuit'),0);assert.equal(api.tier('food'),1);
 random=.079;api.receiveLoot({'box-Pet':1});api.useItem('box-Pet',true);assert.equal(api.tier('biscuit'),1);
 api.companionMenu();node('#feedCompanion').onclick();assert.equal(api.tier('biscuit'),0);assert.equal(api.state().pet.crawler,true);
 const body=node('#companionBody');
 assert.match(body.innerHTML,/Level 1.*5 victories to next level/);
 for(let i=0;i<4;i++)api.petVictory();
 api.companionMenu();assert.match(body.innerHTML,/1 victory to next level/);assert.match(body.innerHTML,/value="4" max="5"/);
 api.petVictory();api.writeCampaign();api.fixture(1);assert.equal(api.load(),true);api.companionMenu();
 assert.equal(api.state().pet.level,2);assert.equal(api.state().pet.species,animal.species);
 assert.match(body.innerHTML,/Level 2.*5 victories to next level/);
 api.state().pet.level=30;api.state().pet.wins=145;api.petVictory();api.companionMenu();
 assert.equal(api.state().pet.level,30);assert.match(body.innerHTML,/Max level/);assert.doesNotMatch(body.innerHTML,/Progress to next level/);
});

test('15.03 the class and racial skill tree gates ranks, shows learned levels, and survives reload',()=>{
 const {api}=harness();api.fixture(4);const st=api.state();st.identityLocked=false;st.skillPoints=10;
 api.chooseClass('Vanguard');st.identityLocked=true;
 let html=api.skillsPanel();assert.match(html,/data-path="Foundations" open/);assert.match(html,/data-path="Vanguard"/);assert.match(html,/Requires Fortitude 2\/3/);
 api.trainBranch('Bulwark');api.trainBranch('Reservoir');api.trainRace(1);assert.equal(st.skillPoints,10);
 api.trainBranch('Fortitude');api.trainBranch('Fortitude');api.trainBranch('Bulwark');
 api.trainRace(0);api.trainRace(0);api.trainRace(1);
 assert.deepEqual({...st.branches},{Fortitude:2,Bulwark:1});assert.deepEqual(Array.from(st.racialRanks),[2,1]);assert.equal(st.skillPoints,4);
 html=api.skillsPanel();for(const label of ['Fortitude · 2/3','Bulwark · 1/3','Racial abilities','4 SP available'])assert.ok(html.includes(label));
 api.trainBranch('Fortitude');api.trainBranch('Fortitude');assert.equal(st.branches.Fortitude,3);assert.equal(st.skillPoints,3);
 api.writeCampaign();api.fixture(4);assert.equal(api.load(),true);assert.match(api.skillsPanel(),/Fortitude · 3\/3/);
});

test('15.04 the real prep controls cap spell slots, save changes and build the combat menu from learned spells',()=>{
 const {api,node,lists}=harness();api.fixture(12);
 const st=api.state();st.identityLocked=false;api.chooseClass('Arcanist');st.identityLocked=true;
 const spells=['mend','bell','lunge','tide','brace'];
 const controls=Object.fromEntries(spells.map(id=>{const n=node('spell-'+id);n.dataset.prepare=id;return [id,n]}));
 lists.set('[data-prepare]',Object.values(controls));
 let html='';api.setModal(v=>{html=v});api.openActualSkillBag();
 for(const id of ['mend','bell','lunge'])controls[id].onclick();
 assert.deepEqual(Array.from(api.prepared()),['mend','bell','lunge']);assert.match(html,/3\/3 prepared/);
 assert.match(html,/data-prepare="tide" aria-pressed="false" disabled/);
 controls.tide.onclick();controls.brace.onclick();assert.deepEqual(Array.from(api.prepared()),['mend','bell','lunge']);
 controls.bell.onclick();controls.tide.onclick();assert.deepEqual(Array.from(api.prepared()),['mend','lunge','tide']);
 api.fixture(12);assert.equal(api.load(),true);assert.deepEqual(Array.from(api.prepared()),['mend','lunge','tide']);
 const enemy=api.floorEnemy(12,0,9,8);api.battle(enemy);
 const commands=api.captureModal(api.renderSpellCommands);
 for(const id of ['mend','lunge','tide','back'])assert.ok(commands.includes('data-boss="'+id+'"'));
 assert.doesNotMatch(commands,/data-boss="(?:bell|brace)"/);
});

test('15.05 changing class before registration refunds ranks without healing, but confirmed identity is permanent',()=>{
 const {api,node}=harness();api.fixture(4);
 const st=api.state();st.identityLocked=false;st.skillPoints=5;
 api.chooseClass('Vanguard');st.hp-=19;
 api.trainBranch('Fortitude');api.trainBranch('Fortitude');api.trainBranch('Bulwark');
 assert.equal(st.skillPoints,2);assert.equal(st.maxHp-st.hp,19);
 api.chooseClass('Arcanist');assert.equal(st.skillPoints,5);assert.equal(st.maxHp-st.hp,19);
 assert.equal(st.armor,0);assert.equal(st.maxMp,20);assert.deepEqual({...st.branches},{});
 api.guildIdentity();node('#ascRace').value='Elf';node('#ascClass').value='Arcanist';node('#ascConfirm').onclick();
 const lock=node('#ascLock').onclick;lock();
 const snapshot=JSON.stringify(st);lock();api.chooseClass('Reaver');api.guildIdentity();
 assert.equal(JSON.stringify(st),snapshot);assert.equal(st.specialization,'Arcanist');assert.equal(st.character.race,'Elf');
 api.fixture(4);assert.equal(api.load(),true);api.chooseClass('Sentinel');
 assert.equal(api.state().specialization,'Arcanist');assert.equal(api.state().character.race,'Elf');
});

test('16.01 only equipped gear affects field appearance and stats; slots swap and persist independently',()=>{
 const {api}=harness();api.fixture(6);const st=api.state();
 api.receiveLoot({'dock-knife-1':1,'rail-hammer-2':1,'raincoat-2':1,'storm-glass-2':1});
 assert.deepEqual({...api.gearLook()},{});
 api.useItem('dock-knife-1',true);api.useItem('raincoat-2',true);api.useItem('storm-glass-2',true);
 assert.deepEqual({...api.gearLook()},{weapon:'knife',armor:'coat',charm:'glass'});
 assert.deepEqual([st.power,st.armor,st.spellBonus],[9,5,7]);
 api.useItem('rail-hammer-2',true);
 assert.deepEqual({...api.gearLook()},{weapon:'hammer',armor:'coat',charm:'glass'});
 assert.deepEqual([st.power,st.armor,st.spellBonus],[14,3,7]);assert.equal(api.tier('dock-knife-1'),1);
 st.chapter='surface';assert.deepEqual({...api.gearLook()},{});st.chapter='mine';
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 api.useItem('rail-hammer-2',true);assert.deepEqual({...api.gearLook()},{armor:'coat',charm:'glass'});
 assert.deepEqual([api.state().power,api.state().armor,api.state().spellBonus],[6,5,7]);
});

test('16.02 loot ranks scale positive modifiers; durability and special relic effects follow equipped gear',()=>{
 const {api}=harness(()=>.14);
 for(const [floor,expected] of [[1,1],[4,2],[7,3],[10,4],[13,5],[18,5]]){
  api.fixture(floor);assert.equal(api.rollReward('Celestial').rank,expected);
 }
 api.fixture(9);const st=api.state();
 api.receiveLoot({'rail-hammer-3':1,'raincoat-3':1,'last-light-blade-3':1,'bastion-of-echoes-3':1,scrap:4});
 const hammer=st.inventory.find(i=>i.id==='rail-hammer-3');
 assert.deepEqual({...hammer.mods},{power:10,armor:-2});
 api.useItem(hammer.id,true);api.wearEquipped('weapon',110);
 assert.equal(api.equippedCondition('weapon'),0);assert.equal(api.wornPenalty('weapon'),5);
 api.useItem('last-light-blade-3',true);
 const foe={hp:31,max:100};
 assert.equal(api.relicOffense(foe,'attack',20,false).bonus,0);
 foe.hp=30;assert.equal(api.relicOffense(foe,'attack',20,false).bonus,5);
 api.useItem('bastion-of-echoes-3',true);const battle={};st.hp=11;
 assert.equal(api.relicDefense(battle,13).hit,10);assert.equal(api.relicDefense(battle,13).hit,13);
 api.useItem(hammer.id,true);assert.equal(api.equippedCondition('weapon'),0);
 const forge={id:'forge',x:9,y:8};st.cityServices=[forge];st.gold=40;
 api.writeCampaign();api.fixture(9);assert.equal(api.load(),true);
 assert.equal(api.equippedCondition('weapon'),0);
 assert.equal(api.forgeRepair(api.state().cityServices[0],'weapon'),true);
 assert.equal(api.equippedCondition('weapon'),100);assert.equal(api.wornPenalty('weapon'),0);
 assert.equal(api.state().gold,0);assert.equal(api.tier('scrap'),0);
});

test('16.04 seeded loot draws keep starting gear scarce and premium boxes more likely to award equipment',()=>{
 let seed=0x34ad2f6;
 const {api}=harness(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32});
 const counts={};
 for(const [floor,tier] of [[1,'Bronze'],[4,'Silver'],[7,'Gold'],[13,'Celestial']]){
  api.fixture(floor);
  const out=counts[tier]={gear:0,limitedSupply:0};
  for(let i=0;i<1000;i++){
   api.state().inventory=[];
   const r=api.rollReward(tier);
   if(['weapon','armor','charm'].includes(r.slot)&&Number.isInteger(r.rank)){out.gear++;assert.ok(r.rank<=Math.min(1+Math.floor((floor-1)/3),5));assert.equal(!!r.factionExclusive,false);}
   if(['food','torch','scrap','wire','tonic'].includes(r.id)){out.limitedSupply++;assert.equal(r.qty,tier==='Gold'?3:2);}
  }
 }
 assert.ok(counts.Bronze.gear<60&&counts.Bronze.limitedSupply>450);
 assert.ok(counts.Bronze.gear<counts.Silver.gear&&counts.Silver.gear<counts.Gold.gear&&counts.Gold.gear<counts.Celestial.gear);
 assert.equal(counts.Celestial.limitedSupply,0);
});

test('21.01 walking randomly selects original ambient Underfloor lines without making every step speak',()=>{
 let rolls=[];const {api,node}=harness(()=>rolls.shift()??.9);api.fixture(2);
 const captions=[];const quips=api.probeQuips((speaker,line,persist,kind)=>captions.push({speaker,line,persist,kind}));
 assert.equal(new Set(quips).size,quips.length);assert.ok(quips.length>=8);
 rolls=[.9,.8];api.finishStep(9,8);assert.equal(captions.length,0);
 rolls=[.9,.04,0];api.finishStep(10,8);
 rolls=[.9,.04,.999];api.finishStep(11,8);
 assert.deepEqual(captions.map(m=>m.line),[quips[0],quips.at(-1)]);
 assert.ok(captions.every(m=>m.speaker==='Underfloor'&&m.kind==='ambient'&&m.persist===false));
 assert.ok(node('#aiLine').textContent.includes(quips.at(-1)));
});

test('22.02 city merchants honor reputation, charge once and preserve stock and sale inventory on reload',()=>{
 const {api,node,lists}=harness(()=>.25);api.fixture(6);
 const st=api.state(),supplies={id:'supplies',x:9,y:8},forge={id:'forge',x:8,y:9},exchange={id:'market',x:7,y:8};
 st.cityServices=[supplies,forge,exchange];st.cityServiceFloor=6;st.cityServiceVersion=3;st.gold=300;
 api.recordReputation('help',8,'Trusted in town');
 const tonic=node('test-buy-tonic');tonic.dataset.cityBuy='tonic';lists.set('[data-city-buy]',[tonic]);
 let html='';api.setModal(v=>{html=v});api.citySupplyMenu(supplies);
 assert.match(html,/Health tonic · 17 gold · 5 left/);
 api.installParty({inRoom:true,isHost:false});tonic.onclick();assert.equal(api.tier('tonic'),0);
 api.installParty(null);
 for(let i=0;i<6;i++)tonic.onclick();
 assert.equal(api.tier('tonic'),5);assert.equal(supplies.stock.tonic,0);assert.equal(st.gold,215);
 const item=api.cityGearStock(forge)[0];assert.equal(item.id,'rail-hammer-2');
 assert.equal(api.cityGearBuy(forge,item.id),true);assert.equal(api.cityGearBuy(forge,item.id),false);assert.equal(st.gold,135);
 st.tradeInventory=[];assert.equal(api.moveStack(st.inventory,st.tradeInventory,st.inventory.find(i=>i.id===item.id),1),true);
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 const saved=api.state(),restoredForge=saved.cityServices.find(s=>s.id==='forge');
 assert.equal(saved.cityServices.find(s=>s.id==='supplies').stock.tonic,0);
 assert.equal(api.cityGearBuy(restoredForge,item.id),false);
 const sell=node('test-sell-hammer');sell.dataset.sell='0';lists.set('[data-sell]',[sell]);
 api.cityMarket();assert.match(html,/17 gold each/);
 sell.onclick();sell.onclick();assert.equal(saved.gold,152);assert.equal(saved.tradeInventory[0].qty,0);
});

test('22.03 all faction contracts gate eligibility and pay once; rival standing, gear and loyalty rewards persist',()=>{
 const {api,node,lists}=harness();api.fixture(6);const st=api.state();st.gold=200;
 const nodes=['rescue','station','survey'].map(id=>{const e=node('contract-'+id);e.dataset.factionContract=id;return e});
 lists.set('[data-faction-contract]',nodes);api.factionBoard();
 for(const n of nodes)n.onclick();
 assert.deepEqual({...st.factionContracts},{'6-station':'accepted'});
 api.recordReputation('known-helper',8,'Helped three crews');
 nodes[0].onclick();nodes[2].onclick();
 for(const n of nodes)n.onclick();
 assert.equal(st.gold,200);
 Object.assign(api.campaignRecord(),{kills:3,finds:2});st.relay={used:true};
 for(const n of nodes){n.onclick();n.onclick()}
 assert.equal(st.gold,275);
 assert.deepEqual(['salvage','night','lantern'].map(id=>api.factionRecord(id).standing),[1,1,2]);
 api.changeFaction('salvage','ally',5);
 const buy=node('faction-gear');buy.dataset.factionGear='salvage-bulwark';lists.set('[data-faction-gear]',[buy]);
 api.factionShop();buy.onclick();buy.onclick();
 assert.equal(api.tier('salvage-bulwark-2'),1);assert.equal(st.gold,190);
 api.changeFaction('salvage','loyal',4);
 const loyalty=node('faction-loyalty');loyalty.dataset.loyalty='salvage';lists.set('[data-loyalty]',[loyalty]);
 api.factionBoard();loyalty.onclick();
 assert.equal(api.tier('box-Silver'),1);assert.equal(st.gold,220);
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 api.factionBoard();for(const n of nodes)n.onclick();loyalty.onclick();api.factionShop();buy.onclick();
 assert.equal(api.state().gold,220);assert.equal(api.tier('box-Silver'),1);assert.equal(api.tier('salvage-bulwark-2'),1);
});

test('13.02 the contested-cache story offers three irreversible branches with distinct lasting outcomes',()=>{
 const expected={salvage:[35,4,-3,0],night:[80,-3,4,0],lantern:[45,1,1,4]};
 const {api,node,lists}=harness();
 for(const [choice,values] of Object.entries(expected)){
  api.fixture(6);const st=api.state();assert.equal(api.factionStoryResolve(choice),false);
  const b=node('cache-'+choice);b.dataset.cacheChoice=choice;lists.set('[data-cache-choice]',[b]);
  let html='';api.setModal(v=>{html=v});api.factionStoryMenu();
  node('#acceptCache').onclick();
  b.onclick();assert.equal(st.factionStory.choice,undefined);
  st.relay={used:true};api.factionStoryMenu();
  for(const label of ['rescue crews','Night Shift','Lantern Pact'])assert.ok(html.includes(label));
  b.onclick();
  assert.deepEqual([st.gold,...['salvage','night','lantern'].map(id=>api.factionRecord(id).standing)],values);
  assert.equal(st.factionStory.choice,choice);assert.equal(st.factionStory.completedFloor,6);assert.equal(st.xp,35);
  api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
  assert.equal(api.factionStoryResolve(choice),false);assert.equal(api.state().gold,values[0]);
 }
 api.fixture(6);const expired=api.state();
 expired.factionStory={accepted:true,floor:5};expired.relay={used:true};
 assert.equal(api.factionStoryResolve('lantern'),false);
});

test('22.04 territory slice: patrol defeat contests a camp, and the defense mission can reclaim it only once',()=>{
 const {api,node}=harness(()=>.9);api.fixture(6);const st=api.state();
 const camp={id:'salvage',x:9,y:8},rival={id:'night',x:10,y:8};
 st.campFloor=6;st.factionCamps=[camp,rival];
 const [a,b]=api.factionPatrols();a.hp=1;
 api.tickFactionPatrols(.1);assert.equal(a.hp,0);assert.ok(b.hp>0);assert.equal(camp.owner,'night');assert.equal(camp.contested,true);
 api.changeFaction('salvage','allied',3);api.campDefenseMenu(camp);node('#campDefenseAction').onclick();
 assert.equal(camp.defenseAccepted,true);
 st.relay={used:true};api.campaignRecord().kills=2;node('#campDefenseAction').onclick();assert.equal(camp.owner,'night');
 api.campaignRecord().kills=3;node('#campDefenseAction').onclick();node('#campDefenseAction').onclick();
 assert.equal(camp.owner,'salvage');assert.equal(camp.contested,false);assert.equal(st.gold,41);assert.equal(a.hp,a.max);
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 assert.equal(api.state().factionCamps[0].owner,'salvage');assert.equal(api.state().factionCamps[0].defenseClaimed,true);
});

test('22.04 rival crew confrontation happens once per floor and restitution changes standing once',()=>{
 const {api}=harness(()=>.8);api.fixture(6);const st=api.state();
 st.gold=50;st.collapseLeft=600;const scenes=[];
 api.setDialogueProbe((speaker,line,profile,choices,title)=>scenes.push({speaker,line,profile,choices,title}));
 api.changeFaction('night','rival-route',-4);assert.equal(api.tickFactionAmbush(),false);
 api.changeFaction('night','lost-cache',-1);assert.equal(api.tickFactionAmbush(),true);
 assert.match(scenes[0].speaker,/Night Shift enforcer/);
 const pay=scenes[0].choices.find(c=>c.label.startsWith('Pay restitution'));
 assert.ok(pay);pay.run();pay.run();
 assert.equal(st.gold,25);assert.equal(api.factionRecord('night').standing,-3);
 assert.equal(st.factionAmbushes[6].result,'paid');
 api.writeCampaign();api.fixture(6);assert.equal(api.load(),true);
 api.changeFaction('night','another-rival-choice',-3);
 assert.equal(api.tickFactionAmbush(),false);assert.equal(api.state().gold,25);
});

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
  assert.equal(api.state().discoveries[0].used,true);
 }
});

test('17.04/17.09/17.13 gear inspection and reward reveal reuse paired art and compare only the equipped slot',()=>{
 const {api,node}=harness();api.fixture(4);
 const worn={id:'rail-hammer-1',name:'Rail hammer',qty:1,rank:1,slot:'weapon',mods:{power:6,spellBonus:-2}};
 const found={id:'dock-knife-2',name:'Dock knife',qty:1,rank:2,slot:'weapon',mods:{power:5},ability:'Slice'};
 const other={id:'echo-mail-1',name:'Echo mail',qty:1,rank:1,slot:'armor',mods:{armor:20}};
 const st=api.state();st.inventory=[worn,found,other];st.equipment={weapon:worn.id,armor:other.id};
 function check(html){
  assert.match(html,/CURRENTLY EQUIPPED/);
  assert.match(html,/item-art\.svg#rail-hammer/);assert.match(html,/item-art\.svg#dock-knife/);
  assert.match(html,/Rail hammer · Rank 1/);assert.match(html,/Dock knife · Rank 2/);
  assert.match(html,/Power<\/th><td>6<\/td><td>5<\/td><td class="loss">-1/);
  assert.match(html,/Spell bonus<\/th><td>-2<\/td><td>0<\/td><td class="gain">\+2/);
  assert.match(html,/Ability<\/th><td>—<\/td><td>Slice/);
  assert.doesNotMatch(html,/<select|Echo mail/);
 }
 api.inspectItem(found,'Equip',()=>{});const compare=node('#itemCompare');
 check(compare.innerHTML);assert.match(compare.innerHTML,/SELECTED ITEM/);node('#inspectBack').onclick();
 let collected=0;
 api.inspectItem(found,'Add to bag ×1',()=>collected++,{loot:true,allowLeave:true});
 check(compare.innerHTML);assert.match(compare.innerHTML,/FOUND GEAR/);
 assert.equal(collected,0);node('#inspectBack').onclick();
 api.inspectItem(found,'Add to bag ×1',()=>collected++,{loot:true,allowLeave:true});
 node('#inspectAction').onclick();node('#inspectAction').onclick();assert.equal(collected,1);
 const reveal=api.captureModal(()=>api.revealBoxReward('Gold',found,1));
 check(reveal);assert.match(reveal,/Add to bag/);assert.match(reveal,/Equip now/);assert.match(reveal,/Leave your shit in the dungeon/);
 delete st.equipment.weapon;api.inspectItem(found,'Equip',()=>{});
 assert.match(compare.innerHTML,/Unarmed/);assert.doesNotMatch(compare.innerHTML,/rail-hammer|Echo mail/);
});

test('17.09 actual corpse and chest controls leave items untouched or claim them once across reload',()=>{
 const {api,node,lists}=harness(()=>.3);api.fixture(4);const st=api.state();
 st.inventory=[{id:'rail-hammer-1',name:'Rail hammer',qty:1,rank:1,slot:'weapon',mods:{power:6,spellBonus:-2}}];
 st.equipment={weapon:'rail-hammer-1'};
 const corpse={type:'enemy',x:9,y:8,name:'Fallen goblin',alive:false,looted:false,rareMaterialRolled:true,specimenRolled:true,wholeCreatureRolled:true,contents:[{id:'dock-knife-2',qty:1}]};
 const chest={type:'loot',x:10,y:8,name:'Supply chest',alive:true,looted:false,rareMaterialRolled:true,specimenRolled:true,wholeCreatureRolled:true,contents:[{id:'cage-cleaver-2',qty:1}]};
 api.addEnemy(corpse);api.addEnemy(chest);
 st.achievements.push('Scavenger');
 const rows=[{dataset:{take:'0'}},{dataset:{take:'1'}}];lists.set('[data-take]',rows);
 let modal='';api.setModal(html=>{modal=html});
 api.loot();assert.match(modal,/Fallen goblin/);assert.match(modal,/Supply chest/);
 rows[0].onclick();assert.match(node('#itemCompare').innerHTML,/Rail hammer.+Dock knife/s);
 const action=node('#inspectAction'),leave=action.afterNode;
 assert.equal(leave.textContent,'Leave your shit in the dungeon');leave.onclick();
 assert.equal(corpse.contents.length,1);assert.equal(api.tier('dock-knife-2'),0);
 rows[0].onclick();action.onclick();action.onclick();
 assert.equal(api.tier('dock-knife-2'),1);assert.equal(corpse.looted,true);
 assert.equal(chest.contents.length,1);assert.equal(chest.alive,true);
 rows[1].onclick();assert.match(node('#itemCompare').innerHTML,/Rail hammer.+Cage cleaver/s);
 action.onclick();
 assert.equal(api.tier('cage-cleaver-2'),1);assert.equal(chest.alive,false);assert.equal(chest.looted,true);
 assert.equal(st.equipment.weapon,'rail-hammer-1');
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.tier('dock-knife-2'),1);assert.equal(api.tier('cage-cleaver-2'),1);
 assert.equal(api.state().equipment.weapon,'rail-hammer-1');
 assert.equal(api.entities().filter(e=>e.name==='Fallen goblin'||e.name==='Supply chest').filter(e=>e.looted).length,2);
});

test('17.11 inspected Hot List assignment rolls back on a failed save and retains stock',()=>{
 const {api,node,storage,setSaveFailure}=harness();api.fixture(4);
 const torch={id:'torch',name:'Torch',qty:2},shard={id:'shard',name:'Mana shard',qty:2};
 const box={id:'box-Gold',name:'Gold loot box',qty:1},gear={id:'dock-knife-1',name:'Dock knife',qty:1,slot:'weapon'};
 const scrap={id:'scrap',name:'Metal scrap',qty:1};
 const st=api.state();st.inventory=[torch,shard,box,gear,scrap];st.hotItem='torch';api.writeCampaign();
 const saved=()=>JSON.parse(storage.get(api.saveKey)).state;
 const controls=()=>node('#inspectAction').afterNode.children;
 const assign=()=>controls().find(el=>el.textContent==='Assign to Hot List (X)');
 for(const item of [box,gear,scrap]){
  api.inspectOwned(item);assert.equal(assign(),undefined);node('#inspectBack').onclick();
 }
 api.inspectOwned(torch);assert.ok(controls().some(el=>el.textContent==='Assigned to Hot List (X)'));node('#inspectBack').onclick();
 api.inspectOwned(shard);assert.ok(assign());setSaveFailure(true);assign().onclick();setSaveFailure(false);
 assert.equal(st.hotItem,'torch');assert.equal(saved().hotItem,'torch');assert.equal(api.tier('shard'),2);
 api.inspectOwned(shard);assign().onclick();
 assert.equal(st.hotItem,'shard');assert.equal(saved().hotItem,'shard');
 assert.deepEqual(saved().inventory.map(i=>i.qty),[2,2,1,1,1]);
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.state().hotItem,'shard');assert.equal(api.tier('shard'),2);
});

test('17.11 running out opens the real chooser; stale entries cannot replace the assignment',()=>{
 const {api,lists}=harness();api.fixture(4);
 const st=api.state();st.hp=50;st.hotItem='food';
 const ration={id:'food',name:'Trail ration',qty:1},torch={id:'torch',name:'Torch',qty:2},tonic={id:'tonic',name:'Health tonic',qty:2};
 st.inventory=[ration,torch,tonic,{id:'ore',name:'Ore',qty:1},{id:'box-Bronze',name:'Bronze loot box',qty:1}];
 api.hotUse();assert.equal(ration.qty,0);assert.equal(st.hp,65);
 const options=[{dataset:{hot:'0'}},{dataset:{hot:'1'}}];lists.set('[data-hot]',options);
 let markup='';api.setModal(html=>{markup=html});api.hotUse();
 assert.match(markup,/Hot list/);assert.match(markup,/Torch/);assert.match(markup,/Health tonic/);
 assert.doesNotMatch(markup,/Trail ration|Ore|Bronze loot box/);
 torch.qty=0;options[0].onclick();assert.equal(st.hotItem,'food');
 options[1].onclick();assert.equal(st.hotItem,'tonic');assert.equal(tonic.qty,2);
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.state().hotItem,'tonic');
 assert.equal(api.tier('food'),0);assert.equal(api.tier('tonic'),2);
});

test('20.05 pet and striker assist, go down, survive reload, and regain combat assistance after treatment',async()=>{
 const {api,node}=harness(()=>.9);api.fixture(4);
 const st=api.state();st.hp=st.maxHp=100;st.kills=2;
 st.pet={name:'Scout',species:'dog',crawler:true,hp:2,level:1,wins:1};
 st.inventory=[{id:'food',name:'Trail ration',qty:2}];
 assert.equal(api.recruitRival({id:'rook',trust:2,profile:{name:'Rook',level:3,temper:'friendly',gear:{}}}),true);
 let [rook]=api.recruitedCrawlers();rook.role='Striker';rook.hp=1;rook.loyalty=80;
 const foe={type:'enemy',sprite:'goblin',name:'Fixture goblin',x:9,y:8,hp:90,max:90,atk:12,armor:0,xp:1,alive:true,balanceVersion:1};
 api.battle(foe);api.encounter().turn=3;api.bossTurn('attack',5,'punch');
 assert.match(api.encounter().log,/Scout strikes for 2/);assert.match(api.encounter().log,/Rook strikes for/);
 assert.match(api.encounter().log,/Companion is incapacitated/);
 assert.equal(rook.hp,0);assert.equal(st.pet.hp,0);assert.ok(rook.loyalty<80);
 assert.equal(api.encounter().turn,4);
 api.fixture(4);assert.equal(api.load(),true);
 [rook]=api.recruitedCrawlers();assert.equal(rook.hp,0);assert.equal(api.state().pet.hp,0);
 assert.equal(api.encounter().turn,4);
 const fight=api.encounter(),remaining=fight.e.hp,soloDamage=api.resolvedStrike(5,fight.e,api.bossIntent(fight),false);
 api.bossTurn('attack',5,'punch');
 assert.doesNotMatch(api.encounter().log,/Scout strikes|Rook strikes/);
 assert.equal(api.encounter().e.hp,remaining-soloDamage);
 // Treat the downed companions from their actual menu outside the encounter.
 await api.animateTurn('retreat');assert.equal(api.encounter(),null);assert.equal(api.state().retreatGrace,2);
 api.companionMenu();
 const body=node('#companionBody'),feedPet=body.children[0].children.find(e=>e.textContent==='Feed ration · heal 15 HP');
 assert.ok(feedPet&&!feedPet.disabled);feedPet.onclick();
 const share=body.children.at(-1).children[0].children.find(e=>e.textContent==='Share ration');
 assert.ok(share&&!share.disabled);share.onclick();
 assert.equal(api.tier('food'),0);
 assert.equal(api.state().pet.hp,15);assert.ok(rook.hp>0);
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.state().pet.hp,15);
 assert.ok(api.recruitedCrawlers()[0].hp>0);assert.equal(api.tier('food'),0);
 api.battle({...foe,hp:80});api.bossTurn('attack',5,'punch');
 assert.match(api.encounter().log,/Scout strikes for 2/);assert.match(api.encounter().log,/Rook strikes for/);
});

test('20.05 a Guardian shields and a Medic heals; signature cooldowns survive encounter reload',()=>{
 const {api}=harness(()=>.9);api.fixture(4);const st=api.state();st.hp=30;st.maxHp=100;
 for(const id of ['Shield','Medic'])assert.equal(api.recruitRival({id,trust:2,profile:{name:id,level:3,temper:'friendly',gear:{}}}),true);
 for(const [i,a] of api.recruitedCrawlers().entries()){
  a.role=i?'Medic':'Guardian';a.talents={[a.role]:2};a.loyalty=80;
 }
 const foe={type:'enemy',sprite:'goblin',name:'Fixture goblin',x:9,y:8,hp:90,max:90,atk:12,armor:0,xp:1,alive:true,balanceVersion:1};
 api.battle(foe);api.encounter().turn=3;api.bossTurn('attack',5,'punch');
 assert.match(api.encounter().log,/Shield guards/);assert.match(api.encounter().log,/Iron Bulwark/);
 assert.match(api.encounter().log,/Medic uses Emergency Aid: \+18 HP/);
 const timers=()=>Object.entries(api.encounter().companionCooldowns).sort();
 assert.deepEqual(timers(),[['Medic',8],['Shield',7]]);
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.encounter().turn,4);
 assert.deepEqual(timers(),[['Medic',8],['Shield',7]]);
 api.state().hp=30;api.bossTurn('guard');
 assert.match(api.encounter().log,/Shield guards/);assert.doesNotMatch(api.encounter().log,/Iron Bulwark|Emergency Aid/);
 assert.deepEqual(timers(),[['Medic',8],['Shield',7]]);
});

test('16.07 legacy accessories migrate, keep independent slots, and preserve quantities through storage and sale',()=>{
 const {api,node,lists}=harness();api.fixture(4);
 let st=api.state();st.character.shoes='Barefoot';st.inventory=[{id:'odd-toe-ring',qty:2},{id:'odd-button',qty:1}];api.writeCampaign();
 api.fixture(4);assert.equal(api.load(),true);st=api.state();
 let [ring,pin]=st.inventory;
 assert.deepEqual([ring.slot,pin.slot],['toe','pin']);assert.equal(api.oddEquipmentFlags().toe,false);
 const select=(item,label)=>{api.inspectOwned(item);assert.equal(node('#inspectAction').textContent,label);node('#inspectAction').onclick()};
 select(ring,'Equip');select(pin,'Equip');assert.equal(api.oddEquipmentFlags().toe,true);
 assert.deepEqual([st.equipment.toe,st.equipment.pin],['odd-toe-ring','odd-button']);
 const damage=(move)=>api.physicalStrikeDamage(move,null,10,{small:false},api.oddEquipmentFlags());
 const unaided=(move)=>api.physicalStrikeDamage(move,null,10,{small:false},{toe:false});
 assert.equal(damage('kick')-unaided('kick'),3);
 for(const move of ['punch','stomp'])assert.equal(damage(move),unaided(move));
 st.character.shoes='Boots';assert.equal(damage('kick'),unaided('kick'));st.character.shoes='Barefoot';
 const weapon={id:'dock-knife-1',name:'Dock knife',slot:'weapon',qty:1};st.inventory.push(weapon);
 select(weapon,'Equip');assert.equal(api.oddEquipmentFlags().toe,false);select(weapon,'Unequip');
 const deposit={dataset:{deposit:'0'}},withdraw={dataset:{withdraw:'0'}};
 lists.set('[data-deposit]',[deposit]);lists.set('[data-withdraw]',[withdraw]);
 let html='';api.setModal(m=>{html=m});api.storageMenu({});assert.doesNotMatch(html,/Toe Ring|Unremarkable Button/);
 select(ring,'Unequip');assert.equal(st.equipment.pin,'odd-button');
 api.storageMenu({});assert.match(html,/Toe Ring/);deposit.onclick();node('#inspectAction').onclick();
 assert.equal(api.tier('odd-toe-ring'),1);assert.equal(st.storage[0].qty,1);
 api.fixture(4);assert.equal(api.load(),true);st=api.state();[ring,pin]=st.inventory;assert.equal(st.storage[0].slot,'toe');
 api.storageMenu({});withdraw.onclick();node('#inspectAction').onclick();assert.equal(api.tier('odd-toe-ring'),2);
 api.inspectOwned(ring);const sellButton=node('#inspectAction').afterNode.children.find(el=>el.textContent==='Move 2 to For sale');
 assert.ok(sellButton);sellButton.onclick();assert.equal(api.tier('odd-toe-ring'),0);
 const sell={dataset:{sell:'0'}};lists.set('[data-sell]',[sell]);api.cityMarket();
 const price=api.marketResale(st.tradeInventory[0],st.floor);sell.onclick();
 assert.equal(st.gold,price);assert.equal(st.tradeInventory[0].qty,1);
 api.fixture(4);assert.equal(api.load(),true);st=api.state();assert.equal(st.gold,price);
 assert.equal(st.tradeInventory[0].qty,1);assert.equal(st.equipment.pin,'odd-button');assert.equal(api.tier('odd-button'),1);
});
test('16.07 guest accessory delivery is unique across reload and the host only gives barefoot kicks the bonus',()=>{
 const {api}=harness();api.fixture(4);
 const ack=[],guest={inRoom:true,isHost:false,roomCode:'ROOM',ackLoot:id=>ack.push(id)};
 api.installParty(guest);
 const id='a'.repeat(32),message={delivery:id,items:{'odd-toe-ring':2,'odd-button':1}};
 assert.equal(api.receivePartyLoot(message),true);
 api.fixture(4);assert.equal(api.load(),true);assert.equal(api.receivePartyLoot(message),true);
 assert.deepEqual(ack,[id,id]);assert.equal(api.tier('odd-toe-ring'),2);assert.equal(api.tier('odd-button'),1);
 const st=api.state();st.character.shoes='Barefoot';assert.equal(api.oddEquipmentFlags().toe,false);
 api.equipItem(st.inventory.find(i=>i.id==='odd-toe-ring'));const equipped=api.oddEquipmentFlags();
 assert.equal(equipped.toe,true);
 const host={inRoom:true,isHost:true,roomCode:'ROOM',sendWorld(){}};api.installParty(host);
 const foe={type:'enemy',name:'Training goblin',sprite:'goblin',x:9,y:8,hp:60,max:60,atk:8,armor:0,alive:true};
 api.battle(foe);const fight=api.encounter();fight.roundId='b'.repeat(32);
 const player={character:{shoes:'Barefoot'},floor:4,hp:30,power:8,x:8,y:8,gear:{}};
 const action=(move,oddEquipment,shoes='Barefoot')=>{
  fight.partyActions={};fight.partyDamage={};
  api.acceptPartyAction({id:'guest',action:'round_'+fight.roundId+'_1_'+move,player:{...player,character:{shoes},oddEquipment}});
  return fight.partyDamage.guest;
 };
 const ordinary=action('kick',{toe:false});
 assert.ok(ordinary>0);assert.equal(action('kick',equipped)-ordinary,3);
 assert.equal(action('kick',equipped,'Boots'),ordinary);
 assert.equal(action('punch',equipped),action('punch',{toe:false}));
 assert.equal(action('stomp',equipped),action('stomp',{toe:false}));
});
