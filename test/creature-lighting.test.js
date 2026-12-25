'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');

function extract(start, end) {
  const from = source.indexOf(`function ${start}(`);
  const to = source.indexOf(`function ${end}(`, from + 1);
  assert.ok(from >= 0 && to > from);
  return source.slice(from, to);
}

function fixture() {
  const state = {x: 1, y: 4, chapter: 'mine', torchTurns: 0};
  const creatureFrameLights = [];
  const opaque = new Set();
  const calls = [];
  const ctx = Object.fromEntries(['save', 'restore', 'beginPath', 'rect', 'clip', 'ellipse', 'fill']
    .map(name => [name, (...args) => calls.push([name, ...args])]));
  const {creatureLightSample, paintCreatureShadow} = vm.runInNewContext(
    extract('wallFixtureReach', 'torchReaches') + extract('lightShade', 'paintFieldLighting') +
    extract('creatureLightSample', 'safeCreatureInterpolation') +
    '\n({creatureLightSample, paintCreatureShadow})',
    {state, creatureFrameLights, ctx, TILE: 32, visualX: null, visualY: null,
      ambientMotion: {matches: true}, sightOpaque: (x, y) => opaque.has(`${x},${y}`)},
  );
  return {state, creatureFrameLights, opaque, calls, creatureLightSample, paintCreatureShadow};
}

test('mob realism: a blocked fixture cannot outshine an unobstructed light', () => {
  const {creatureFrameLights, opaque, creatureLightSample} = fixture();
  creatureFrameLights.push({x: 3, y: 4, pulse: 1}, {x: 6, y: 4, pulse: .3});
  const open = creatureLightSample(5, 4, 0);
  assert.equal(open.dx, 1);
  opaque.add('4,4');
  const blocked = creatureLightSample(5, 4, 0);
  assert.equal(blocked.dx, -1);
  assert.ok(open.strength > blocked.strength && open.brightness > blocked.brightness);
  creatureFrameLights.pop();
  assert.equal(creatureLightSample(5, 4, 0).strength, 0);
});

test('mob realism: projected shadows point away from light within their own tile', () => {
  const {calls, paintCreatureShadow} = fixture();
  paintCreatureShadow(95, 65, 40, 50, {dx: 1, dy: 0, strength: .8});
  assert.deepEqual(calls.slice(0, 4), [['save'], ['beginPath'], ['rect', 64, 64, 32, 32], ['clip']]);
  const [projection, contact] = calls.filter(([name]) => name === 'ellipse');
  assert.deepEqual(projection.slice(1, 3), [103, 65]);
  assert.deepEqual(contact.slice(1, 3), [95, 65]);
  assert.deepEqual(calls.at(-1), ['restore']);
});

test('mob realism: neutral lighting retains the centered contact shadow', () => {
  const {state, creatureFrameLights, creatureLightSample, calls, paintCreatureShadow} = fixture();
  state.chapter = 'surface';
  creatureFrameLights.push({x: 6, y: 4, pulse: 1});
  const light = creatureLightSample(5, 4, 0);
  assert.equal(light.brightness, 1);
  assert.equal(light.strength, 0);
  paintCreatureShadow(80, 160, 40, 50, light);
  assert.deepEqual(calls.filter(([name]) => name === 'ellipse').map(ellipse => ellipse.slice(1, 3)), [[80, 160]]);
});
