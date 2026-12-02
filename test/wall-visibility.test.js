const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8');
const start = source.indexOf('function dungeonLineOfSight(');
const end = source.indexOf('function wallSightEquipped(', start);
assert.ok(start >= 0 && end > start);
const sight = vm.runInNewContext(source.slice(start, end) + '\ndungeonLineOfSight');
const grid = [
 [0,0,0,0,0],
 [0,1,2,1,0],
 [0,1,1,1,0],
 [0,0,0,0,0]
];
test('masonry itself is visible but occludes the next room', () => {
 assert.equal(sight(grid,1,1,2,1),true);
 assert.equal(sight(grid,1,1,3,1),false);
 assert.equal(sight(grid,3,1,1,1),false);
});
test('open corridor and origin are visible, blocked corners are not', () => {
 assert.equal(sight(grid,1,2,3,2),true);
 assert.equal(sight(grid,1,1,1,1),true);
 assert.equal(sight(grid,1,1,2,2),false);
});
test('special sight sees behind masonry but never outside grid', () => {
 assert.equal(sight(grid,1,1,3,1,true),true);
 assert.equal(sight(grid,1,1,-1,1,true),false);
 assert.equal(sight(grid,1,1,1,5,true),false);
});

test('physical reach remains blocked even if the crawler equips wall sight', () => {
 const end = source.indexOf('function wallSightEquipped(', start);
 const context = {tiles:grid,state:{chapter:'mine',equipment:{charm:'masonry-eye-1'}}};
 const reach = vm.runInNewContext(source.slice(start,end)+'\nphysicalReach',context);
 assert.equal(reach(1,1,3,1),false);
 assert.equal(reach(1,2,3,2),true);
 assert.equal(reach(1,1,2,2),false);
 context.state.chapter='surface';
 assert.equal(reach(1,1,3,1),true);
});
test('equipping and unequipping special sight changes visibility immediately', () => {
 const end = source.indexOf('function reveal(', start);
 const state = {chapter:'mine',x:1,y:1,torchTurns:40,equipment:{},inventory:[{id:'masonry-eye-1',qty:1}]};
 const visible=vm.runInNewContext(source.slice(start,end)+'\nfieldSight',{state,tiles:grid});
 assert.equal(visible(3,1),false);
 state.equipment.charm='masonry-eye-1';
 assert.equal(visible(3,1),true);
 state.inventory[0].qty=0;
 assert.equal(visible(3,1),false);
 state.inventory[0].qty=1;
 delete state.equipment.charm;
 assert.equal(visible(3,1),false);
});
