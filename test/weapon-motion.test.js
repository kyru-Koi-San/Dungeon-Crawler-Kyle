'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const start = source.indexOf('function smoothPhase(');
const end = source.indexOf('let allyTrail=', start);
assert.ok(start >= 0 && end > start);

function renderStrike(weapon, action, reduced = false) {
  const frames = [];
  const battle = {};
  let frame;
  let hand;
  let angle;
  let depth = 0;
  const canvas = {
    clearRect() {},
    save() { depth++; },
    restore() { depth--; },
    translate(x, y) { hand = [x, y]; },
    rotate(radians) { angle = radians; },
    beginPath() {}, moveTo() {},
    lineTo() {}, stroke() {}, arc() {}, fillRect() {},
  };
  const stage = {
    isConnected: true,
    querySelector(selector) {
      assert.equal(selector, '.strike-pose');
      return {getContext: () => canvas};
    },
  };
  const {playDuelStrike, crawlerStrikeTiming} = vm.runInNewContext(
    source.slice(start, end) + ';({playDuelStrike,crawlerStrikeTiming})', {
      gearLook: () => ({weapon}),
      window: {matchMedia: () => ({matches: reduced})},
      state: {character: {skin: 2}}, skinTones: ['', '', '#997555'],
      bossFight: battle,
      crawlerPose(_dir, _frame, _character, look) {
        assert.equal(look.weapon, null, 'the body pose must not draw a second weapon');
        return {};
      },
      drawCrawlerSlice() {},
      strikeWeaponArt(_ctx, drawnWeapon, extension, drawnAction) {
        frame.push({weapon: drawnWeapon, extension, action: drawnAction, hand, angle});
      },
      battleFrames(duration, paint, valid) {
        assert.ok(valid());
        assert.equal(duration, reduced ? 1 : crawlerStrikeTiming(weapon, action).duration);
        const contact = crawlerStrikeTiming(weapon, action).contact;
        for (const progress of reduced ? [1] : [0, contact, 1]) {
          frame = [];
          paint(progress);
          assert.equal(depth, 0, 'canvas state must be restored after each frame');
          frames.push(frame);
        }
        stage.isConnected = false;
        assert.equal(valid(), false, 'detaching the fight stage must stop further animation');
      },
    },
  );
  playDuelStrike(stage, battle, action);
  for (const frame of frames) {
    assert.equal(frame.length, 1);
    assert.equal(frame[0].weapon, weapon);
    assert.equal(frame[0].action, action);
  }
  return frames.map(([pose]) => pose);
}

test('05.04 melee animations send the selected weapon and attack to the strike painter in each phase', () => {
  for (const [weapon, actions] of [
    ['knife', ['stab', 'cut']], ['sword', ['slash', 'thrust']],
    ['hammer', ['smash', 'overhead']], ['staff', ['staffstrike', 'staffsweep']],
  ]) for (const action of actions) {
    const [start, contact, end] = renderStrike(weapon, action);
    assert.equal(start.extension, 0);
    assert.ok(contact.extension > 0, `${weapon} ${action} must extend at contact`);
    assert.notDeepEqual(start.hand, contact.hand);
    assert.equal(end.extension, 0);
  }
  const [, smash] = renderStrike('hammer', 'smash');
  const [, overhead] = renderStrike('hammer', 'overhead');
  assert.ok(overhead.angle > smash.angle, 'overhead and smash must have different contact angles');
});

test('05.04 reduced motion paints one readable contact pose for a light and heavy weapon', () => {
  for (const [weapon, action] of [['knife', 'stab'], ['hammer', 'overhead']]) {
    const [, contact] = renderStrike(weapon, action);
    assert.deepEqual(renderStrike(weapon, action, true), [contact]);
  }
});
