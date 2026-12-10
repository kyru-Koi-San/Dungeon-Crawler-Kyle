'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const hazardCode = source.slice(source.indexOf('const hazardTypes='), source.indexOf('const discoveryThemes='));
const {hazardTypes, extraHazardTypes, hazardPhase, paintHazardTile} = vm.runInNewContext(
  hazardCode + '\n({hazardTypes, extraHazardTypes, hazardPhase, paintHazardTile})'
);

function paint(hazard, profile, phase) {
  const marks = [];
  let depth = 0;
  const g = {
    save() { depth++; },
    restore() { assert.equal(depth--, 1); },
    strokeRect(...rect) { marks.push([this.strokeStyle, ...rect]); },
    fillRect(...rect) { marks.push([this.fillStyle, ...rect]); },
    fillText(glyph, x, y) { marks.push([glyph, x, y]); }
  };
  paintHazardTile(g, 64, 96, hazard, profile, phase);
  assert.equal(depth, 0);
  const symbol = marks.pop();
  for (const [, x, y, w, h] of marks) {
    assert.ok([x, y, w, h].every(Number.isInteger));
    assert.ok(x >= 64 && y >= 96 && w > 0 && h > 0 && x + w <= 96 && y + h <= 128);
  }
  assert.deepEqual(symbol.slice(1), [80, 117]);
  return {marks, glyph: symbol[0], alpha: g.globalAlpha};
}

test('09.03 hazard art paints all existing floor and trap profiles within one tile', () => {
  const profiles = [
    ...hazardTypes.filter(Boolean).map(profile => [{}, profile]),
    ...Object.entries(extraHazardTypes).map(([kind, profile]) => [{kind}, profile])
  ];
  const shapes = new Set();
  for (const [hazard, profile] of profiles) {
    const {marks} = paint(hazard, profile, hazardPhase(hazard, 900));
    const silhouette = marks.slice(1, -1).map(mark => mark.slice(1));
    assert.ok(silhouette.length >= 12);
    shapes.add(JSON.stringify(silhouette));
  }
  assert.equal(profiles.length, 22);
  assert.equal(shapes.size, 9);
});

test('09.03 hazard art keeps the existing non-color phase cues', () => {
  const phases = [
    [{}, 900, '·', .35],
    [{}, 896, '?', .7],
    [{}, 894, '!', .85],
    [{kind: 'plate'}, 900, '!', .85],
    [{kind: 'plate', spent: true}, 900, '×', .25]
  ];
  for (const [hazard, clock, glyph, alpha] of phases) {
    const profile = extraHazardTypes[hazard.kind] ?? hazardTypes[1];
    const result = paint(hazard, profile, hazardPhase(hazard, clock));
    assert.equal(result.glyph, glyph);
    assert.equal(result.alpha, alpha);
    assert.equal(result.marks[0][0], glyph === '?' ? '#f1ce76' : profile[1]);
  }
});
