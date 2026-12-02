'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('./engine');

test('stairs accept exactly five minutes and reject pre-window and expired timers', () => {
 const game = engine();
 game.setup(1);
 game.generate();
 const {state, tiles} = game.snapshot();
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
 game.nextFloor();
 assert.equal(game.snapshot().state.floor, 2);
 assert.ok(game.load(), 'descent saves the new floor');
 assert.equal(game.snapshot().state.floor, 2);
 assert.equal(game.snapshot().state.collapseLeft, 900);
});
