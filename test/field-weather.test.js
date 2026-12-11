'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const start = source.indexOf('function environmentWeather(');
const end = source.indexOf('function drawAmbient(', start);
assert.ok(start >= 0 && end > start);

function fieldWeather({reduced, chapter = 'mine', introComplete = true}) {
  const fog = new Set(['7,1']);
  const walls = new Set(['6,4']);
  const seen = Array.from({length: 16}, (_, y) =>
    Array.from({length: 16}, (_, x) => !fog.has(`${x},${y}`)));
  const calls = [];
  const stack = [];
  const ctx = {
    fillStyle: '#123456', globalAlpha: 0.75,
    save() { stack.push([this.fillStyle, this.globalAlpha]); },
    restore() { [this.fillStyle, this.globalAlpha] = stack.pop(); },
    fillRect(x, y, w, h) { calls.push({x, y, w, h, color: this.fillStyle, alpha: this.globalAlpha}); },
  };
  const {drawEnvironmentWeather, environmentWeather} = vm.runInNewContext(
    source.slice(start, end) + '\n;({drawEnvironmentWeather, environmentWeather})', {
      ctx, state: {chapter, floor: 2, introComplete}, seen, ambientMotion: {matches: reduced},
      W: 16, H: 16, TILE: 32, canvas: {width: 320, height: 128},
      tile: (x, y) => walls.has(`${x},${y}`) ? 2 : 1,
    });
  return {
    environmentWeather,
    draw(now) {
      calls.length = 0;
      drawEnvironmentWeather(32, 32, 1, now, 0.5);
      assert.equal(stack.length, 0);
      assert.equal(ctx.fillStyle, '#123456');
      assert.equal(ctx.globalAlpha, 0.75);
      return calls.slice();
    },
  };
}

test('field weather follows the chapter and floor, with surface rain held until the intro completes', () => {
  const surface = fieldWeather({reduced: true, chapter: 'surface'});
  assert.equal(surface.environmentWeather('surface', 1), 'rain');
  assert.deepEqual([1, 2, 4, 9, 10].map(floor => surface.environmentWeather('mine', floor)),
    ['dust', 'drip', 'sparks', 'mist', 'embers']);
  assert.equal(surface.environmentWeather('mine', 19), null);
  assert.equal(surface.environmentWeather('descent', 1), null);
  assert.ok(surface.draw(0).length > 0);
  assert.ok(surface.draw(0).every(particle => particle.color === '#9ab4c5'));
  assert.deepEqual(fieldWeather({reduced: true, chapter: 'surface', introComplete: false}).draw(0), []);
  assert.deepEqual(fieldWeather({reduced: true, chapter: 'descent'}).draw(0), []);
});

test('dungeon weather respects fog, masonry and the projected viewport and freezes in reduced motion', () => {
  const still = fieldWeather({reduced: true});
  const particles = still.draw(0);
  // The seeded candidates include a fog tile at (7,1), masonry at (6,4),
  // and offscreen tiles at (11,2) and (1,9). Row 8 needs the vertical zoom.
  assert.deepEqual(particles.map(({x, y}) => [Math.floor(x / 32), Math.floor(y / 32)]),
    [[2, 1], [10, 5], [4, 7], [6, 7], [3, 8]]);
  assert.ok(particles.every(({color, alpha}) => color === '#92c2ca' && alpha > 0 && alpha <= 0.25));
  assert.deepEqual(still.draw(12345), particles);
  const animated = fieldWeather({reduced: false});
  assert.notDeepEqual(animated.draw(0), animated.draw(400));
});
