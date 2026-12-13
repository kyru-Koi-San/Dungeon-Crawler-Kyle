'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const startup = source.indexOf("if('serviceWorker' in navigator");
assert.ok(startup > 0, 'browser startup boundary');

function run() {
  const rolls = [];
  const math = Object.create(Math);
  math.random = () => rolls.shift() ?? 0.99;
  const element = { getContext: () => ({}), classList: { contains: () => true } };
  let saved;
  const window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
  const context = {
    Math: math, window, Image: class {}, performance: { now: () => 0 },
    document: { querySelector: () => element, addEventListener() {} },
    localStorage: { getItem: () => saved, setItem: (_key, value) => { saved = value; } }
  };
  const api = vm.runInNewContext(source.slice(0, startup) + `
    state = {...fresh(), floor: 3, chapter: 'mine', x: 2, y: 2, patrolFloor: 3};
    W = H = 20;
    tiles = Array.from({length: H}, (_, y) => Array.from({length: W}, (_, x) =>
      x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 2 : 1));
    seen = tiles.map(row => row.map(() => false));
    entities = [];
    render = () => {};
    return {floorEnemy, enemyTick, writeCampaign, load, encounter: () => bossFight,
      entities: () => entities, kills: () => campaignRecord().kills, crawler: () => state};
  })()`, context);
  return { ...api, rolls, window };
}

function addMob(game, index, x, y, hp) {
  const mob = game.floorEnemy(3, index, x, y);
  Object.assign(mob, { hp, max: hp, atk: 20, armor: 2 });
  game.entities().push(mob);
  return mob;
}

test('06.09 nearby rival mobs can posture and trade damage without involving the crawler', () => {
  const game = run();
  const hunter = addMob(game, 2, 9, 8, 20);
  const rival = addMob(game, 1, 10, 8, 20);
  const isolated = addMob(game, 2, 15, 14, 20);
  assert.equal(hunter.sprite, 'dingo');
  assert.equal(rival.sprite, 'sewer-rat');
  const health = game.crawler().hp;

  game.rolls.push(0, 0);
  game.enemyTick(1.5);
  assert.deepEqual([hunter.hp, rival.hp, isolated.hp], [20, 20, 20]);
  game.rolls.length = 0;

  game.rolls.push(0, 0.5);
  game.enemyTick(1.5);
  assert.deepEqual([hunter.hp, rival.hp, isolated.hp], [13, 13, 20]);
  assert.equal(game.crawler().hp, health);
  assert.equal(game.encounter(), null);
  assert.equal(game.kills(), 0);
});

test('06.09 the host resolves lethal skirmishes once and the resulting corpses survive reload', () => {
  const game = run();
  const hunter = addMob(game, 2, 9, 8, 7);
  const rival = addMob(game, 1, 10, 8, 7);
  game.rolls.push(0, 0.5);
  game.window.DCKNet = { inRoom: true, isHost: false };
  game.enemyTick(1.5);
  assert.deepEqual([hunter.hp, rival.hp], [7, 7]);
  assert.deepEqual(game.rolls, [0, 0.5]);

  game.window.DCKNet.isHost = true;
  game.enemyTick(1.5);
  assert.deepEqual([hunter.hp, rival.hp], [0, 0]);
  for (const mob of [hunter, rival]) {
    assert.equal(mob.alive, false);
    assert.ok(mob.contents.length > 0);
  }
  assert.equal(game.kills(), 0);
  const contents = JSON.stringify([hunter.contents, rival.contents]);

  game.writeCampaign();
  assert.equal(game.load(), true);
  game.enemyTick(1.5);
  const restored = game.entities().filter(mob => mob.y === 8 && (mob.x === 9 || mob.x === 10));
  assert.equal(restored.length, 2);
  assert.ok(restored.every(mob => mob.hp === 0 && mob.alive === false));
  assert.equal(JSON.stringify(restored.map(mob => mob.contents)), contents);
  assert.equal(game.kills(), 0);
});
