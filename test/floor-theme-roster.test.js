'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const engine = require('./engine');

test('each of the 18 floor rosters includes a species unique to that floor', () => {
 const {floorEnemy} = engine();
 const rosters = Array.from({length: 18}, (_, index) => {
  const floor = index + 1;
  // Four entries on most floors, seven weighted slots on the starting floor.
  const slots = floor === 1 ? 7 : 4;
  return new Set(Array.from({length: slots}, (_, slot) => floorEnemy(floor, slot, 0, 0).sprite));
 });
 for (const [index, roster] of rosters.entries()) {
  assert.ok([...roster].some(sprite =>
   rosters.every((other, floor) => floor === index || !other.has(sprite))),
  `Floor ${index + 1} has a distinct creature species`);
 }
});

test('all 18 biomes paint distinct floor and wall palettes', () => {
 const source = fs.readFileSync('game.js', 'utf8');
 const start = source.indexOf('const terrainCache=new Map();');
 const end = source.indexOf('const fieldLightCache=new Map();', start);
 assert.ok(start >= 0 && end > start, 'terrain renderer boundaries');
 const document = {
  createElement(tag) {
   assert.equal(tag, 'canvas');
   const fills = [];
   const context = {
    fillRect(x, y, width, height) { fills.push([this.fillStyle, x, y, width, height]); },
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}
   };
   return {fills, getContext: () => context};
  }
 };
 // Hold incidental wear constant so the biome palette must account for the difference.
 const terrainArt = vm.runInNewContext(source.slice(start, end) + '\nterrainArt', {
  document, rng: () => () => 0.5
 });
 for (const wall of [false, true]) {
  const palettes = new Set();
  for (let biome = 0; biome < 18; biome++) {
   const tile = terrainArt(biome, 1, wall);
   const baseFills = tile.fills.slice(0, 2);
   assert.equal(baseFills.length, 2, `Floor ${biome + 1} paints a base palette`);
   const signature = JSON.stringify(baseFills.map(([color]) => color));
   assert.ok(!palettes.has(signature), `Floor ${biome + 1} has a distinct ${wall ? 'wall' : 'floor'} palette`);
   palettes.add(signature);
  }
 }
});
