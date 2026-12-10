'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const sites = source.slice(source.indexOf('const cityServices='), source.indexOf('\n', source.indexOf('const cityServices=')));
const facades = source.slice(source.indexOf('const cityFacadeTrim='), source.indexOf('function cityMarket()'));
const recorded = [];
const context = {
  TILE:32,
  cityDistrict: site => site.id === 'guild' ? 'lantern' : null,
  factionCampArt:{lantern:{color:'#f0dfba'}},
  ctx:{
    save() { recorded.push(['save']); },
    restore() { recorded.push(['restore']); },
    fillRect(...rect) { recorded.push(['rect', ...rect]); },
    fillText(...label) { recorded.push(['label', ...label]); }
  }
};
const {cityServices, paintCityFacade, drawCityServices} = vm.runInNewContext(
  sites + '\n' + facades + '\n({cityServices, paintCityFacade, drawCityServices})', context
);

test('22.01 / 03.06 all city services have distinct pixel-aligned facades within the existing footprint', () => {
  const silhouettes = new Set();
  for (const [id, service] of Object.entries(cityServices)) {
    recorded.length = 0;
    paintCityFacade(context.ctx, 64, 96, id, service.color);
    assert.ok(recorded.length > 14);
    for (const [, x, y, w, h] of recorded) {
      assert.ok([x, y, w, h].every(Number.isInteger));
      assert.ok(x >= 59 && y >= 90 && w > 0 && h > 0 && x + w <= 101 && y + h <= 127);
    }
    assert.deepEqual(recorded.at(-1), ['rect', 80, 125, 12, 2]);
    silhouettes.add(JSON.stringify(recorded));
  }
  assert.equal(silhouettes.size, 7);
});

test('22.01 city facade renderer retains visibility, label and faction flag placement', () => {
  context.state = {
    chapter:'mine', floor:6, cityServiceFloor:6,
    cityServices:[{id:'guild',x:1,y:1},{id:'market',x:2,y:1},{id:'tavern',x:3,y:1}]
  };
  context.seen = [[],[false,true,false,true]];
  recorded.length = 0;
  drawCityServices(x => x <= 2);
  assert.deepEqual(recorded.filter(([kind]) => kind === 'label'), [['label', 'FACTION HEADQUARTERS', 48, 24]]);
  assert.deepEqual(recorded.slice(-3), [['rect', 25, 40, 4, 16], ['rect', 25, 40, 9, 6], ['restore']]);
  assert.deepEqual(recorded[0], ['save']);
  context.state.cityServiceFloor = 12;
  recorded.length = 0;
  drawCityServices(() => true);
  assert.equal(recorded.length, 0);
});
