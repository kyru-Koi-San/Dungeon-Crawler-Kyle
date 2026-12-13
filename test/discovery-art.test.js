'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const render = source.slice(source.indexOf('const discoveryArt='), source.indexOf('const scenerySalvageKinds='));

function paint(kind, used=false) {
  const marks = [];
  const ctx = {
    save() { marks.push(['save']); },
    restore() { marks.push(['restore']); },
    fillRect(x,y,w,h) { marks.push(['rect', x, y, w, h, this.fillStyle]); },
    fillText(glyph,x,y) { marks.push(['glyph', glyph, x, y, this.globalAlpha]); }
  };
  const draw = vm.runInNewContext(render+'\npaintDiscovery', {ctx,TILE:32});
  const discovery = Object.freeze({kind,used,x:2,y:3});
  draw(discovery);
  assert.deepEqual(marks[0], ['save']);
  assert.deepEqual(marks.at(-1), ['restore']);
  return marks.slice(1,-1);
}

test('09.03 each discovery category has its own bounded prop and keeps its symbol',()=>{
  const kinds={cache:'+',salvage:'×',map:'◇',disable:'!',lore:'§',mana:'✦',region:'◇',event:'?',landmark:'★'};
  const forms=new Set();
  for(const [kind,glyph] of Object.entries(kinds)){
    const marks=paint(kind);
    assert.deepEqual(marks.at(-1),['glyph',glyph,89,110,1]);
    const rects=marks.slice(0,-1);
    for(const [,x,y,w,h] of rects){
      assert.ok([x,y,w,h].every(Number.isInteger));
      assert.ok(x>=64&&y>=96&&w>0&&h>0&&x+w<=96&&y+h<=128);
    }
    forms.add(JSON.stringify(rects.slice(1,-2).map(r=>r.slice(1,5))));
  }
  assert.equal(forms.size,9);
});

test('09.04 spent discoveries remain dimmed and unknown events retain an ambiguous visual',()=>{
  const active=paint('cache'),used=paint('cache',true);
  assert.deepEqual(used.slice(0,-3),active.slice(0,-3));
  assert.deepEqual(used.at(-1),['glyph','+',89,110,.35]);
  assert.deepEqual(paint('legacy'),paint('event'));
  assert.deepEqual(paint('constructor'),paint('event'));
});
