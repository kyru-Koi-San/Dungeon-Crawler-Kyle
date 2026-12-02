'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('menu iteration uses the multi-element selector helper',()=>{
 const source=fs.readFileSync('game.js','utf8');
 const selectors=['faction-gear','cache-choice','faction-contract','loyalty','city-buy','city-gear','boss'];
 for(const key of selectors){
  const good="$$('[data-"+key+"]'"+").forEach";
  const bad=new RegExp("(?<!\\$)\\$\\('\\[data-"+key+"\\]'\\)\\.forEach");
  assert.ok(source.includes(good),'Missing collection binding: '+key);
  assert.ok(!bad.test(source),'Single element iteration: '+key);
 }
});
