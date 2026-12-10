'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const startup = source.indexOf("if('serviceWorker' in navigator");
assert.ok(startup > 0, 'browser startup boundary');

function startCampaign() {
  const storage = new Map();
  const element = { getContext: () => ({}) };
  let dialog;
  const context = {
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    document: { querySelector: () => element, addEventListener() {} },
    crypto: { randomUUID }, Image: class {}, performance: { now: () => 0 },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    present: (name, line, _profile, choices) => { dialog = { name, line, choices }; },
    dismiss: () => { dialog = undefined; }
  };
  const game = vm.runInNewContext(source.slice(0, startup) + `
    state = {...fresh(), floor: 3, chapter: 'mine', x: 2, y: 2, gold: 30, rivals: []};
    W = H = 8;
    tiles = Array.from({length: H}, () => Array(W).fill(1));
    seen = tiles.map(row => row.map(() => false));
    entities = [];
    dialogueFrame = present;
    modalOpen = () => false;
    closeModal = dismiss;
    render = renderFeed = notify = syncGuardianHud = bossScreen = () => {};
    return {crawlerProfile, rivalEncounter, load, quantity, recruitedCrawlers,
      state: () => state, encounter: () => bossFight};
  })()`, context);
  return {
    ...game,
    dialogue: () => dialog,
    rival(temper, trust = 0) {
      const index = game.state().rivals.length;
      const npc = { id: 'rival-' + index, x: 3, y: 2, trust,
        profile: { ...game.crawlerProfile(3, index), temper } };
      game.state().rivals.push(npc);
      game.rivalEncounter(npc);
      return npc;
    },
    choice(label) {
      assert.ok(dialog, 'rival dialogue opened');
      const choice = dialog.choices.find(option => option.label === label);
      assert.ok(choice, label);
      return choice;
    }
  };
}

test('14.03 friendly crawlers accept invitations after trust builds and wary crawlers give a tip once', () => {
  const game = startCampaign();
  const friendly = game.rival('friendly');
  assert.match(game.dialogue().line, /trying to survive/);
  assert.equal(game.choice('Invite into your party').disabled, true);
  game.choice('Offer 15 gold').run();
  assert.deepEqual([friendly.trust, game.state().gold, game.quantity('tonic')], [2, 15, 1]);
  game.rivalEncounter(friendly);
  assert.equal(game.choice('Invite into your party').disabled, false);
  game.choice('Invite into your party').run();
  assert.equal(game.recruitedCrawlers()[0].id, friendly.id);

  const wary = game.rival('wary');
  assert.match(game.dialogue().line, /Information costs trust/);
  game.choice('Ask about the floor').run();
  assert.equal(wary.trust, 1);
  game.choice('Return to conversation').run();
  game.choice('Ask about the floor').run();
  assert.equal(wary.trust, 1);
  assert.equal(game.encounter(), null);
});

test('14.03 hostile crawlers initiate combat and a deceptive crawler’s betrayal survives reload', () => {
  const hostileGame = startCampaign();
  const hostile = hostileGame.rival('hostile');
  assert.match(hostileGame.dialogue().line, /Hand over your supplies/);
  assert.equal(hostileGame.choice('Invite into your party').disabled, true);
  hostileGame.choice('Defend yourself').run();
  assert.equal(hostileGame.encounter().e.hostileCrawler, true);
  assert.equal(hostileGame.encounter().e.name, hostile.profile.name);

  const game = startCampaign();
  const deceptive = game.rival('deceptive');
  assert.match(game.dialogue().line, /I know a shortcut/);
  game.choice('Offer 15 gold').run();
  assert.equal(game.state().gold, 15);
  assert.equal(game.quantity('tonic'), 0);
  assert.equal(deceptive.betrayed, true);
  assert.equal(game.encounter().e.hostileCrawler, true);

  assert.equal(game.load(), true);
  assert.equal(game.state().gold, 15);
  assert.equal(game.state().rivals[0].betrayed, true);
  assert.equal(game.state().betrayalHistory.length, 1);
  assert.equal(game.state().betrayalHistory[0].loss, 15);
  assert.equal(game.encounter().e.name, deceptive.profile.name);
  game.rivalEncounter(game.state().rivals[0]);
  assert.equal(game.dialogue(), undefined, 'the spent encounter cannot reopen its gift dialogue');
});
