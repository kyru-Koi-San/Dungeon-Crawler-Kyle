'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('./engine');
test('all eighteen floors shrink, generate one exit and correct guardians',()=>{
 const a=engine();let area=Infinity;const names=new Set();
 for(let f=1;f<=18;f++){a.setup(f);a.generate();const q=a.snapshot();assert.ok(q.W*q.H<area);area=q.W*q.H;assert.equal(q.tiles.flat().filter(v=>v===3).length,1);assert.equal(q.entities.filter(e=>e.boss).length,f%3===0?1:0);for(let j=0;j<2;j++){const mob=a.floorEnemy(f,j,f,j);if(j===0){assert.ok(!names.has(mob.name));names.add(mob.name)}assert.ok(mob.hp>0);}}
});
test('expanded map dimensions and far-edge discovery survive campaign reload', () => {
 const game = engine();
 for (const [floor, width, height] of [[1, 334, 227], [9, 244, 182], [18, 142, 131]]) {
  game.setup(floor);
  game.generate();
  const original = game.snapshot();
  assert.equal(original.W, width);
  assert.equal(original.H, height);
  assert.equal(original.tiles.length, height);
  assert.ok(original.tiles.every(row => row.length === width));
  assert.equal(original.seen.length, height);
  assert.ok(original.seen.every(row => row.length === width));

  const x = width - 2;
  const y = height - 2;
  original.seen[y][x] = true;
  game.writeCampaign();
  game.setup(floor === 1 ? 18 : 1);
  game.generate();
  assert.notEqual(game.snapshot().W, width);

  assert.equal(game.load(), true);
  const restored = game.snapshot();
  assert.equal(restored.state.floor, floor);
  assert.equal(restored.W, width);
  assert.equal(restored.H, height);
  assert.equal(restored.seen[y][x], true);
  assert.deepEqual(restored.tiles, original.tiles);
 }
});

test('corpse hatch is single-use and caps living grubs at 500',()=>{
 const a=engine();a.setup(2);a.generate();const q=a.snapshot(),e=q.entities.find(e=>e.sprite==='flood-grub');e.alive=false;e.hp=0;let n=q.entities.length;assert.equal(a.hatchGrub(e),true);assert.equal(q.entities.length-n,3);assert.equal(a.hatchGrub(e),false);
 while(q.entities.filter(e=>e.alive&&e.sprite==='flood-grub').length<500)q.entities.push(a.floorEnemy(2,0,0,0));
 const corpse={...e,corpseHatched:false};assert.equal(a.hatchGrub(corpse),false);assert.equal(q.entities.filter(e=>e.alive&&e.sprite==='flood-grub').length,500);
});
test('inventory stack transfer and campaign save round trip',()=>{
 const a=engine();a.setup(4);a.generate();const q=a.snapshot(),item=a.canonicalDrop('cage-cleaver-3',3),sale=[];assert.equal(item.rank,3);q.state.inventory.push(item);assert.equal(a.moveStack(q.state.inventory,sale,item,2),true);assert.equal(item.qty,1);assert.equal(sale[0].qty,2);assert.equal(a.moveStack(q.state.inventory,sale,item,2),false);q.state.tradeInventory=sale;a.writeCampaign();a.setup(1);assert.equal(a.load(),true);const restored=a.snapshot();assert.equal(restored.state.floor,4);assert.equal(restored.state.inventory[0].qty,1);assert.equal(restored.state.tradeInventory[0].rank,3);assert.equal(restored.state.tradeInventory[0].qty,2);
});

const adjacentTiles = [[0, 1], [0, -1], [1, 0], [-1, 0]];

function reachableOutdoorTiles(game, floor, blocked = new Set()) {
 const {state, W, H} = floor;
 const key = (x, y) => y * W + x;
 const doors = new Set(state.sanctuaries.filter(shelter => shelter.door)
  .map(({door}) => key(door.x, door.y)));
 const visited = new Set([key(state.x, state.y)]);
 const queue = [[state.x, state.y]];

 for (let i = 0; i < queue.length; i++) {
  const [x, y] = queue[i];
  for (const [dx, dy] of adjacentTiles) {
   const nx = x + dx, ny = y + dy, id = key(nx, ny);
   if (nx < 0 || nx >= W || ny < 0 || ny >= H || visited.has(id) ||
       doors.has(id) || blocked.has(id) || game.solid(nx, ny) || game.sanctuaryAt(nx, ny)) continue;
   visited.add(id);
   queue.push([nx, ny]);
  }
 }

 return {has: (x, y) => visited.has(key(x, y)), tiles: queue};
}

