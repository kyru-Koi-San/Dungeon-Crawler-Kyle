'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const engine=require('./engine');
test('floor one mobs are dangerous to an unequipped human',()=>{
 const e=engine();for(let i=0;i<20;i++){const mob=e.floorEnemy(1,i,0,0);assert.ok(mob.hp>=16);assert.ok(mob.atk>=5);}
});
test('physical attack menus and damage match each weapon family',()=>{
 const e=engine();
 const cases=[
  [null,[['punch','Punch',100],['kick','Kick',115],['stomp','Stomp',68]]],
  ['knife',[['stab','Quick stab',100],['cut','Deep cut',115]]],
  ['sword',[['slash','Slash',100],['thrust','Thrust',110]]],
  ['contractblade',[['slash','Contract slash',100],['thrust','Piercing thrust',110]]],
  ['hammer',[['smash','Smash',100],['overhead','Overhead strike',115]]],
  ['bow',[['quickshot','Quick shot',100],['aimedshot','Aimed shot',110]]],
  ['staff',[['staffstrike','Staff strike',100],['staffsweep','Staff sweep',95]]],
  ['unknown-weapon',[['attack','Strike',100]]]
 ];
 const allMoves=new Set(cases.flatMap(([,moves])=>moves.map(([id])=>id)));
 for(const [weapon,moves] of cases){
  const label=weapon??'unarmed';
  const menu=Array.from(e.physicalAttackChoices(weapon),([id,title])=>[id,title]);
  assert.deepEqual(menu,moves.map(([id,title])=>[id,title]),label);
  const damage=new Map(moves.map(([id,,hit])=>[id,hit]));
  for(const id of allMoves){
   assert.equal(e.physicalStrikeDamage(id,weapon,100,{small:false}),damage.get(id)??null,label+' / '+id);
  }
 }
});
test('unusual rewards have dedicated artwork',()=>{
 const e=engine(),svg=fs.readFileSync('item-art.svg','utf8');
 for(const id of ['odd-underwear','odd-toe-ring','odd-button']){
  assert.equal(e.itemArt({id}),id);assert.ok(svg.includes('id="'+id+'"'));
 }
});
test('enchantments require ownership and compatible clothing',()=>{
 const e=engine();e.setup(1);const s=e.snapshot().state;
 s.character={shirt:'None',pants:'Underwear',shoes:'Barefoot'};
 assert.equal(e.oddEquipmentFlags().toe,false);assert.equal(e.oddEquipmentFlags().shield,false);
 s.inventory.push({id:'odd-toe-ring',qty:1},{id:'odd-underwear',qty:1});
 assert.equal(e.oddEquipmentFlags().toe,false);
 const power=s.power,armor=s.armor;
 e.equipItem(s.inventory[0]);
 assert.equal(s.equipment.toe,'odd-toe-ring');assert.equal(s.power,power);assert.equal(s.armor,armor);
 assert.equal(e.oddEquipmentFlags().toe,true);assert.equal(e.oddEquipmentFlags().shield,true);
 s.character.shoes='Boots';assert.equal(e.oddEquipmentFlags().toe,false);assert.equal(e.oddEquipmentFlags().shield,false);
 s.character.shoes='Barefoot';s.equipment={armor:'test'};assert.equal(e.oddEquipmentFlags().shield,false);
});

test('odd accessories use independent slots and do not change base stats',()=>{
 const e=engine();e.setup(1);const s=e.snapshot().state;
 const toe={id:'odd-toe-ring',qty:2},pin={id:'odd-button',qty:1};
 s.inventory.push(toe,pin);const before=[s.power,s.armor,s.spellBonus];
 e.equipItem(toe);e.equipItem(pin);
 assert.equal(s.equipment.toe,toe.id);assert.equal(s.equipment.pin,pin.id);
 assert.deepEqual([s.power,s.armor,s.spellBonus],before);
 assert.equal(toe.qty,2);assert.equal(pin.qty,1);
 e.equipItem(toe);assert.equal(s.equipment.toe,undefined);assert.equal(s.equipment.pin,pin.id);
});
test('physical damage grants toe-ring bonus only to a valid unarmed kick',()=>{
 const e=engine(),d=e.physicalStrikeDamage;
 for(const small of [true,false]){
  const target={small};
  for(const move of ['punch','kick','stomp']){
   const plain=d(move,null,10,target,{toe:false});
   assert.equal(d(move,null,10,target,{toe:true})-plain,move==='kick'?3:0);
  }
  for(const weapon of ['knife','hammer','sword','contractblade','bow','staff']){
   assert.equal(d('kick',weapon,10,target,{toe:true}),null);
   for(const [move] of e.physicalAttackChoices(weapon)){
    assert.equal(d(move,weapon,10,target,{toe:true}),d(move,weapon,10,target,{toe:false}));
   }
  }
 }
 assert.equal(d('stomp',null,10,{small:true}),11);
 assert.equal(d('stomp',null,10,{small:false}),7);
 assert.equal(d('kick',null,10,{small:true},{toe:true}),15);
 assert.equal(d('slash',null,10,{small:true}),null);
});

test('underwear shield absorbs at most eight damage once and preserves spent status after reload',()=>{
 const e=engine(),protect=e.underwearProtection;
 for(const hit of [0,1,7,8,9,20]){
  for(const eligible of [true,false]){
   const result=protect(hit,eligible,false),absorbed=eligible?Math.min(hit,8):0;
   assert.equal(result.hit,hit-absorbed);
   assert.equal(result.absorbed,absorbed);
   assert.equal(result.spent,absorbed>0);
   const restored=JSON.parse(JSON.stringify(result));
   const next=protect(10,true,restored.spent);
   assert.equal(next.hit,absorbed>0?10:2);
  }
 }
 e.setup(1);e.generate();
 const s=e.snapshot(),mob=s.entities.find(v=>v.type==='enemy'&&v.alive);
 assert.ok(mob);
 e.battle(mob);
 e.encounter().underwearShieldUsed=true;
 e.encounter().partyUnderwearUsed={guestA:true,guestB:false};
 e.writeCampaign();assert.equal(e.load(),true);
 assert.equal(e.encounter().underwearShieldUsed,true);
 assert.equal(e.encounter().partyUnderwearUsed.guestA,true);
 assert.equal(e.encounter().partyUnderwearUsed.guestB,false);
 assert.equal(protect(10,true,e.encounter().underwearShieldUsed).hit,10);
 assert.equal(protect(10,true,e.encounter().partyUnderwearUsed.guestB).hit,2);
});
test('field ambush closes nested item inspection without executing inventory actions',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function exposedBackpack()'),end=source.indexOf('function advanceEnemySimulation(',start);
 assert.ok(start>=0&&end>start);
 let open=true,bag=true,safe=false,closed=0,resumed=0,removed=0;
 const screen={open:true,close(){this.open=false}},confirm={onclick:()=>assert.fail('stale action executed')};
 const context={state:{chapter:'mine',x:5,y:5},modalOpen:()=>open,sanctuaryAt:()=>safe,
  $:id=>id==='#inspectScreen'?screen:id==='#inspectAction'?confirm:bag,
  document:{getElementById:()=>({remove(){removed++}})},
  resumeInspectionClock:()=>{resumed++},closeModal:()=>{open=false;closed++}};
 const api=vm.runInNewContext(source.slice(start,end)+';({exposedBackpack,interruptBackpack})',context);
 safe=true;assert.equal(api.interruptBackpack(),false);assert.equal(screen.open,true);
 safe=false;context.state.hall={};assert.equal(api.interruptBackpack(),false);
 context.state.hall=null;bag=false;assert.equal(api.interruptBackpack(),false);
 bag=true;assert.equal(api.exposedBackpack(),true);assert.equal(api.interruptBackpack(),true);
 assert.equal(screen.open,false);assert.equal(confirm.onclick,null);
 assert.equal(closed,1);assert.equal(resumed,1);assert.equal(removed,1);
 assert.equal(api.interruptBackpack(),false);
});

