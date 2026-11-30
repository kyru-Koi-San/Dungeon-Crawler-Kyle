const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname,'../game.js'),'utf8');
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);return source.slice(a,b)}
const {floorEnemy,guardianBalance,guardianRewardTier,progressionXp,patrolBudget,floorDifficulty,grubHatchAllowance}=new Function(section('const floorMobs=','function spawnEnemy(')+section('function patrolBudget(','function populatePatrols(')+'return {floorEnemy,guardianBalance,guardianRewardTier,progressionXp,patrolBudget,floorDifficulty,grubHatchAllowance}')();
test('all 18 floors have finite positive enemy stats and distinct rosters',()=>{
 const names=new Set();
 for(let floor=1;floor<=18;floor++){
  const roster=Array.from({length:10},(_,i)=>floorEnemy(floor,i,0,0));
  for(const e of roster){assert.ok(e.hp>0&&e.atk>0&&e.xp>0&&e.armor>=0);assert.equal(e.hp,e.max)}
  for(const name of new Set(roster.map(e=>e.name))){assert.ok(!names.has(name));names.add(name)}
 }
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
 const p=floorDifficulty(floor);assert.ok(p.cap<=210);assert.ok(p.reinforcements<=3);
 for(const eligible of [0,50,350,1000,10000])assert.ok(patrolBudget(floor,eligible)<=eligible);
 if(floor>1)assert.ok(p.density>=floorDifficulty(floor-1).density);
 }
});
test('grub reproduction never exceeds 500 living grubs',()=>{
 for(const [living,expected] of [[0,3],[497,3],[498,2],[499,1],[500,0],[501,0]])assert.equal(grubHatchAllowance(living),expected);
});
