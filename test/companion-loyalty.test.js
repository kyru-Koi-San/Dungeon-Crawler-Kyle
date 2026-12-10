'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const startup = source.indexOf("if('serviceWorker' in navigator");
assert.ok(startup > 0, 'browser startup boundary');

function startCampaign() {
  const storage = new Map();
  const notices = [];
  const element = { getContext: () => ({}), setAttribute() {}, classList: { toggle() {} }, style: {} };
  const window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
  const context = {
    window, Image: class {}, clearInterval, performance: { now: () => 0 },
    document: { querySelector: () => element, addEventListener() {} },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    showNotice: message => notices.push(message)
  };
  const game = vm.runInNewContext(source.slice(0, startup) + `
    state = {...fresh(), floor: 3, chapter: 'mine', x: 2, y: 2};
    W = H = 8;
    tiles = Array.from({length: H}, () => Array(W).fill(1));
    seen = tiles.map(row => row.map(() => false));
    entities = [];
    render = renderFeed = caption = closeModal = () => {};
    notify = showNotice;
    return {allyDiscuss, allyMood, allyPersonality, allyReaction, animateTurn, crawlerProfile,
      load, recruitRival, recruitedCrawlers, writeCampaign, encounter: () => bossFight,
      encounterWith: enemy => {bossFight = {e: enemy};}};
  })()`, context);
  return { ...game, notices, storage, window };
}

function recruit(game, id, index) {
  const profile = { ...game.crawlerProfile(3, index), temper: 'friendly' };
  assert.equal(game.recruitRival({ id, profile, trust: 2 }), true);
  return game.recruitedCrawlers().at(-1);
}

test('20.02 personality changes loyalty from dialogue and retreat, and the history survives reload', async () => {
  const game = startCampaign();
  const loyalist = recruit(game, 'd', 1);
  const survivor = recruit(game, 'a', 2);
  assert.deepEqual([game.allyPersonality(loyalist), game.allyPersonality(survivor)], ['Loyalist', 'Survivor']);
  assert.deepEqual([loyalist.loyalty, survivor.loyalty], [65, 65]);

  assert.equal(game.allyDiscuss(loyalist, 'promise'), true);
  assert.equal(game.allyDiscuss(survivor, 'promise'), true);
  assert.equal(game.allyDiscuss(loyalist, 'promise'), false);
  assert.deepEqual([loyalist.loyalty, survivor.loyalty], [75, 68]);
  assert.equal(game.allyMood(loyalist), 'Devoted');

  game.encounterWith({ boss: false, atk: 2, name: 'Cage rat' });
  await game.animateTurn('retreat');
  assert.equal(game.encounter(), null);
  assert.deepEqual([loyalist.loyalty, survivor.loyalty], [73, 71]);
  assert.equal(game.allyMood(loyalist), 'Steady');
  assert.ok(game.storage.has('dck-final-save-v1'), 'retreat autosaves the change');

  assert.equal(game.load(), true);
  const [restoredLoyalist, restoredSurvivor] = game.recruitedCrawlers();
  assert.notEqual(restoredLoyalist, loyalist);
  assert.deepEqual([restoredLoyalist.loyalty, restoredSurvivor.loyalty], [73, 71]);
  assert.deepEqual([restoredLoyalist.personality, restoredSurvivor.personality], ['Loyalist', 'Survivor']);
  assert.equal(restoredLoyalist.relationshipHistory[0].delta, 10);
  assert.equal(restoredSurvivor.relationshipHistory[0].delta, 3);
  assert.equal(game.allyDiscuss(restoredLoyalist, 'listen'), false, 'reload cannot repeat the discussion');
});

test('20.02 injured companions warn at a loyalty threshold and guests cannot change discussion history', () => {
  const game = startCampaign();
  const ally = recruit(game, 'b', 3);
  assert.equal(game.allyPersonality(ally), 'Mercenary');
  ally.hp = 1;
  ally.loyalty = 46;
  game.allyReaction('descent');
  assert.equal(ally.loyalty, 36);
  assert.equal(game.allyMood(ally), 'Uneasy');
  assert.match(ally.lastConcern, /need treatment/);
  assert.deepEqual(game.notices, [ally.profile.name + ' · Uneasy']);

  game.window.DCKNet = { inRoom: true, isHost: false };
  assert.equal(game.allyDiscuss(ally, 'practical'), false);
  assert.equal(ally.loyalty, 36);
  assert.equal(ally.relationshipHistory, undefined);

  game.window.DCKNet.isHost = true;
  assert.equal(game.allyDiscuss(ally, 'practical'), true);
  assert.equal(ally.loyalty, 46);
  assert.equal(game.allyMood(ally), 'Steady');
});