test('descent tread animation is bounded and landings use ordinary movement',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function entranceFlight('),end=source.indexOf('function entranceTile(',start);
 const {entranceFlight,stairMotion}=vm.runInNewContext(source.slice(start,end)+';({entranceFlight,stairMotion})');
 for(let y=0;y<42;y++){
  const expected=y>=3&&y<=12?1:y>=15&&y<=24?2:y>=27&&y<=36?3:0;
  assert.equal(entranceFlight(y),expected);
 }
 for(const [from,to] of [[5,6],[6,5],[18,19],[31,30]])for(let i=0;i<=32;i++){
  const pose=stairMotion(from,to,i/32);
  assert.equal(pose.active,true);assert.ok(pose.lift>=0&&pose.lift<=1.8);assert.ok(pose.frame>=0&&pose.frame<16);
 }
 for(const p of [0,.25,.5,.75,1])assert.equal(stairMotion(5,6,p).lift,0);
 assert.equal(stairMotion(13,14,.5).active,false);
 assert.equal(stairMotion(5,5,.5).active,false);
});
test('physical moves use distinct bounded strike and contact timings',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function crawlerStrikeTiming('),end=source.indexOf('function playDuelStrike(',start);
 const timing=vm.runInNewContext(source.slice(start,end)+';crawlerStrikeTiming');
 const e=engine();
 for(const weapon of [null,'knife','sword','hammer','bow','staff','contractblade'])for(const [action] of e.physicalAttackChoices(weapon)){
  const t=timing(weapon,action);assert.ok(t.duration>=300&&t.duration<=800);assert.ok(t.contact>0&&t.contact<1);
 }
 assert.ok(timing(null,'punch').duration<timing(null,'kick').duration);
 assert.ok(timing(null,'kick').duration<timing(null,'stomp').duration);
 assert.ok(timing('hammer','smash').contact<timing('hammer','overhead').contact);
});

test('floor one enemy species have distinct meaningful danger levels',()=>{
 const e=engine(),mobs=Array.from({length:7},(_,i)=>e.floorEnemy(1,i,0,0));
 const rat=mobs.find(m=>m.sprite==='sewer-rat'),goblin=mobs.find(m=>m.sprite==='goblin');
 assert.equal(rat.hp,23);assert.equal(rat.atk,8);
 assert.equal(goblin.hp,34);assert.equal(goblin.atk,11);
 assert.ok(mobs.every(m=>m.hp>=20&&m.atk>=7));
});
test('first ordinary floor one kill earns exactly one recoverable weapon cache',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function seedFirstFloorRecovery('),end=source.indexOf('function finalizeEnemyDeaths(',start);
 const seed=vm.runInNewContext(source.slice(start,end)+';seedFirstFloorRecovery');
 const run={floor:1,chapter:'mine',kills:0,inventory:[]};
 const mob={type:'enemy',hp:0,contents:[{id:'gold',qty:5}]};
 assert.equal(seed(run,{...mob,chief:'bruiser'}),false);
 assert.equal(seed(run,{...mob,hp:1}),false);
 assert.equal(seed(run,mob),true);
 assert.equal(run.inventory.length,0);
 assert.equal(mob.contents.filter(v=>v.id==='dock-knife-1').length,1);
 assert.equal(mob.contents.filter(v=>v.id==='tonic').length,1);
 assert.equal(seed(JSON.parse(JSON.stringify(run)),{type:'enemy',hp:0}),false);
 assert.equal(seed({floor:2,chapter:'mine'}, {type:'enemy',hp:0}),false);
 const engineApi=engine();assert.equal(engineApi.canonicalDrop('dock-knife-1',1).slot,'weapon');
});
test('odd rewards favor new collectibles and preserve premium equipment tiers',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function oddRewardChance('),end=source.indexOf('function rollReward(',start);
 const {oddRewardChance,chooseOddReward}=vm.runInNewContext(source.slice(start,end)+';({oddRewardChance,chooseOddReward})');
 assert.equal(oddRewardChance('Bronze'),.4);assert.equal(oddRewardChance('Silver'),.35);
 assert.equal(oddRewardChance('Gold'),.25);assert.equal(oddRewardChance('Legendary'),0);assert.equal(oddRewardChance('Celestial'),0);
 const ids=['odd-underwear','odd-toe-ring','odd-button'];
 for(let i=0;i<ids.length;i++){
  assert.equal(chooseOddReward(ids.filter((_,j)=>j!==i),()=>0),ids[i]);
  assert.equal(chooseOddReward(ids.filter((_,j)=>j!==i),()=>.999),ids[i]);
 }
 assert.ok(ids.includes(chooseOddReward(ids,()=>.5)));
});

test('early enemy attack patterns are distinct and have readable defensive windows',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function earlyEnemyIntent('),end=source.indexOf('function bossIntent(',start);
 assert.ok(start>=0&&end>start);
 const {earlyEnemyIntent,enemyIntentMultiplier}=vm.runInNewContext(source.slice(start,end)+';({earlyEnemyIntent,enemyIntentMultiplier})');
 const cycles={
  'sewer-rat':['QUICK BITE','SCRATCH','LUNGING BITE'],
  goblin:['CLUB SWING','DEFENSIVE STANCE','HEAVY SWING'],
  'pack-llama':['SPIT','HOOF KICK','BODY CHARGE'],
  beetle:['MANDIBLE SNAP','DEFENSIVE STANCE','SHELL RAM'],
  'rust-mite':['QUICK BITE','SCUTTLE STRIKE','LUNGING BITE']
 };
 for(const [sprite,expected] of Object.entries(cycles)){
  for(let turn=1;turn<=9;turn++){
   const move=earlyEnemyIntent({sprite},turn);
   assert.equal(move,expected[(turn-1)%3]);
   assert.ok(enemyIntentMultiplier(move)>0&&enemyIntentMultiplier(move)<=1.7);
  }
  assert.ok(enemyIntentMultiplier(expected[2])>enemyIntentMultiplier(expected[0]));
 }
 assert.equal(earlyEnemyIntent({sprite:'wraith'},1),null);
 assert.equal(enemyIntentMultiplier('DEFENSIVE STANCE'),.5);
 assert.equal(enemyIntentMultiplier('Standard attack'),1);
 assert.equal(enemyIntentMultiplier('DEVASTATING STRIKE'),1.7);
});

test('wardrobe is restricted to trained living crawlers in sanctuaries and preserves identity',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function wardrobeAllowed('),end=source.indexOf('function showCreator(',start);
 assert.ok(start>=0&&end>start);
 const colors=['#667565','#414454'];
 const context={shirtStyles:['T-shirt','None'],pantsStyles:['Trousers','Underwear'],shoeStyles:['Boots','Barefoot'],clothingColors:colors};
 const refugeStart=source.indexOf('function basicRefuge('),refugeEnd=source.indexOf('function basicRefugeWalkable(',refugeStart);
 assert.ok(refugeStart>=0&&refugeEnd>refugeStart);
 const {wardrobeAllowed,wardrobeSelection}=vm.runInNewContext(source.slice(refugeStart,refugeEnd)+source.slice(start,end)+';({wardrobeAllowed,wardrobeSelection})',context);
 const run={chapter:'mine',guildTrained:true};
 assert.equal(wardrobeAllowed(run,false),false);
 assert.equal(wardrobeAllowed(run,true),true);
 assert.equal(wardrobeAllowed({...run,hall:{}},false),true);
 assert.equal(wardrobeAllowed(run,{refugeKind:'basic'}),false);
 assert.equal(wardrobeAllowed({...run,hall:{index:0},sanctuaries:[{refugeKind:'basic'}]},true),false);
 assert.equal(wardrobeAllowed({...run,hall:{index:0},sanctuaries:[{refugeKind:'full'}]},false),true);
 for(const change of [{chapter:'descent'},{guildTrained:false},{dead:true},{cityInterior:{}}])assert.equal(wardrobeAllowed({...run,...change},true),false);
 const current={name:'Crawler',race:'Human',gender:'Nonbinary',skin:2,hair:'Crop',shirt:'T-shirt',pants:'Trousers',shoes:'Boots',shirtColor:colors[0]};
 const chosen={name:'Other',race:'Elf',gender:'Male',skin:5,hair:'Shaved',shirt:'None',pants:'Underwear',shoes:'Barefoot',shirtColor:colors[1]};
 const result=wardrobeSelection(current,chosen);
 for(const key of ['name','race','gender','skin','hair'])assert.equal(result[key],current[key]);
 for(const key of ['shirt','pants','shoes','shirtColor'])assert.equal(result[key],chosen[key]);
 assert.equal(wardrobeSelection(result,{shirt:'invalid'}).shirt,'None');
 assert.equal(current.shirt,'T-shirt');
});
test('toe ring eligibility reflects weapon changes and prospective wardrobe',()=>{
 const e=engine();e.setup(1);const s=e.snapshot().state;
 s.character={shirt:'None',pants:'Underwear',shoes:'Boots'};
 s.inventory.push({id:'odd-toe-ring',qty:1},{id:'odd-underwear',qty:1});
 assert.equal(e.oddEquipmentFlags().toe,false);
 const preview={...s.character,shoes:'Barefoot'};
 assert.equal(e.oddEquipmentFlags(preview).toe,false);
 e.equipItem(s.inventory[0]);
 assert.equal(e.oddEquipmentFlags(preview).toe,true);
 assert.equal(e.oddEquipmentFlags(preview).shield,true);
 assert.equal(s.character.shoes,'Boots');
 s.equipment.weapon='dock-knife-1';
 assert.equal(e.oddEquipmentFlags(preview).toe,false);
 delete s.equipment.weapon;e.equipItem(s.inventory[0]);assert.equal(e.oddEquipmentFlags(preview).toe,false);
 s.equipment.armor='raincoat-1';
 assert.equal(e.oddEquipmentFlags(preview).shield,false);
});

test('guest field attacks require a nearby living host and a valid target range',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function partyCanStartEncounter('),end=source.indexOf('function partyIntent(',start);
 assert.ok(start>=0&&end>start);
 const can=vm.runInNewContext(source.slice(start,end)+';partyCanStartEncounter');
 const host={chapter:'mine',floor:1,x:4,y:4},guest={floor:1,x:6,y:4,hp:100},enemy={x:5,y:4};
 assert.equal(can(host,guest,enemy),true);
 for(const change of [{dead:true},{hall:{}},{cityInterior:{}},{chapter:'descent'},{x:20},{floor:2}])assert.equal(can({...host,...change},guest,enemy),false);
 for(const change of [{hall:{}},{hp:0},{floor:2},{x:20}])assert.equal(can(host,{...guest,...change},enemy),false);
 assert.equal(can({...host,x:2},{...guest,x:7},enemy),true);
 assert.equal(can({...host,x:1},guest,enemy),false);
 assert.equal(can(host,{...guest,x:8},enemy),false);
});
test('guest physical strikes respect the target defensive stance',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function resolvedStrike('),end=source.indexOf('function bossTurn(',start);
 const resolve=vm.runInNewContext(source.slice(start,end)+';resolvedStrike');
 const enemy={sprite:'goblin',armor:2};
 assert.equal(resolve(12,enemy,'Standard attack',false),10);
 assert.equal(resolve(12,enemy,'DEFENSIVE STANCE',false),5);
 assert.equal(resolve(12,enemy,'DEFENSIVE STANCE',true),12);
 assert.equal(resolve(0,enemy,'DEFENSIVE STANCE',false),0);
 assert.equal(resolve(1,enemy,'DEFENSIVE STANCE',false),1);
});

test('rat, llama and goblin have separate reusable attack sprite canvases',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function realisticLlamaArt('),end=source.indexOf('function realisticMireArt(',start);
 assert.ok(start>=0&&end>start);
 const cache=new Map(),state={floor:1};
 let draws=0;
 const g=new Proxy({}, {get:(o,k)=>k in o?o[k]:()=>{draws++},set:(o,k,v)=>(o[k]=v,true)});
 const context={state,document:{createElement:()=>({getContext:()=>g})},customEnemyArt:cache,
  cachedArt:(m,k)=>m.get(k),retainArt:(m,k,c)=>(m.set(k,c),c),
  creatureAppearance:e=>{e.appearanceSeed??=12345},humanoidAnatomy:()=>({shape:0,accessory:0,side:0})};
 const api=vm.runInNewContext(source.slice(start,end)+';({realisticRatArt,realisticGoblinArt,realisticLlamaArt})',context);
 for(const fn of Object.values(api))for(let frame=0;frame<12;frame++){
  const e={name:'Mob',appearanceSeed:12345},idle=fn(e,frame,false),attack=fn(e,frame,true);
  assert.notEqual(idle,attack);assert.equal(fn(e,frame,true),attack);
  assert.equal(idle.width,attack.width);assert.equal(idle.height,attack.height);
 }
 assert.ok(draws>0);
 const e={name:'Mob',appearanceSeed:12345},club=api.realisticGoblinArt(e,0);
 state.floor=4;assert.notEqual(api.realisticGoblinArt(e,0),club);
});

test('creature sight respects walls and tracking memory expires by species',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function territoryProfile('),end=source.indexOf('function territoryRival(',start);
 assert.ok(start>=0&&end>start);
 const {enemyLineOfSight,enemyTracking}=vm.runInNewContext(source.slice(start,end)+';({enemyLineOfSight,enemyTracking})');
 const clear=()=>false,wall=(x,y)=>x===2&&y===1,corner=(x,y)=>(x===1&&y===0)||(x===0&&y===1);
 assert.equal(enemyLineOfSight({x:0,y:1},{x:4,y:1},clear),true);
 assert.equal(enemyLineOfSight({x:0,y:1},{x:4,y:1},wall),false);
 assert.equal(enemyLineOfSight({x:4,y:1},{x:0,y:1},wall),false);
 assert.equal(enemyLineOfSight({x:0,y:0},{x:2,y:2},corner),false);
 assert.equal(enemyLineOfSight({x:0,y:0},{x:2,y:2},clear),true);
 for(const [sprite,seconds] of [['dingo',6],['sewer-rat',3],['beetle',2]]){
  const mob={sprite,x:0,y:1,den:{x:0,y:1}},hero={x:4,y:1};
  const first=enemyTracking(mob,hero,.1,10,clear);
  assert.equal(first.left,seconds);assert.equal(first.x,4);
  const memory=enemyTracking(mob,{x:4,y:2},.5,10,(x,y)=>x===2);
  assert.equal(memory.x,4);assert.equal(memory.y,1);assert.equal(memory.left,seconds-.5);
  assert.equal(enemyTracking(mob,hero,seconds,10,wall),null);
  assert.equal(mob.lastSeen,undefined);
  enemyTracking(mob,hero,.1,10,clear);mob.lured=1;
  assert.equal(enemyTracking(mob,hero,.1,10,clear),null);
 }
 const guard={sprite:'beetle',x:0,y:1,den:{x:0,y:1}};
 enemyTracking(guard,{x:3,y:1},.1,10,clear);
 assert.equal(enemyTracking(guard,{x:10,y:1},.1,10,clear),null);
});

test('bounded pursuit detours around walls, water and sanctuary doors',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function pursueCrawler('),end=source.indexOf('let enemyOccupancy=',start);
 const state={x:5,y:2,sanctuaries:[{door:{x:3,y:2}}]},enemy={x:1,y:2};
 const move=vm.runInNewContext(source.slice(start,end)+';pursueCrawler',{
  state,W:8,solid:(x,y)=>x<0||x>=8||y<0||y>=6||(x===2&&y===2),
  sanctuaryAt:()=>false,tile:()=>1,submerged:(x,y)=>x===2&&y===1,step:null,enemyOccupancy:new Map(),entities:[enemy]
 });
 move(enemy);assert.equal(enemy.x,1);assert.equal(enemy.y,3);
 for(let i=0;i<10;i++)move(enemy);
 assert.equal(Math.abs(enemy.x-state.x)+Math.abs(enemy.y-state.y),1);
 const lost={x:1,y:4};move(lost,{x:2,y:4});assert.equal(lost.x,2);assert.equal(lost.y,4);
});

test('death clocks are local, idempotent and not persisted with corpses',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('const creatureDeathClocks='),end=source.indexOf('function finalizeEnemyDeaths(',start);
 const {clocks,mark}=vm.runInNewContext(source.slice(start,end)+';({clocks:creatureDeathClocks,mark:markCreatureDeath})');
 const e={alive:false,deathAt:900};mark(e,100);assert.equal(clocks.get(e),100);
 mark(e,500);assert.equal(clocks.get(e),100);
 assert.equal(e.deathAt,undefined);
 assert.equal(clocks.get(JSON.parse(JSON.stringify(e))),undefined);
});
test('injury and death animation phases remain bounded and respect reduced motion',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const a=source.indexOf('function creatureDeathPhase('),b=source.indexOf('function drawRemains(',a);
 const c=source.indexOf('function creatureInjuryPose('),d=source.indexOf('function drawCreatureInjury(',c);
 const {death,pose}=vm.runInNewContext(source.slice(a,b)+source.slice(c,d)+';({death:creatureDeathPhase,pose:creatureInjuryPose})');
 for(const style of ['beast','spirit','machine','winged','shell','ooze','bones']){
  const duration=death(style,0).duration;
  assert.equal(death(style,0).t,0);assert.equal(death(style,duration/2).ease,.5);
  assert.equal(death(style,duration).t,1);assert.equal(death(style,-1).t,1);
  assert.equal(death(style,Infinity).t,1);assert.equal(death(style,0,true).t,1);
 }
 for(const kind of ['drift','squash','jolt','recoil'])for(let level=0;level<=3;level++)for(const phase of [0,.25,.5,.75,1]){
  const p=pose(level,phase,kind);assert.ok(p.sx>.9&&p.sx<1.1&&p.sy>.9&&p.sy<1.1);
  assert.ok(Math.abs(p.rotation)<=.075&&Math.abs(p.x)<=2&&Math.abs(p.y)<=2);
  const still=pose(level,phase,kind,true);assert.equal(still.sx,1);assert.equal(still.sy,1);
  assert.equal(still.x+still.y+still.rotation,0);
 }
});

test('ordinary and torch vision stop at masonry, but wallglass can reveal beyond it',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const sec=(a,z)=>source.slice(source.indexOf(a),source.indexOf(z,source.indexOf(a)+a.length));
 const sight=vm.runInNewContext(sec('function enemyLineOfSight(','function enemyTracking(')+sec('function crawlerSight(','function sightOpaque(')+';crawlerSight');
 const from={x:0,y:0},wall=(x,y)=>x===2,corner=(x,y)=>(x===1&&y===0)||(x===0&&y===1);
 assert.equal(sight(from,{x:2,y:0},5,false,wall),true);
 assert.equal(sight(from,{x:3,y:0},5,false,wall),false);
 assert.equal(sight(from,{x:3,y:0},8,true,wall),true);
 assert.equal(sight(from,{x:9,y:0},8,true,wall),false);
 assert.equal(sight(from,{x:2,y:2},5,false,corner),false);
 assert.equal(sight(from,{x:6,y:0},7,false,wall),false);
});
test('three and four tile corridors connect every generated room center across all 18 floors',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const sec=(a,z)=>source.slice(source.indexOf(a),source.indexOf(z,source.indexOf(a)+a.length));
 const bands=sec('function corridorWidth(','function generate(');
 const {corridorWidth,carveCorridorBand}=vm.runInNewContext(bands+';({corridorWidth,carveCorridorBand})');
 for(const wide of [0,1])for(const horizontal of [false,true])for(let x=2;x<10;x++){
  const cells=[],width=corridorWidth(wide);
  carveCorridorBand((a,b)=>cells.push([a,b]),x,5,width,horizontal);
  assert.equal(cells.length,wide?4:3);assert.equal(new Set(cells.map(p=>p.join(','))).size,width);
  assert.ok(cells.every(p=>horizontal?p[0]===x:p[1]===5));assert.ok(cells.some(p=>p[0]===x&&p[1]===5));
 }
 const generate=vm.runInNewContext('(function(floor,layoutVersion){'+source.split('\n').find(x=>x.startsWith('function rng('))+'\n'+sec('function variedRoomSpec(','function survivalEquipmentChance(')+bands+
 'const depth=floor-1,W=Math.ceil(2*(118-depth*4)*Math.SQRT2),H=Math.ceil(2*(80-depth*2)*Math.SQRT2),state={floor},tiles=Array.from({length:H},()=>Array(W).fill(0)),r=rng((floor*982451653+0xdecafbad)>>>0);'+sec('const layoutProfiles=[','state.regions=regionSelection')+';return {tiles,rooms,W,H,limit}})');
 for(let floor=1;floor<=18;floor++){
  const {tiles,rooms,W,H,limit}=generate(floor,4),start=rooms[0],queue=[[start.cx,start.cy]],visited=new Set([start.cy*W+start.cx]);
  for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=b*W+a;if(tiles[b]?.[a]===1&&!visited.has(k)){visited.add(k);queue.push([a,b])}}}
  assert.ok(rooms.every(q=>visited.has(q.cy*W+q.cx)));
  assert.ok(tiles[0].every(t=>t===0)&&tiles[H-1].every(t=>t===0));assert.ok(tiles.every(row=>row[0]===0&&row[limit-1]===0));
 }
});

test('single masonry corner occludes diagonal combat and ordinary vision in both directions',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const sec=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+a.length));
 const {enemyLineOfSight,crawlerSight}=vm.runInNewContext(sec('function enemyLineOfSight(','function enemyTracking(')+sec('function crawlerSight(','function sightOpaque(')+';({enemyLineOfSight,crawlerSight})');
 const a={x:0,y:0},b={x:2,y:2},wall=(x,y)=>x===1&&y===0;
 for(const [from,to] of [[a,b],[b,a]]){
  assert.equal(enemyLineOfSight(from,to,wall),false);
  assert.equal(crawlerSight(from,to,5,false,wall),false);
  assert.equal(crawlerSight(from,to,5,true,wall),true);
 }
});
test('wallglass sight rejects invalid coordinates before cache lookup',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('let sightCache=new Map()'),end=source.indexOf('function reveal(',start);
 const context={state:{chapter:'mine',x:0,y:0,wallglassSteps:24},tiles:[[1,1],[1,1]],W:2,H:2,performance:{now:()=>0},mapRevealRevision:0,crawlerSight:()=>true,sightOpaque:()=>false};
 const sight=vm.runInNewContext(source.slice(start,end)+';fieldSight',context);
 assert.equal(sight(1,0),true);
 for(const [x,y] of [[-1,1],[2,0],[0,-1],[0,2],[.5,0]])assert.equal(sight(x,y),false);
});


