'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
function section(start, end) {
 const from = source.indexOf(start);
 const to = source.indexOf(end, from);
 assert.ok(from >= 0 && to > from, start);
 return source.slice(from, to);
}

const api = vm.runInNewContext(
 section('const creatureDimensions=', '// A small shared cache') +
 section('function duelCreatureBounds(', 'const earlyCreatureDeathStyles=') +
 section('function enemySprite(', '\n') +
 '\n({creatureDimensions, creatureRenderSize, sizeDuelCreature})',
 {state: {floor: 3}, entities: []}
);

test('06.01 mob realism: species retain distinct silhouettes across seed and early-floor scale', () => {
 const species = Object.entries(api.creatureDimensions);
 assert.ok(species.length >= 35);
 for (const [sprite, [width, height]] of species) {
  const neutral = api.creatureRenderSize({sprite, appearanceSeed: 2});
  assert.equal(neutral.w, width, sprite);
  assert.equal(neutral.h, height, sprite);
  for (let appearanceSeed = 0; appearanceSeed < 5; appearanceSeed++) {
   const normal = api.creatureRenderSize({sprite, appearanceSeed});
   const early = api.creatureRenderSize({sprite, appearanceSeed, small: true});
   assert.ok(early.w >= 15 && early.w <= normal.w, sprite);
   assert.ok(early.h >= 12 && early.h <= normal.h, sprite);
  }
 }
 const rat = api.creatureRenderSize({sprite: 'sewer-rat', appearanceSeed: 4});
 const dingo = api.creatureRenderSize({sprite: 'dingo', appearanceSeed: 0, small: true});
 const champion = api.creatureRenderSize({sprite: 'bone-champion', appearanceSeed: 0, small: true});
 assert.ok(dingo.w > rat.w && dingo.h > rat.h);
 assert.ok(champion.h > dingo.h);
});

test('06.01 mob realism: duel slots preserve relative size and fit the stage', () => {
 for (const [group, extra] of [[false, false], [true, false], [true, true]]) {
  const sized = sprite => {
   const img = {style: {}, parentElement: {style: {}}};
   api.sizeDuelCreature(img, {sprite, appearanceSeed: 2}, group, extra);
   const style = extra ? img.style : img.parentElement.style;
   assert.equal(img.style.objectPosition, 'bottom');
   if (extra) assert.equal(style.flexShrink, '0');
   const w = Number.parseFloat(style.width);
   const h = Number.parseFloat(style.height);
   const r = extra ? 0 : Number.parseFloat(style.right);
   assert.ok(w > 0 && h > 0 && h <= 80 && r >= 0 && w + r <= 100, sprite);
   return {w, h};
  };
  const rat = sized('sewer-rat');
  const dingo = sized('dingo');
  const golem = sized('judgment-golem');
  assert.ok(dingo.w > rat.w && dingo.h > rat.h);
  assert.ok(golem.h > dingo.h);
 }
});