test('the generated Floor 1 landing can reach a sanctuary and a first fight', () => {
 const game = engine();
 game.setup(1);
 game.generate();
 const floor = game.snapshot();
 const {state, entities, W} = floor;
 const enemies = entities.filter(enemy => enemy.type === 'enemy' && enemy.alive);
 const route = reachableOutdoorTiles(game, floor, new Set(enemies.map(({x, y}) => y * W + x)));
 assert.deepEqual(Array.from(state.inventory), []);
 assert.equal(state.power, 8);
 assert.ok(state.sanctuaries.some(({door}) =>
  door && adjacentTiles.some(([dx, dy]) => route.has(door.x + dx, door.y + dy))),
 'a sanctuary door can be approached before fighting');
 assert.ok(enemies.some(enemy => !enemy.chief && !enemy.boss && !enemy.localBoss &&
  adjacentTiles.some(([dx, dy]) => route.has(enemy.x + dx, enemy.y + dy))),
 'an ordinary enemy can be approached to earn the recovery cache');
});

test('18 floor exits, guardian fight positions and the Floor 4 guild are reachable', () => {
 const game = engine();
 for (let number = 1; number <= 18; number++) {
  game.setup(number);
  game.generate();
  const floor = game.snapshot();
  const {state, tiles, entities, W} = floor;
  const guardian = entities.find(enemy => enemy.boss);
  const blocked = new Set(guardian ? [guardian.y * W + guardian.x] : []);
  const route = reachableOutdoorTiles(game, floor, blocked);
  assert.ok(route.tiles.some(([x, y]) => tiles[y][x] === 3), 'Floor ' + number + ' exit');

  const shelters = state.sanctuaries;
  assert.equal(state.layoutVersion, 5);
  assert.ok(shelters.length >= 15 && shelters.length <= 24, 'Floor ' + number + ' denser sanctuary coverage');
  assert.equal(new Set(shelters.map(({door}) => door.x + ',' + door.y)).size, shelters.length);
  assert.deepEqual([state.safe.x,state.safe.y], [shelters[0].x,shelters[0].y], 'The original primary guild stays first');
  for (const q of shelters) {
   const {door, room} = q;
   const dx = door.x < room.x ? -1 : door.x >= room.x + room.w ? 1 : 0;
   const dy = door.y < room.y ? -1 : door.y >= room.y + room.h ? 1 : 0;
   assert.ok(!game.solid(door.x, door.y), 'Floor ' + number + ' refuge entrance is walkable');
   assert.ok(route.has(door.x + dx, door.y + dy), 'Floor ' + number + ' refuge can be entered from and return to the connected dungeon');
   assert.equal(game.sanctuaryAt(door.x - dx, door.y - dy),q, 'Interior remains protected');
  }

  if (guardian) {
   const arena = state.arena;
   assert.equal(arena?.layoutVersion, 2, 'Floor ' + number + ' dedicated arena');
   assert.ok(arena.w >= 8 && arena.h >= 6, 'Floor ' + number + ' minimum arena size');
   const inside = (x, y) => x >= arena.x && x < arena.x + arena.w &&
    y >= arena.y && y < arena.y + arena.h;
   assert.ok(inside(guardian.x, guardian.y), 'Floor ' + number + ' guardian within arena');
   assert.ok(route.tiles.some(([x, y]) => inside(x, y) &&
    Math.hypot(x - guardian.x, y - guardian.y) <= 3), 'Floor ' + number + ' guardian encounter trigger');
   assert.equal(arena.gates.length, 1, 'Floor ' + number + ' single gate');
   for (const gate of arena.gates) {
    assert.equal(tiles[gate.y][gate.x], 1);
    assert.ok(route.has(gate.x, gate.y), 'Floor ' + number + ' arena entrance');
   }
  }
 }
});


test('saved legacy sanctuary layouts keep their original entrances and resume unchanged',()=>{
 const game=engine();game.setup(4);game.generate(4);
 const {state}=game.snapshot();
 assert.equal(state.layoutVersion,4);assert.equal(state.sanctuaries.length,12);
 const before=JSON.stringify(state.sanctuaries.map(q=>q.door));
 game.writeCampaign();game.setup(1);assert.equal(game.load(),true);
 assert.equal(game.snapshot().state.layoutVersion,4);
 assert.equal(JSON.stringify(game.snapshot().state.sanctuaries.map(q=>q.door)),before);
 game.setup(4);game.generate(5);
 assert.equal(JSON.stringify(game.snapshot().state.sanctuaries[0].door),JSON.stringify(JSON.parse(before)[0]));
 assert.ok(game.snapshot().state.sanctuaries.length>12);
});

