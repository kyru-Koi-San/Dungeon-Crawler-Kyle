'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const startup = source.indexOf("if('serviceWorker' in navigator");
assert.ok(startup > 0, 'browser startup boundary');

function setup(floor) {
  const storage = new Map();
  const window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
  const element = { getContext: () => ({}) };
  const context = {
    window, Image: class {}, crypto: { randomUUID }, performance: { now: () => 0 },
    document: { querySelector: () => element, addEventListener() {} },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }
  };
  const game = vm.runInNewContext(source.slice(0, startup) + `
    W = H = 22;
    state = {...fresh(), floor: startFloor, chapter: 'mine', x: 10, y: 10};
    tiles = Array.from({length: H}, () => Array(W).fill(1));
    seen = tiles.map(row => row.map(() => false));
    entities = [];
    modalOpen = () => false;
    render = feed = notify = bossScreen = syncGuardianHud = closeModal = () => {};
    return {beginBoss,bossTurn,floorEnemy,load,writeCampaign,
      battle: () => bossFight, state: () => state,
      allies: () => Array.from(encounterAllies(bossFight), e => e.name),
      add: e => entities.push(e), wall: (x, y) => {tiles[y][x] = 2;}};
  })()`, { ...context, startFloor: floor });
  return {
    ...game, window,
    enemy(name, x, y, flags = {}) {
      const enemy = { ...game.floorEnemy(floor, 0, x, y), name, ...flags };
      game.add(enemy);
      return enemy;
    }
  };
}

test('05.10 reinforcement recruitment respects range, walls, sanctuaries and excluded enemies', () => {
  const game = setup(9);
  const leader = game.enemy('Lead crawler threat', 10, 11);
  game.wall(9, 10);
  game.state().sanctuaries = [{ room: { x: 10, y: 7, w: 1, h: 1 } }];
  game.enemy('Behind masonry', 8, 10);
  game.enemy('In sanctuary', 10, 7);
  game.enemy('Out of range', 10, 18);
  game.enemy('Passive grub', 11, 10, { passiveGrub: true });
  game.enemy('Guardian', 12, 10, { boss: true });
  game.enemy('Courier ambush', 13, 10, { courierAmbush: true });
  game.enemy('Visible reinforcement', 10, 12);
  game.beginBoss(leader);
  assert.deepEqual(Array.from(game.allies()), ['Visible reinforcement']);
});

test('05.10 floor caps and recruitment turns hold and a surviving foe takes over after reload', () => {
  for (const [floor, cap] of [[1, 0], [3, 1], [9, 2], [15, 3]]) {
    const game = setup(floor);
    const leader = game.enemy('Leader', 10, 11, { hp: 1, armor: 0, xp: 0 });
    const reinforcements = [[11, 10], [10, 12], [12, 10], [11, 11]].map(([x, y], n) =>
      game.enemy('Reinforcement ' + n, x, y));
    const names = reinforcements.map(e => e.name);
    game.beginBoss(leader);
    assert.deepEqual(Array.from(game.allies()), names.slice(0, cap), 'floor ' + floor);
    assert.deepEqual(Array.from(game.allies()), names.slice(0, cap), 'same turn cannot recruit again');
    if (cap === 0) continue;

    reinforcements[0].alive = false;
    reinforcements[0].hp = 0;
    game.battle().turn = 2;
    assert.deepEqual(Array.from(game.allies()), names.slice(1, cap));
    game.battle().turn = 3;
    assert.deepEqual(Array.from(game.allies()), names.slice(1, cap + 1));

    game.writeCampaign();
    assert.equal(game.load(), true);
    assert.deepEqual(Array.from(game.allies()), names.slice(1, cap + 1));
    game.bossTurn('attack', 50);
    assert.equal(game.battle().e.name, names[1]);
    assert.equal(game.battle().turn, 4);
    assert.deepEqual(Array.from(game.allies()), names.slice(2, cap + 1));
  }
});

test('05.10 a party guest does not independently recruit nearby enemies', () => {
  const game = setup(9);
  const leader = game.enemy('Leader', 10, 11);
  game.enemy('Nearby enemy', 11, 10);
  game.beginBoss(leader);
  game.window.DCKNet = { inRoom: true, isHost: false };
  assert.deepEqual(Array.from(game.allies()), []);
  assert.equal(game.battle().recruitTurn, undefined);
  game.window.DCKNet = undefined;
  assert.deepEqual(Array.from(game.allies()), ['Nearby enemy']);
});
