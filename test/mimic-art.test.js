'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const cacheStart = source.indexOf('function cachedArt(');
const cacheEnd = source.indexOf('\n', source.indexOf('function retainArt(', cacheStart));
const artStart = source.indexOf('function realisticMimicArt(');
const artEnd = source.indexOf('function customEnemy(', artStart);
assert.ok(cacheStart >= 0 && cacheEnd > cacheStart && artStart >= 0 && artEnd > artStart);

function renderer() {
  const state = {floor: 5};
  const cache = new Map();
  const mimic = {sprite: 'mimic'};
  const document = {createElement(tag) {
    assert.equal(tag, 'canvas');
    const operations = [];
    const context = {
      fillRect(...rect) { operations.push(['rect', this.fillStyle, ...rect]); },
      beginPath() { operations.push(['begin']); },
      moveTo(x, y) { operations.push(['move', x, y]); },
      lineTo(x, y) { operations.push(['line', x, y]); },
      closePath() { operations.push(['close']); },
      fill() { operations.push(['fill', this.fillStyle]); },
      stroke() { operations.push(['stroke', this.strokeStyle, this.lineWidth]); },
    };
    return {operations, getContext: () => context};
  }};
  const art = vm.runInNewContext(
    `${source.slice(cacheStart, cacheEnd)}\n${source.slice(artStart, artEnd)}\nrealisticMimicArt`,
    {state, document, customEnemyArt: cache},
  );
  return {state, cache, draw: (frame, reveal) => art(mimic, frame, reveal)};
}

test('mob realism: a closed mimic conceals limbs and teeth at every phase', () => {
  const {draw} = renderer();
  const closed = draw(0, false);
  assert.deepEqual([closed.width, closed.height], [96, 96]);
  for (let phase = 0; phase < 12; phase++) {
    assert.deepEqual(draw(phase, false).operations, closed.operations);
    const revealed = draw(phase, true).operations;
    assert.ok(revealed.some(([op, color]) => op === 'stroke' && color === '#ad8180'));
    assert.ok(revealed.some(([op, color]) => op === 'fill' && color === '#d8c8a7'));
  }
  assert.ok(closed.operations.every(([op, color]) => op !== 'stroke' && color !== '#d8c8a7'));
});

test('mob realism: mimic reveal cycles, wraps, and uses floor-specific palettes', () => {
  const {draw, state} = renderer();
  const archive = draw(0, true);
  assert.notDeepEqual(draw(3, true).operations, draw(9, true).operations);
  assert.equal(draw(12, true), archive);
  assert.equal(draw(-1, true), draw(11, true));
  for (const [floor, wood] of [[5, '#75604a'], [12, '#594033'], [17, '#514940']]) {
    state.floor = floor;
    assert.ok(draw(0, true).operations.some(([op, color]) => op === 'fill' && color === wood));
  }
  state.floor = 5;
  assert.equal(draw(0, true), archive);
});

test('mob realism: mimic art evicts the least recently used canvas at its cache limit', () => {
  const {draw, state, cache} = renderer();
  state.floor = 5;
  const retained = draw(0, false);
  const oldest = draw(0, true);
  for (const floor of [5, 6, 7, 8]) {
    state.floor = floor;
    for (let phase = 0; phase < 12; phase++) {
      draw(phase, false);
      draw(phase, true);
    }
  }
  assert.equal(cache.size, 96);
  state.floor = 5;
  assert.equal(draw(0, false), retained);
  state.floor = 12;
  draw(0, false);
  assert.equal(cache.size, 96);
  state.floor = 5;
  assert.equal(draw(0, false), retained);
  assert.notEqual(draw(0, true), oldest);
});