test('campaign descent, guardian gates, class training and victory survive all 18 floors',()=>{
 const a=engine();a.setup(1);a.generate();Object.assign(a.snapshot().state,{guildTrained:true,rowanIntroduced:true,character:{race:'Human'},skillPoints:30});
 for(let f=1;f<=18;f++){
  const q=a.snapshot();assert.equal(q.state.floor,f);
  if(f>1){assert.ok(q.state.hall,'arrive inside a sanctuary');a.setNow(q.state.recapHold.endsAt);if(f!==4){a.leaveHall();assert.equal(q.state.hall,null)}}
  const y=q.tiles.findIndex(row=>row.includes(3)),x=q.tiles[y].indexOf(3);q.state.x=x;q.state.y=y;
  if(f===1){q.state.collapseLeft=301;a.nextFloor();assert.equal(q.state.floor,1)}
  q.state.collapseLeft=300;
  const boss=q.entities.find(e=>e.boss);if(boss){a.nextFloor();assert.equal(q.state.floor,f);assert.ok(!q.state.campaignWon);boss.alive=false;boss.hp=0;}
  if(f===4){assert.ok(q.state.hall);q.state.hall=null;a.nextFloor();assert.equal(q.state.floor,4);q.state.identityLocked=true;q.state.specialization='Vanguard';}
  if(f===7){a.chooseSubclass(0);assert.ok(!q.state.subclass);}
  if(f===8){a.chooseSubclass(0);assert.ok(!q.state.subclass);for(const [n] of a.skillPaths.Vanguard.nodes){a.trainBranch(n);a.trainBranch(n)}a.chooseSubclass(0);assert.equal(q.state.subclass,'Aegis');a.trainRace(1);assert.equal(q.state.racialRanks[1],0);a.trainRace(0);a.trainRace(0);a.trainRace(1);a.trainRace(1);assert.ok(a.learned('racial'));}
  a.nextFloor();assert.equal(a.snapshot().state.floor,Math.min(18,f+1));
 }
 assert.ok(a.snapshot().state.campaignWon);a.writeCampaign();assert.ok(a.load());assert.ok(a.snapshot().state.campaignWon);
});

test('advanced magic subclasses can defeat the final guardian with trained builds',()=>{
 for(const [job,branches,sub,spell] of [
 ['Arcanist',['Reservoir','Channeling'],0,'stormcaller'],
 ['Arcanist',['Reservoir','Channeling'],1,'sage'],
 ['Alchemist',['Catalyst','Elixir craft'],0,'transmuter'],
 ['Alchemist',['Catalyst','Elixir craft'],1,'medic']]){
  const a=engine();a.setup(18);a.generate();const {state:p,entities}=a.snapshot(),e=entities.find(e=>e.boss);
  Object.assign(p,{guildTrained:true,identityLocked:true,character:{race:'Human'},level:18,skillPoints:17,maxHp:304,hp:304,power:42,maxMp:87,mp:87,specialization:job});
  p.achievements.push('Management Has Been Terminated');
  for(const id of ['cage-cleaver-5','warden-plate-5','cinder-seal-5']){const item=a.canonicalDrop(id,1);p.inventory.push(item);a.equipItem(item)}
  p.inventory.push({id:'tonic',qty:4});a.applyClassBonus(job,1);
  for(const branch of branches)for(let k=0;k<3;k++)a.trainBranch(branch);
  a.chooseSubclass(sub);p.spellLoadout=[spell,...(job==='Arcanist'?['mend']:[])];p.hp=p.maxHp;p.mp=p.maxMp;a.battle(e);
  let turns=0;
  while(a.encounter()&&!p.dead&&turns<100){const b=a.encounter(),intent=a.bossIntent(b);const action=p.hp<p.maxHp*.35&&a.quantity('tonic')?'heal':p.mp<a.abilityCost(spell)?'focus':intent==='DEVASTATING STRIKE'&&!b.trapUsed?'trap':intent==='DEVASTATING STRIKE'?'focus':spell;a.bossTurn(action,a.techniqueDamage(action));turns++}
  assert.equal(e.alive,false,job+' '+spell+' failed after '+turns+' turns');assert.ok(!p.dead);assert.ok(turns<100);
 }
});

