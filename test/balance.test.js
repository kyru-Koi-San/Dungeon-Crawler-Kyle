const test = require('node:test');
const assert = require('node:assert/strict');
const { floorEnemy, guardianBalance, guardianRewardTier, progressionXp, patrolBudget, floorDifficulty, grubHatchAllowance } = require('./engine')();
test('all 18 floors have finite positive enemy stats and distinct rosters',()=>{
 const names=new Set();
 for(let floor=1;floor<=18;floor++){
  const roster=Array.from({length:10},(_,i)=>floorEnemy(floor,i,0,0));
  for(const e of roster){assert.ok(e.hp>0&&e.atk>0&&e.xp>0&&e.armor>=0);assert.equal(e.hp,e.max)}
  for(const name of new Set(roster.map(e=>e.name))){assert.ok(!names.has(name));names.add(name)}
 }
});
test('ordinary enemy rosters get tougher across early, middle and late dungeon floors', () => {
 const brackets = [[2, 6], [7, 12], [13, 18]];
 const average = (roster, stat) => roster.reduce((sum, enemy) => sum + enemy[stat], 0) / roster.length;
 const rosters = brackets.map(([first, last]) => {
  const enemies = [];
  for (let floor = first; floor <= last; floor++) {
   const samples = Array.from({length: 24}, (_, index) => floorEnemy(floor, index, 0, 0));
   // Rotation repeats each species. Give each named species one vote per floor.
   enemies.push(...new Map(samples.map(enemy => [enemy.name, enemy])).values());
  }
  return enemies;
 });
 for (const stat of ['hp', 'atk', 'armor']) {
  const [early, middle, late] = rosters.map(roster => average(roster, stat));
  assert.ok(early < middle && middle < late, `${stat}: ${early}, ${middle}, ${late}`);
 }
 const fixedWalkableTiles = 4000;
 const patrols = [1, 2, 9, 18].map(floor => patrolBudget(floor, fixedWalkableTiles));
 assert.deepEqual(patrols, [48, 98, 161, 225]);
});

test('guardians scale and guaranteed rarity increases',()=>{
 let last=0;
 for(let floor=3;floor<=18;floor+=3){const g=guardianBalance(floor);assert.ok(g.hp>last);last=g.hp;assert.equal(guardianRewardTier(floor),floor===18?'Celestial':floor>=9?'Legendary':'Gold')}
});
test('patrol budget respects nominal cap and compact layouts',()=>{
 for(let floor=2;floor<=18;floor++){assert.ok(patrolBudget(floor,350)<=patrolBudget(floor,1000));assert.ok(patrolBudget(floor,10000)<=floorDifficulty(floor).cap)}
});
test('experience thresholds increase throughout campaign',()=>{
 for(let level=1;level<40;level++)assert.ok(progressionXp(level+1)>progressionXp(level));
});

test('patrol density and group limits increase within bounded budgets',()=>{
 for(let floor=1;floor<=18;floor++){
 const p=floorDifficulty(floor);assert.ok(p.cap<=225);assert.ok(p.reinforcements<=3);
 for(const eligible of [0,50,350,1000,10000])assert.ok(patrolBudget(floor,eligible)<=eligible);
 if(floor>1)assert.ok(p.density>=floorDifficulty(floor-1).density);
 }
});
test('grub reproduction never exceeds 500 living grubs',()=>{
 for(const [living,expected] of [[0,3],[497,3],[498,2],[499,1],[500,0],[501,0]])assert.equal(grubHatchAllowance(living),expected);
});