test('field interaction prompts respect masonry even when Wallglass is active',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)};
 const state={chapter:'mine',floor:1,x:5,y:5,wallglassSteps:24};
 const entities=[],blocked=new Set(['6/5','6/4']);
 const context={state,entities,window:{DCKNet:{inRoom:true}},tile:()=>1,
  recruitedCrawlers:()=>[],activeCourier:()=>null,courierHideout:()=>null,
  animalNames:{cat:'Cat'},atRewardRoom:()=>false,sanctuaryAt:()=>false,inArena:()=>false,
  sightOpaque:(x,y)=>blocked.has(x+'/'+y)};
 const target=vm.runInNewContext(
  section('function enemyLineOfSight(','function enemyTracking(')+
  section('function crawlerSight(','function sightOpaque(')+
  section('function crawlerLineClear(','let sightCache=')+
  section('function near(','function relayName(')+
  section('function interactionTarget(','function interact(')+';interactionTarget',context);
 state.wildAnimal={x:6,y:4,species:'cat'};
 assert.equal(target(),undefined);
 blocked.clear();assert.equal(target().kind,'animal');
 delete state.wildAnimal;blocked.add('6/5');
 state.scenery=[{x:6,y:6,art:3}];
 assert.equal(target(),undefined);
 blocked.clear();assert.equal(target().kind,'site');
 delete state.scenery;
 entities.push({type:'enemy',alive:true,x:7,y:5});
 blocked.add('6/5');assert.equal(target(),undefined);
 blocked.clear();assert.equal(target().kind,'combat');
 entities[0].passiveGrub=true;assert.equal(target(),undefined);
 entities[0].passiveGrub=false;entities[0].boss=true;state.arena={};
 assert.equal(target(),undefined);
 delete state.arena;assert.equal(target().kind,'combat');
 state.chapter='surface';
 // Surface interaction logic is separate; the combat prompt must not appear there.
 context.availableSurfaceEvidence=()=>[];context.surfaceEncounters=()=>[];
 assert.equal(target(),undefined);
});


