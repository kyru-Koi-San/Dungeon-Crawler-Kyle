'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const start = source.indexOf('const seattleDamageArt =');
const end = source.indexOf('function surfaceTile(', start);
assert.ok(start >= 0 && end > start);

function renderer() {
 const draws = [];
 const brush = Object.fromEntries(
  ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'save',
   'clip', 'restore', 'translate', 'rotate'].map(method => [method, () => {}])
 );
 const context = {
  W: 44, TILE: 32,
  ctx: {drawImage: (...args) => draws.push(args)},
  document: {createElement: () => ({getContext: () => brush})}
 };
 const paint = vm.runInNewContext(source.slice(start, end) + 'paintSeattleDamage', context);
 return {paint, draws, context};
}

test('01.04 draws Seattle damage when only the middle of a storefront or street fault is visible', () => {
 const {paint, draws} = renderer();
 paint((x, y) => (x === 12 && y === 2) || (x === 12 && y === 11));

 assert.deepEqual(draws.map(([, x, y]) => [x, y]), [[9 * 32, 2 * 32], [9 * 32, 11 * 32]]);
 assert.ok(draws.every(([art]) => art.width === 224 && art.height === 64));
 assert.notEqual(draws[0][0], draws[1][0]);
});

test('01.04 draws a partially visible overturned car once and skips offscreen and legacy scenes', () => {
 const {paint, draws, context} = renderer();
 paint((x, y) => x === 8 && y === 6);
 assert.equal(draws.length, 1);
 assert.deepEqual(draws[0].slice(1), [7 * 32, 6 * 32]);
 assert.equal(draws[0][0].width, 64);

 paint(() => false);
 context.W = 24;
 paint(() => true);
 assert.equal(draws.length, 1);
});
