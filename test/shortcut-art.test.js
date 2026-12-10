'use strict';
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync('game.js', 'utf8');
const renderer = source.slice(source.indexOf('function paintShortcutTile('), source.indexOf('function populateHazards('));

function drawShortcut(vertical, x, y) {
 const marks = [];
 const cell = n => Object.freeze(vertical ? {x:2,y:n} : {x:n,y:2});
 const route = Object.freeze({a:cell(2), b:cell(5), cells:Object.freeze([cell(3),cell(4)])});
 const state = Object.freeze({shortcuts:Object.freeze([route])});
 const ctx = {
  save() { marks.push(['save']); },
  restore() { marks.push(['restore']); },
  fillRect(a,b,w,h) { marks.push(['rect',a,b,w,h]); },
  fillText(label,a,b) { marks.push(['text',label,a,b]); }
 };
 runInNewContext(renderer+'\npaintShortcutTile', {ctx,state})(x,y,64,96);
 return marks;
}

test('09.03 both shortcut entrances retain a RISK plaque while neighboring floor stays unmarked', () => {
 for(const vertical of [false,true]){
  for(const end of [2,5]){
   const marks = drawShortcut(vertical,vertical?2:end,vertical?end:2);
   assert.deepEqual(marks[0],['save']);
   assert.deepEqual(marks.at(-1),['restore']);
   assert.deepEqual(marks.filter(([shape])=>shape==='text'),[['text','RISK',80,115]]);
  }
 }
 assert.deepEqual(drawShortcut(false,3,3),[]);
 assert.deepEqual(drawShortcut(true,3,3),[]);
});

test('09.03 interior route rails follow either axis and leave the hazard center clear', () => {
 const horizontal = drawShortcut(false,3,2);
 const vertical = drawShortcut(true,2,3);
 assert.equal(horizontal.length,10);
 assert.equal(vertical.length,horizontal.length);
 for(let i=1;i<horizontal.length-1;i++){
  const [shape,x,y,w,h] = horizontal[i];
  assert.equal(shape,'rect');
  assert.ok(x>=64 && x+w<=96 && (y+h<=98 || y>=126 && y+h<=128));
  assert.deepEqual(vertical[i],['rect',64+y-96,96+x-64,h,w]);
 }
});