test('terrain discovery skips remembered tiles and batches visibility checks before updating map revision',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function reveal(){'),end=source.indexOf('function feed(',start);
 assert.ok(start>=0&&end>start);
 const W=21,H=21,seen=Array.from({length:H},()=>Array(W).fill(false));
 const state={chapter:'mine',x:10,y:10},calls=[],marks=[];
 let revision=0;
 const context={state,W,H,seen,sightCache:new Map(),sightKey:'old',
  fieldSight:(x,y)=>{calls.push([x,y,revision]);return state.wallglassSteps>0||x<=10},
  markMapSeen:(x,y)=>{assert.equal(seen[y][x],false);seen[y][x]=true;marks.push([x,y]);revision++}};
 const reveal=vm.runInNewContext(source.slice(start,end)+';reveal',context);
 reveal();
 assert.equal(calls.length,81);
 assert.ok(calls.every(c=>c[2]===0));
 assert.equal(seen[10][15],false);assert.equal(seen[10][5],true);
 const remembered=marks.length;
 calls.length=0;reveal();
 assert.equal(calls.length,81-remembered);
 assert.equal(marks.length,remembered);
 state.wallglassSteps=24;calls.length=0;reveal();
 assert.ok(calls.every(c=>c[2]===remembered));
 assert.equal(seen[10][18],true);assert.equal(seen[10][2],true);
 assert.equal(seen[10][19],false);
 state.wallglassSteps=0;calls.length=0;reveal();
 assert.equal(calls.length,0);
 assert.equal(seen[10][18],true);
 state.torchTurns=40;state.hall={};reveal();assert.equal(calls.length,0);
});


test('grubs and spiders have separate attack poses without changing passive grubs',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)};
 const cache=new Map();
 const context={state:{floor:5},floorArtColors:Array(18).fill('#687463'),customEnemyArt:cache,
  creatureAppearance:e=>{e.appearanceSeed??=12345},cachedArt:(m,k)=>m.get(k),retainArt:(m,k,c)=>(m.set(k,c),c),
  document:{createElement:()=>{const calls=[],c={calls};const g=new Proxy({},{
   get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args]),
   set:(o,k,v)=>(o[k]=v,true)
  });c.getContext=()=>g;return c;}}};
 const api=vm.runInNewContext(section('function realisticGrubArt(','function realisticRatArt(')+section('function realisticSpiderArt(','function realisticChampionArt(')+';({realisticGrubArt,realisticSpiderArt})',context);
 for(const fn of Object.values(api))for(let f=0;f<12;f++){
  const e={appearanceSeed:12345},idle=fn(e,f,false),attack=fn(e,f,true);
  assert.notEqual(idle,attack);assert.notEqual(JSON.stringify(idle.calls),JSON.stringify(attack.calls));
  assert.equal(fn(e,f,true),attack);
 }
 const passive={appearanceSeed:12345,passiveGrub:true};
 assert.equal(api.realisticGrubArt(passive,4,false),api.realisticGrubArt(passive,4,true));
});


