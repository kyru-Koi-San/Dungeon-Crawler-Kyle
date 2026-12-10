'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');
const llama = source.slice(source.indexOf('const llamaLooks='), source.indexOf('function realisticGoblinArt'));
const appearance = source.slice(source.indexOf('function creatureAppearanceSeed'), source.indexOf('// A small shared cache'));
const cache = source.slice(source.indexOf('function cachedArt'), source.indexOf('\n', source.indexOf('function retainArt')));

function setup() {
  let allocations = 0;
  const customEnemyArt = new Map();
  const context = {
    state:{floor:1}, entities:[], enemySprite:e=>e.sprite, customEnemyArt,
    document:{createElement(tag){
      assert.equal(tag, 'canvas');
      allocations++;
      const marks = [];
      const g = {
        fillRect(x,y,w,h){marks.push(['rect',this.fillStyle,x,y,w,h]);},
        beginPath(){}, closePath(){}, fill(){},
        moveTo(x,y){marks.push(['point',x,y]);},
        lineTo(x,y){marks.push(['point',x,y]);}
      };
      return {marks,getContext:()=>g};
    }}
  };
  const draw = vm.runInNewContext(appearance + '\n' + cache + '\n' + llama + '\nrealisticLlamaArt', context);
  return {draw,customEnemyArt,allocations:()=>allocations};
}

test('06.01 / 06.05 llama variants have distinct gear and stay within the 96px art across all 72 poses',()=>{
  const {draw,customEnemyArt,allocations}=setup();
  const footprints=new Set();
  for(let variant=0;variant<3;variant++){
    const mob={sprite:'pack-llama',appearanceSeed:variant<<23};
    for(let phase=0;phase<12;phase++){
      const walking=draw(mob,phase),attacking=draw(mob,phase,true);
      assert.notDeepEqual(walking.marks,attacking.marks);
      for(const art of [walking,attacking]){
        assert.equal(art.width,96);
        assert.equal(art.height,96);
        for(const [type,...args] of art.marks){
          const [x,y,w=0,h=0]=type==='rect'?args.slice(1):args;
          assert.ok([x,y,w,h].every(Number.isInteger));
          assert.ok(x>=0&&y>=0&&x+w<=96&&y+h<=96);
        }
      }
      assert.strictEqual(draw(mob,phase+12),walking);
    }
    const bag=draw(mob).marks.find((m)=>m[0]==='rect'&&['#805b43','#5b6a58','#725560'].includes(m[1]));
    assert.ok(bag);
    footprints.add(JSON.stringify(bag.slice(2)));
  }
  assert.equal(footprints.size,3);
  assert.equal(allocations(),72);
  assert.equal(customEnemyArt.size,72);
});

test('06.05 a legacy llama keeps its appearance as it moves and after reloading its seed',()=>{
  const {draw,allocations}=setup();
  const llama={sprite:'pack-llama',x:5,y:6,den:{x:5,y:6}};
  const original=draw(llama);
  assert.ok(Number.isInteger(llama.appearanceSeed));
  llama.x=12;
  llama.y=3;
  assert.strictEqual(draw(llama),original);
  assert.strictEqual(draw(JSON.parse(JSON.stringify(llama))),original);
  assert.equal(allocations(),1);
});