test('individual creature appearance survives campaign reload and legacy seed migration', () => {
 const game = engine();
 game.setup(4);
 game.generate();
 const entities = game.snapshot().entities;
 const indexes = entities.flatMap((mob, index) =>
  mob.type === 'enemy' && Number.isInteger(mob.appearanceSeed) && !mob.boss && !mob.hostileCrawler ? [index] : []
 );
 assert.ok(indexes.length >= 2);
 const [current, legacy] = indexes;
 const describe = mob => ({
  appearance: game.creatureAppearance(mob),
  markings: game.creatureDetailProfile(mob),
  seed: mob.appearanceSeed
 });
 const original = describe(entities[current]);
 delete entities[legacy].appearanceSeed;
 game.writeCampaign();
 game.setup(1);
 assert.equal(game.load(), true);
 const restored = game.snapshot().entities;
 assert.deepEqual(describe(restored[current]), original);
 const migrated = describe(restored[legacy]);
 assert.ok(Number.isInteger(migrated.seed));
 restored[legacy].x += 1;
 assert.deepEqual(describe(restored[legacy]), migrated);
 game.writeCampaign();
 game.setup(1);
 assert.equal(game.load(), true);
 assert.deepEqual(describe(game.snapshot().entities[legacy]), migrated);
});


test('simultaneous enemy deaths hatch once per corpse and respect the living grub cap',()=>{
 const a=engine();a.setup(2);a.generate();const q=a.snapshot();
 const victim=q.entities.find(e=>e.type==='enemy'&&e.sprite!=='flood-grub');assert.ok(victim);
 const grub=q.entities.find(e=>e.type==='enemy'&&e.sprite==='flood-grub');assert.ok(grub);
 while(q.entities.filter(e=>e.alive&&e.sprite==='flood-grub').length<498)q.entities.push(a.floorEnemy(2,0,0,0));
 victim.hp=0;grub.hp=0;
 assert.equal(a.finalizeEnemyDeaths([victim,grub,victim],false).length,2);
 assert.equal(q.entities.filter(e=>e.alive&&e.sprite==='flood-grub').length,500);
 assert.ok(victim.corpseHatched&&grub.corpseHatched);assert.ok(!victim.alive&&!grub.alive);
 assert.equal(a.finalizeEnemyDeaths([victim,grub],false).length,0);
 a.writeCampaign();assert.ok(a.load());const restored=a.snapshot().entities;
 assert.equal(restored.filter(e=>e.alive&&e.sprite==='flood-grub').length,500);
 const corpse=restored.find(e=>e.corpseHatched&&!e.alive);assert.ok(corpse);assert.equal(a.hatchGrub(corpse),false);
});

test('credited Floor 2 kills hatch three grubs from a non-grub corpse once', () => {
 const game = engine();
 game.setup(2);
 game.generate();
 const { entities } = game.snapshot();
 const enemy = entities.find(mob => mob.type === 'enemy' && mob.sprite !== 'flood-grub');
 assert.ok(enemy);
 const initialCount = entities.length;
 assert.equal(game.hatchGrub(enemy), false, 'a living enemy cannot hatch grubs');

 enemy.hp = 0;
 assert.equal(game.finalizeEnemyDeaths([enemy]).length, 1);
 const hatchlings = entities.slice(initialCount);
 assert.equal(hatchlings.length, 3);
 assert.ok(hatchlings.every(mob => mob.alive && mob.sprite === 'flood-grub' && mob.hatchling));
 assert.equal(new Set(hatchlings.map(mob => mob.x + ',' + mob.y)).size, 3);

 game.writeCampaign();
 assert.equal(game.load(), true);
 const restored = game.snapshot().entities;
 assert.equal(restored.filter(mob => mob.hatchling).length, 3);
 assert.equal(game.hatchGrub(restored[entities.indexOf(enemy)]), false);
});

test('enemy deaths on other floors do not hatch Floor 2 grubs', () => {
 for (const floor of [1, 3]) {
  const game = engine();
  game.setup(floor);
  game.generate();
  const { entities } = game.snapshot();
  const enemy = entities.find(mob => mob.type === 'enemy' && !mob.boss);
  assert.ok(enemy);
  const initialCount = entities.length;
  enemy.hp = 0;
  assert.equal(game.finalizeEnemyDeaths([enemy]).length, 1);
  assert.equal(entities.length, initialCount);
  assert.equal(entities.some(mob => mob.hatchling), false);
 }
});

test('pack strike is announced only with a living same-species reinforcement', () => {
 const game = engine();
 game.setup(3);
 const {entities} = game.snapshot();
 const leader = {sprite: 'dingo', alive: true, hp: 10, max: 10};
 const ally = {...leader};
 entities.push(leader, ally);
 const battle = {e: leader, turn: 3, group: [entities.indexOf(ally)]};

 assert.equal(game.bossIntent(battle), 'PACK STRIKE');
 ally.alive = false;
 assert.notEqual(game.bossIntent(battle), 'PACK STRIKE');
 ally.alive = true;
 ally.sprite = 'sewer-rat';
 assert.notEqual(game.bossIntent(battle), 'PACK STRIKE');
});
