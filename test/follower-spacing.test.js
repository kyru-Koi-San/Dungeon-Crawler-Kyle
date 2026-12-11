'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
function sourceBetween(first, next) {
  const start = source.indexOf(first);
  const end = source.indexOf(next, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}

function fixture() {
  const positions = [];
  const state = {floor: 2, chapter: 'mine', x: 4, y: 4, facing: 'right', pet: {}};
  const crawler = {hp: 10, maxHp: 10, profile: {}};
  const context = {
    state, entities: [], tiles: [], step: null, TILE: 32,
    hallWalkable: (x, y) => x >= 1 && y >= 1,
    solid: (x, y) => x < 1 || y < 1,
    sanctuaryAt: () => null, orphanedPet: () => false,
    recruitedCrawlers: () => [crawler], allyCaptive: () => false,
    fieldSight: () => true, companionVisualState: () => 'ready',
    ambientMotion: {matches: false}, crawlerPose: () => ({}), allyLook: () => ({}),
    ctx: {
      save() {}, restore() {}, scale() {}, fillRect() {}, drawImage() {},
      translate(x, y) { positions.push([(x - 16) / 32, (y - 27) / 32]); }
    }
  };
  const api = vm.runInNewContext(
    sourceBetween('function petTrailScene(', 'function drawAnimal(') +
    sourceBetween('let allyTrail=[]', 'const JUMP_MS=') +
    ';({petPosition,setPetTile,rememberAllyStep,drawCrawlerFollowers})', context
  );
  function moveTo(x, y) {
    api.rememberAllyStep(state.x, state.y);
    api.setPetTile(state);
    Object.assign(state, {x, y});
  }
  function drawAlly(x, y) {
    positions.length = 0;
    api.drawCrawlerFollowers(x, y);
    return positions.slice();
  }
  return {state, context, api, moveTo, drawAlly};
}

test('pet and recruited crawler use separate trail positions through a right-angle turn', () => {
  const {context, api, moveTo, drawAlly} = fixture();
  moveTo(5, 4);
  moveTo(5, 5);
  context.step = {};
  const pet = api.petPosition(5.5, 5);
  assert.deepEqual([pet.x, pet.y, pet.walking], [5, 4.5, true]);
  assert.deepEqual(drawAlly(5.5, 5), [[4.5, 4]]);
});

test('the renderer rejects the old floor trail and the pet reseeds by sanctuary wing', () => {
  const {state, context, api, moveTo, drawAlly} = fixture();
  moveTo(5, 4);
  moveTo(5, 5);
  assert.deepEqual(drawAlly(5, 5), [[4, 4]]);
  state.floor = 3;
  context.tiles = [];
  assert.deepEqual(drawAlly(5, 5), []);
  api.petPosition(5, 5);
  assert.equal(state.pet.trail.scene, '3/mine/field/main');

  state.hall = {index: 0, wing: 'lounge', x: 6, y: 7};
  assert.deepEqual(drawAlly(6, 7), []);
  const pet = api.petPosition(6, 7);
  assert.equal(Math.abs(pet.x - 6) + Math.abs(pet.y - 7), 1);
  assert.equal(state.pet.trail.scene, '3/mine/0/lounge');
});
