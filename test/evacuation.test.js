'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('./engine');

test('stairs accept exactly five minutes and reject pre-window and expired timers', () => {
 const game = engine();
 game.setup(1);
 game.generate();
 const {state, tiles} = game.snapshot();
 Object.assign(state,{rowanIntroduced:true,guildTrained:true});
 const y = tiles.findIndex(row => row.includes(3));
 assert.notEqual(y, -1);
 state.x = tiles[y].indexOf(3);
 state.y = y;

 for (const seconds of [301, 300.001, 0, -1]) {
  state.collapseLeft = seconds;
  game.nextFloor();
  assert.equal(game.snapshot().state.floor, 1, 'stairs must stay sealed at ' + seconds);
 }

 state.collapseLeft = 300;
 game.setNow(10_000);
 game.nextFloor();
 assert.equal(game.snapshot().state.floor, 2);
 assert.equal(game.snapshot().state.hall?.index, 0, 'stairs deliver crawlers into shelter');
 assert.equal(game.arrivalRecapRemaining(), 300_000);
 assert.equal(game.recapFloor(), 1, 'destination TV carries the previous episode');
 game.leaveHall();
 assert.equal(game.snapshot().state.hall?.index, 0, 'exit is held before the recap ends');
 assert.ok(game.load(), 'descent saves the new floor');
 assert.equal(game.snapshot().state.floor, 2);
 assert.equal(game.snapshot().state.collapseLeft, 900);
 assert.equal(game.arrivalRecapRemaining(), 300_000, 'reload preserves the original deadline');
 game.setNow(309_999);
 assert.equal(game.arrivalRecapRemaining(), 1);
 game.setNow(310_000);
 assert.equal(game.arrivalRecapRemaining(), 0);
 assert.equal(game.recapFloor(), null);
 game.leaveHall();
 assert.equal(game.snapshot().state.hall, null, 'leaving after the recap does not require watching it');

});
