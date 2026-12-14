'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');

function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + 1);
  assert.ok(from >= 0 && to > from);
  return source.slice(from, to);
}

function renderFixture() {
  const marks = [];
  const stack = [];
  const ambientMotion = {matches: false};
  const ctx = {
    globalAlpha: 1,
    fillStyle: '#fff',
    save() { stack.push([this.globalAlpha, this.fillStyle]); },
    restore() { [this.globalAlpha, this.fillStyle] = stack.pop(); },
    fillRect(x, y, width, height) {
      marks.push({x, y, width, height, color: this.fillStyle, alpha: this.globalAlpha});
    },
  };
  const {drawCreatureInjury} = vm.runInNewContext(
    section('function enemySprite(', 'const enemyMotion=') +
    section('function creatureInjuryProfile(', 'function creatureLightSample(') +
    '\n({drawCreatureInjury})',
    {ctx, ambientMotion},
  );
  return {draw(sprite, hp, age, reduced = false, max = 100) {
    marks.length = 0;
    ambientMotion.matches = reduced;
    drawCreatureInjury({sprite, hp, max, x: 7}, 40, 48, age);
    assert.equal(stack.length, 0);
    assert.equal(ctx.fillStyle, '#fff');
    assert.equal(ctx.globalAlpha, 1);
    return marks.slice();
  }};
}

test('mob realism: wounds gain one mark at each health threshold', () => {
  const {draw} = renderFixture();
  for (const [hp, count] of [[100, 0], [76, 0], [75, 1], [51, 1], [50, 2], [26, 2], [25, 3], [1, 3]]) {
    const marks = draw('goblin', hp, 260);
    assert.equal(marks.length, count * 3, `health ${hp}%`);
    assert.equal(marks.filter(mark => mark.color === '#c77965').length, count);
  }
  assert.deepEqual(draw('goblin', NaN, 260), []);
  assert.deepEqual(draw('goblin', 0, 260, false, 0), []);
});

test('mob realism: flesh, machinery, bone, spirits, ooze and shells retain distinct wound palettes', () => {
  const {draw} = renderFixture();
  const highlights = ['goblin', 'signal-drone', 'skeleton', 'wraith', 'flood-grub', 'spider']
    .map(sprite => draw(sprite, 40, 260).filter(mark => mark.height === 1).map(mark => mark.color));
  assert.ok(highlights.every(pair => pair.length === 2 && pair[0] === pair[1]));
  assert.equal(new Set(highlights.map(([color]) => color)).size, 6);
});

test('mob realism: hit particles fade and reduced motion retains only static wounds', () => {
  const {draw} = renderFixture();
  const settled = draw('wraith', 40, 260);
  const fresh = draw('wraith', 40, 0);
  const fading = draw('wraith', 40, 130);
  assert.equal(fresh.length, settled.length + 5);
  assert.deepEqual(fresh.slice(5), settled);
  assert.deepEqual(fading.slice(5), settled);
  assert.ok(fresh.slice(0, 5).every(mark => mark.alpha === .85));
  assert.ok(fading.slice(0, 5).every(mark => mark.alpha === .425));
  assert.deepEqual(draw('wraith', 40, 0, true), settled);
  assert.deepEqual(draw('wraith', 40, -1), settled);
});