test('race and class registration starts on Floor 3 while preserving legacy Floor 4 saves',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function identityRegistrationRequired('),end=source.indexOf('function nextFloor()',start);
 assert.ok(start>=0&&end>start);
 const required=vm.runInNewContext(source.slice(start,end)+';identityRegistrationRequired');
 assert.equal(required(1,false),false);
 assert.equal(required(2,false),false);
 assert.equal(required(3,false),true);
 assert.equal(required(4,false),true,'unregistered migrated Floor 4 saves can still finish registration');
 assert.equal(required(18,false),true);
 assert.equal(required(3,true),false);
 assert.match(source,/function guildIdentity\(\)\{\s*if\(state\.identityLocked\|\|state\.floor<3\)return;/);
 assert.match(source,/holdForArrivalRecap\(arrivalHold\);if\(\(state\.floor===3\|\|state\.floor===4\)&&!state\.identityLocked\)\{const q=state\.sanctuaries\?\.\[0\];if\(q\)enterHall\(q\)\}/);
});


test('planned city floors expose services, residents and exchange access',()=>{
 const source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function isCityFloor('),end=source.indexOf('function populateCityServices()',start);
 assert.ok(start>=0&&end>start);
 const isCityFloor=new Function(source.slice(start,end)+';return isCityFloor')();
 for(const floor of [3,6,9,11,13,15,17])assert.equal(isCityFloor(floor),true);
 for(const floor of [1,2,4,5,7,8,10,12,14,16,18])assert.equal(isCityFloor(floor),false);
 assert.match(source,/state\.cityServices\?\?=\[\];if\(!isCityFloor\(state\.floor\)\)return/);
 assert.match(source,/state\.cityResidents=\[\];if\(!isCityFloor\(state\.floor\)\)return/);
 assert.match(source,/function courierAccess\(site\)\{return state\.chapter==='mine'&&isCityFloor\(state\.floor\)/);
 assert.match(source,/if\(isCityFloor\(state\.floor\)\)choices\.push\(\{label:'City exchange'/);
});


test('daytime city protectors eliminate ordinary invading mobs, while night remains dangerous',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function isCityFloor('),end=source.indexOf('function populateCityServices()',start);
 assert.ok(start>=0&&end>start);
 const state={chapter:'mine',floor:3,collapseLeft:600,cityServices:[{x:10,y:10}]};
 const entities=[
  {type:'enemy',alive:true,hp:20,x:12,y:10},
  {type:'enemy',alive:true,hp:30,x:16,y:10},
  {type:'enemy',alive:true,hp:40,x:11,y:11,localBoss:true},
  {type:'enemy',alive:true,hp:50,x:10,y:10,hostileCrawler:true},
  {type:'enemy',alive:true,hp:60,x:10,y:10,paidHunter:true}
 ];
 const notices=[];
 const api=vm.runInNewContext(source.slice(start,end)+';({isCityFloor,cityDaylight,cityProtectionAt,purgeCityInvaders})',{state,entities,notify:s=>notices.push(s),Math});
 assert.equal(api.cityDaylight(),true);
 assert.equal(api.cityProtectionAt(15,10),true);
 assert.equal(api.cityProtectionAt(16,10),false);
 assert.equal(api.purgeCityInvaders(),1);
 assert.equal(entities[0].alive,false);assert.equal(entities[0].cityPurged,true);
 assert.equal(entities[1].alive,true);
 assert.equal(entities[2].alive,true,'local bosses are not silently removed');
 assert.equal(entities[3].alive,true,'hostile crawlers are not treated as ordinary mobs');
 assert.equal(entities[4].alive,true,'paid off-world hunters remain a separate encounter type');
 assert.equal(notices.length,1);
 state.collapseLeft=300;
 assert.equal(api.cityDaylight(),false);
 assert.equal(api.cityProtectionAt(10,10),false);
 assert.equal(api.purgeCityInvaders(),0);
 assert.equal(entities[1].alive,true,'night permits ordinary mobs to enter the city');
 state.floor=4;state.collapseLeft=900;
 assert.equal(api.cityDaylight(),false,'non-city floors do not gain a city protection zone');
});


test('daytime city protectors are visible beside active city services and disappear at night',()=>{
 const source=fs.readFileSync('game.js','utf8');
 assert.match(source,/function drawCityProtectors\(visible\)\{\s*if\(!cityDaylight\(\)\|\|state\.cityServiceFloor!==state\.floor\)return/);
 assert.match(source,/drawCityServices\(visible\);drawCityResidents\(visible\);drawHiddenSocietyEstates\(visible\);drawHiddenSociety\(visible\);drawCityProtectors\(visible\);/);
 assert.match(source,/function enemyTick\(dt\)\{[^}]*purgeCityInvaders\(\)/);
});


test('attacking a city resident or warden records hostility and summons a high-level protector',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function cityAssaultTarget(){'),end=source.indexOf('function citySupplyPrice',start);
 assert.ok(start>=0&&end>start);
 const state={chapter:'mine',floor:3,x:10,y:11,facing:'down',maxHp:100,cityServices:[{id:'guild',x:10,y:10}],cityResidents:[{x:10,y:11,i:0}]};
 const entities=[],rep=[],feed=[],notices=[],begun=[];
 const api=vm.runInNewContext(source.slice(start,end)+';({cityAssaultTarget,provokeCityProtector})',{
  state,entities,cityResidents:[{name:'Mara'}],cityServices:{guild:{npc:'Guild attendant'}},
  isCityFloor:f=>[3,6,9,11,13,15,17].includes(f),cityDaylight:()=>true,
  crawlerLineClear:()=>true,Math,Date,bossFight:null,partyGuest:()=>false,sanctuaryAt:()=>false,
  recordReputation:(id,delta,reason)=>rep.push({id,delta,reason}),notify:v=>notices.push(v),
  feed:v=>feed.push(v),ai:v=>feed.push(v),persistCampaign:()=>{},beginBoss:e=>begun.push(e)
 });
 const target=api.cityAssaultTarget();
 assert.ok(target,'nearby city resident or protector must be attackable');
 assert.equal(api.provokeCityProtector(target),true);
 assert.equal(state.cityHostility[3].attacks,1);
 assert.equal(rep[0].delta,-10);
 assert.equal(entities.length,1);
 assert.equal(entities[0].cityProtector,true);
 assert.ok(entities[0].hp>=650&&entities[0].atk>=55&&entities[0].armor>=22);
 assert.equal(entities[0].xp,0);
 assert.equal(begun[0],entities[0]);
 assert.ok(notices.some(v=>v.includes('CITY ASSAULT')));
 assert.match(source,/const cityTarget=cityAssaultTarget\(\);if\(cityTarget\).*cityAssaultWarning\(cityTarget\)/);
 assert.match(source,/CITY SERVICES DENIED · You are hostile to this settlement/);
 assert.match(source,/Wardens will retaliate with overwhelming force[\s\S]*reputation will fall by 10[\s\S]*city services on this floor will be denied/);
 assert.ok(source.includes('if(!e.cityProtector&&!e.paidHunter){state.xp+=e.xp'))
 assert.ok(source.includes('if(!e.cityProtector&&!e.paidHunter&&Math.random()<.4)'))
});


test('city service attendants are attackable only at their actual indoor counter',()=>{
 const source=fs.readFileSync('game.js','utf8');
 assert.match(source,/if\(state\.cityInterior\)\{const site=interiorSite\(\),h=state\.cityInterior/);
 assert.match(source,/if\(state\.cityInterior\)\{const cityTarget=cityAssaultTarget\(\);if\(cityTarget\)\{cityAssaultWarning\(cityTarget\)/);
 assert.match(source,/return \[\.\.\.wardens,\.\.\.residents\]\.sort/);
 assert.doesNotMatch(source,/const services=\(state\.cityServices\|\|\[\]\)\.filter\(p=>Math\.hypot\(p\.x-state\.x/);
});

test('13.11 rare paid off-world hunters are distinct, powerful, and do not reward farming',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function offworldHunter('),end=source.indexOf('function spawnEnemy(',start);
 assert.ok(start>=0&&end>start);
 const state={maxHp:100};
 const make=vm.runInNewContext(source.slice(start,end)+';offworldHunter',{state,creatureAppearanceSeed:()=>77,Math});
 const hunter=make(8,12,14);
 assert.equal(hunter.paidHunter,true);
 assert.equal(hunter.offworldSpecies,'Veyr');
 assert.equal(hunter.hunterLicense,'PAID ENTRY · OFF-WORLD');
 assert.ok(hunter.hp>=260&&hunter.atk>=46&&hunter.armor>=18);
 assert.equal(hunter.xp,0);
 assert.equal(hunter.gold,0);
 assert.deepEqual(JSON.parse(JSON.stringify(hunter.contents)),[]);
 assert.ok(source.includes('state.floor>=4&&state.paidHunterRollFloor!==state.floor'));
 assert.ok(source.includes('state.paidHunterRollFloor=state.floor'));
 assert.ok(source.includes('if(random()<.025&&hunterSpots.length)'));
 assert.ok(source.includes('paidHunterFloor=state.floor'));
 assert.ok(source.includes('An off-world hunter has paid to enter the dungeon'));
 assert.ok(source.includes('Your species has a price. I intend to collect.'));
 assert.ok(source.includes('if(!e.cityProtector&&!e.paidHunter){state.kills++'));
 assert.ok(source.includes('if(!e.cityProtector&&!e.paidHunter){state.xp+=e.xp'));
 assert.ok(source.includes('!e.cityProtector&&!e.paidHunter&&!e.hatchling'));
 assert.ok(source.includes('!e.cityProtector&&!e.paidHunter&&Math.random()<.4'));
 assert.ok(source.includes("e.paidHunter?'The off-world hunter is defeated. The audience gets no bounty payout.'"));
});

test('13.12 the campaign journal preserves the Floor 13 historical ceiling and reveals the hidden society beyond it',()=>{
 const source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('const campaignStories=['),end=source.indexOf('function campaignRecord()',start);
 assert.ok(start>=0&&end>start);
 const stories=source.slice(start,end);
 assert.match(stories,/Floor 13/);
 assert.match(stories,/no crawler in the show’s history has ever survived beyond Floor 13/);
 assert.match(stories,/hidden districts, guarded estates and factions living in comfort beneath the Underfloor AI/);
 assert.match(stories,/Their residents believe Floor 13 is the end of every crawler story/);
 assert.match(stories,/wealthy patrons trade favors and contracts beneath the dungeon/);
});

test('13.11 paid Veyr hunters use a dedicated alien bounty-hunter sprite',()=>{
 const source=fs.readFileSync('game.js','utf8');
 assert.match(source,/function paidHunterArt\(e,frame=0\)/);
 assert.match(source,/if\(e\.paidHunter\)return paidHunterArt\(e,frame\)/);
 assert.match(source,/PAID ENTRY · OFF-WORLD/);
});

test('13.11 off-world hunter entry is announced as a paid audience intrusion',()=>{
 const source=fs.readFileSync('game.js','utf8');
 assert.match(source,/OFF-WORLD ENTRY · '\+hunter\.name\+' has purchased a crawler-hunting license/);
 assert.match(source,/A paid hunter from another planet has entered the dungeon/);
 assert.match(source,/A licensed off-world hunter has paid to enter the show/);
});

test('13.12 Floors 14–18 populate an explorable hidden society with faction residents',()=>{
 const source=fs.readFileSync('game.js','utf8');
 assert.match(source,/function populateHiddenSociety\(\)/);
 assert.match(source,/state\.floor<14/);
 assert.match(source,/The Gilded Court/);
 assert.match(source,/The Continuity Trust/);
 assert.match(source,/The Quiet House/);
 assert.match(source,/The broadcast always ends at Thirteen/);
 assert.match(source,/function hiddenSocietyTalk\(p\)/);
 assert.match(source,/function drawHiddenSociety\(visible\)/);
 assert.match(source,/kind:'hiddenSociety'/);
 assert.match(source,/hiddenSocietyTalk\(target\.site\)/);
 assert.match(source,/populateCityResidents\(\);populateHiddenSociety\(\)/);
 assert.match(source,/drawCityResidents\(visible\);drawHiddenSocietyEstates\(visible\);drawHiddenSociety\(visible\)/);
});

test('13.12 hidden society generation is limited to Floors 14–18 and persists three distinct residents',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('const hiddenSocietyPeople=['),end=source.indexOf('function hiddenSocietyTalk(',start);
 assert.ok(start>=0&&end>start);
 const state={chapter:'mine',floor:14,x:25,y:20,hiddenSocietyFloor:0};
 const api=vm.runInNewContext(source.slice(start,end)+';populateHiddenSociety',{state,W:50,H:40,tile:()=>1,solid:()=>false,sanctuaryAt:()=>false,inArena:()=>false,hazardAt:()=>false,submerged:()=>false,entities:[],crawlerProfile:(floor,index)=>({name:'Resident '+index})});
 api();
 assert.equal(state.hiddenSocietyResidents.length,3);
 assert.equal(state.hiddenSocietyStructures.length,3);
 assert.ok(state.hiddenSocietyStructures.every(p=>p.blocked.length===5&&p.style));
 assert.ok(state.hiddenSocietyStructures.every(p=>p.grounds&&p.grounds.w===7&&p.grounds.h===6),'each faction estate has a walkable courtyard footprint');
 assert.match(source,/const g=p\.grounds\|\|\{x:p\.x-2,y:p\.y-2,w:7,h:5\}/);
 assert.deepEqual(JSON.parse(JSON.stringify(state.hiddenSocietyResidents.map(p=>p.faction))),['The Gilded Court','The Continuity Trust','The Quiet House']);
 assert.ok(state.hiddenSocietyResidents.every(p=>Math.hypot(p.x-state.x,p.y-state.y)>=7&&Math.hypot(p.x-state.x,p.y-state.y)<=15));
 const saved=JSON.parse(JSON.stringify(state));
 assert.equal(saved.hiddenSocietyFloor,14);
 assert.equal(saved.hiddenSocietyResidents.length,3);
 const locked={chapter:'mine',floor:13,x:25,y:20,hiddenSocietyFloor:0,hiddenSocietyResidents:[],hiddenSocietyStructures:[]};
 const noSociety=vm.runInNewContext(source.slice(start,end)+';populateHiddenSociety',{state:locked,W:50,H:40,tile:()=>1,solid:()=>false,sanctuaryAt:()=>false,inArena:()=>false,hazardAt:()=>false,submerged:()=>false,entities:[],crawlerProfile:()=>({})});
 noSociety();assert.equal(locked.hiddenSocietyResidents.length,0);
});



test('13.12 hidden-society house contracts are accepted and rewarded once per floor',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function hiddenSocietyContract('),end=source.indexOf('function hiddenSocietyTalk(',start);
 assert.ok(start>=0&&end>start);
 const resident={faction:'The Gilded Court'},record={kills:0,finds:0};
 const state={chapter:'mine',floor:14,hiddenSocietyResidents:[resident],gold:0,xp:0,factions:{}};
 const handlers={},api=vm.runInNewContext(source.slice(start,end)+';hiddenSocietyContract',{
  state,partyGuest:()=>false,checkLevel:()=>{},bossFight:false,closeModal:()=>{},
  campaignRecord:()=>record,showModal:()=>{},safeAttr:x=>x,
  $:id=>({set onclick(fn){handlers[id]=fn}}),
  persistCampaign:()=>{},notify:()=>{},feed:()=>{},
  changeFaction:(id,event,delta)=>{const f=state.factions[id]??={standing:0,events:[]};if(f.events.includes(event))return false;f.events.push(event);f.standing+=delta;return true}
 });
 assert.equal(api(resident),true);
 handlers['#acceptEstateContract']();
 assert.equal(state.hiddenSocietyContracts['14-court'].accepted,true);
 assert.equal(api(resident),true);
 record.kills=3;api(resident);
 handlers['#claimEstateContract']();
 assert.equal(state.gold,30);assert.equal(state.xp,25);
 assert.equal(state.factions.lantern.standing,1);
 assert.equal(state.hiddenSocietyContracts['14-court'].claimed,true);
 api(resident);assert.equal(state.gold,30,'claimed contract cannot pay twice');
});

test('13.12 hidden-society faction pledges persist and award standing only once',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function hiddenSocietyPledge('),end=source.indexOf('function hiddenSocietyTalk(',start);
 assert.ok(start>=0&&end>start);
 const resident={faction:'The Gilded Court'};
 const state={chapter:'mine',floor:14,hiddenSocietyResidents:[resident],factions:{},hiddenSocietyPledges:{}};
 const api=vm.runInNewContext(source.slice(start,end)+';hiddenSocietyPledge',{state,partyGuest:()=>false,changeFaction:(id,event,delta)=>{const f=state.factions[id]??={standing:0,events:[]};if(f.events.includes(event))return false;f.events.push(event);f.standing+=delta;return true},crawlerFactions:{lantern:{name:'Lantern Pact'}},feed:()=>{},persistCampaign:()=>{},notify:()=>{},bossFight:false});
 assert.equal(api(resident),true);
 assert.equal(state.factions.lantern.standing,2);
 assert.equal(api(resident),false);
 assert.equal(state.factions.lantern.standing,2);
 const saved=JSON.parse(JSON.stringify(state));
 assert.equal(saved.hiddenSocietyPledges.lantern,true);
});


test('13.12 hidden-society estates render as faction-specific architecture and block their footprint',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 assert.match(source,/function drawHiddenSocietyEstates\(visible\)/);
 const start=source.indexOf('function solid(x,y){'),end=source.indexOf('let mapRevealRevision=',start);
 assert.ok(start>=0&&end>start);
 const state={hiddenSocietyStructures:[{blocked:[{x:9,y:8},{x:10,y:8},{x:11,y:8},{x:9,y:9},{x:11,y:9}]}],scenery:[],breakables:[]};
 const api=vm.runInNewContext(source.slice(start,end)+';solid',{state,tile:()=>1,bossFight:null});
 assert.equal(api(10,8),true,'estate facade blocks traversal');
 assert.equal(api(10,9),false,'estate doorway remains open');
});


test('13.12 existing Floor 14 saves gain estate facades without rerolling residents',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function populateHiddenSociety(){'),end=source.indexOf('function hiddenSocietyPledge(',start);
 assert.ok(start>=0&&end>start);
 const residents=[{x:20,y:20,faction:'The Gilded Court'},{x:28,y:20,faction:'The Continuity Trust'}];
 const state={chapter:'mine',floor:14,hiddenSocietyFloor:14,hiddenSocietyResidents:residents};
 const api=vm.runInNewContext(source.slice(start,end)+';populateHiddenSociety',{state});
 api();
 assert.equal(state.hiddenSocietyResidents,residents,'migration preserves existing NPC identities and positions');
 assert.equal(state.hiddenSocietyStructures.length,2);
 assert.deepEqual(JSON.parse(JSON.stringify(state.hiddenSocietyStructures.map(p=>p.style))),['court','archive']);
});

test('13.12 hidden-society commissions create one-time rivalry consequences and resident reactions',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('game.js','utf8');
 const start=source.indexOf('function hiddenSocietyContract('),end=source.indexOf('function hiddenSocietyTalk(',start);
 const resident={faction:'The Quiet House'},record={kills:0,finds:0};
 const state={chapter:'mine',floor:15,hiddenSocietyResidents:[resident],gold:0,xp:0,factions:{salvage:{standing:2,events:[]},night:{standing:0,events:[]}},relay:{used:false}};
 const handlers={},api=vm.runInNewContext(source.slice(start,end)+';hiddenSocietyContract',{
  state,partyGuest:()=>false,checkLevel:()=>{},bossFight:false,closeModal:()=>{},campaignRecord:()=>record,
  showModal:()=>{},safeAttr:x=>x,$:id=>({set onclick(fn){handlers[id]=fn}}),
  persistCampaign:()=>{},notify:()=>{},feed:()=>{},
  crawlerFactions:{salvage:{name:'Sound Salvage'},night:{name:'Night Shift'},lantern:{name:'Lantern Pact'}},
  changeFaction:(id,event,delta)=>{const f=state.factions[id]??={standing:0,events:[]};if(f.events.includes(event))return false;f.events.push(event);f.standing=Math.max(-20,Math.min(20,f.standing+delta));return true}
 });
 assert.equal(api(resident),true);handlers['#acceptEstateContract']();
 state.relay.used=true;api(resident);handlers['#claimEstateContract']();
 assert.equal(state.factions.night.standing,1);
 assert.equal(state.factions.salvage.standing,1,'rival faction loses one standing');
 assert.ok(state.factions.salvage.events.includes('hidden-estate-rival-15-quiet'));
 const saved=JSON.parse(JSON.stringify(state));
 assert.equal(saved.factions.salvage.standing,1,'rival penalty is campaign-persistent');
 api(resident);assert.equal(state.factions.salvage.standing,1,'repeat interaction cannot apply the rivalry penalty twice');
 assert.match(source,/rival house has begun closing ranks/);
});
