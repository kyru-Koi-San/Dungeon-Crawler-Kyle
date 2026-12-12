'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');

const game = fs.readFileSync('game.js', 'utf8');
const start = game.indexOf('function tick(ts)');
const end = game.indexOf("if('serviceWorker' in navigator", start);
assert.ok(start >= 0 && end > start);

test('24.02 publishes the completed party step once when an award pauses the tick', () => {
  const packets = [];
  const noop = () => {};
  const state = {chapter: 'mine', floor: 3, x: 5, y: 5, hp: 20, maxHp: 20};
  const context = {
    state, document: {hidden: false},
    window: {DCKNet: {inRoom: true, sendState: ({x, y}) => packets.push([x, y])}},
    localStorage: {getItem: () => null}, pauseStarted: null, bossFight: null,
    activeLoot: null, remoteLoot: null, last: 270,
    step: {x: 5, y: 5, nx: 6, ny: 5, start: 0, duration: 275},
    RUN_MS: 160, visualX: 5, visualY: 5, joyX: 0, joyY: 0, keys: {}, stickPointer: null,
    entities: [], worldClock: 0, attackCooldown: 0, particles: [],
    autosaveElapsed: 0, netSyncClock: 0.08,
    updateArrivalRecap: noop, collapseTick: noop, updateStamina: () => false,
    movementVector: () => [0, 0], partyGuest: () => true,
    gearLook: () => ({}), oddEquipmentFlags: () => ({}), prepared: () => [],
    render: noop, draw: noop, requestAnimationFrame: noop,
    finishStep(x, y) {
      Object.assign(state, {x, y});
      context.pauseStarted = 280;
    }
  };
  const tick = vm.runInNewContext(game.slice(start, end) + '\n tick', context);
  tick(280);
  assert.equal(state.x, 6);
  assert.equal(context.pauseStarted, 280);
  assert.deepEqual(packets, [[6, 5]]);
  tick(330);
  tick(380);
  assert.deepEqual(packets, [[6, 5]], 'paused frames send no additional packets');

  context.pauseStarted = null;
  for (let ts = 420; ts <= 540; ts += 40) tick(ts);
  assert.deepEqual(packets, [[6, 5]], 'resuming restores the ordinary update cadence');
  tick(580);
  assert.deepEqual(packets, [[6, 5], [6, 5]]);
});
