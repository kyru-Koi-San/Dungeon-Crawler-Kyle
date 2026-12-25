'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const start = source.indexOf('function creatureAttackFx(');
const end = source.indexOf('\nfunction ', start + 12);
assert.ok(start >= 0 && end > start, 'creatureAttackFx must remain a named, testable renderer helper');
const creatureAttackFx = vm.runInNewContext(source.slice(start, end) + '; creatureAttackFx');

const expected = [
  ['grub', 'poison', 'surge'],
  ['ink-ooze', 'poison', 'surge'],
  ['mimic', 'poison', 'surge'],
  ['hound', 'slash', 'lunge'],
  ['dingo', 'slash', 'lunge'],
  ['jackal', 'slash', 'lunge'],
  ['hyena', 'slash', 'lunge'],
  ['spider', 'slash', 'lunge'],
  ['scorpion', 'slash', 'lunge'],
  ['stalker', 'slash', 'lunge'],
  ['rat', 'slash', 'lunge'],
  ['toad', 'slash', 'lunge'],
  ['salamander', 'slash', 'lunge'],
  ['mite', 'slash', 'lunge'],
  ['crab', 'slash', 'lunge'],
  ['moth', 'vortex', 'swoop'],
  ['bat', 'vortex', 'swoop'],
  ['wraith', 'vortex', 'swoop'],
  ['shaman', 'lightning', 'cast'],
  ['leprechaun', 'lightning', 'cast'],
  ['drone', 'lightning', 'cast'],
  ['golem', 'impact', 'slam'],
  ['champion', 'impact', 'slam'],
  ['automaton', 'impact', 'slam'],
];

test('mob realism: every tracked species family receives a deliberate attack presentation profile', () => {
  for (const [sprite, kind, motion] of expected) {
    const actual = creatureAttackFx({ sprite }, 'UNCLASSIFIED');
    assert.equal(actual.kind, kind, sprite + ' effect family');
    assert.equal(actual.motion, motion, sprite + ' movement profile');
    assert.equal(actual.target, 'hero', sprite + ' target');
    assert.match(actual.color, /^#[0-9a-f]{6}$/i, sprite + ' authored effect color');
  }
});

test('intent-specific attacks override species defaults with readable action cues', () => {
  const cases = [
    ['SPIT', 'grub', 'poison', 'cast'],
    ['HEAVY SWING', 'rat', 'impact', 'slam'],
    ['BODY CHARGE', 'golem', 'impact', 'lunge'],
    ['SHELL RAM', 'beetle', 'impact', 'lunge'],
    ['QUICK BITE', 'wraith', 'slash', 'lunge'],
    ['SCUTTLE STRIKE', 'spider', 'slash', 'lunge'],
    ['LUNGING BITE', 'eel', 'slash', 'lunge'],
    ['BODY CHARGE', 'beetle', 'impact', 'lunge'],
    ['MIMIC REVEAL', 'mimic', 'poison', 'surge'],
    ['VENOM BITE', 'scorpion', 'poison', 'lunge'],
    ['SICKENING MIST', 'leprechaun', 'poison', 'cast'],
    ['MANA DRAIN', 'drone', 'lightning', 'cast'],
    ['SOUL SIPHON', 'wraith', 'vortex', 'cast'],
    ['AIMED SHOT', 'goblin', 'arrow', 'shot'],
    ['DEFENSIVE STANCE', 'champion', 'shield', 'brace'],
  ];
  for (const [intent, sprite, kind, motion] of cases) {
    const actual = creatureAttackFx({ sprite }, intent);
    assert.equal(actual.kind, kind, intent + ' effect family');
    assert.equal(actual.motion, motion, intent + ' motion');
  }
  assert.equal(creatureAttackFx({ sprite: 'drone' }, 'MANA DRAIN').color, '#a9a1ef');
  assert.equal(creatureAttackFx({ sprite: 'shaman' }, 'MANA DRAIN').kind, 'vortex');
});

test('guardian and unknown creature fallbacks remain legible and target the player', () => {
  assert.deepEqual(
    JSON.parse(JSON.stringify(creatureAttackFx({ boss: true }, 'UNCLASSIFIED'))),
    { kind: 'impact', color: '#e1b281', target: 'hero', motion: 'slam' }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(creatureAttackFx({ sprite: 'unlisted' }, 'UNCLASSIFIED'))),
    { kind: 'burst', color: '#d5b18c', target: 'hero', motion: 'slam' }
  );
});
