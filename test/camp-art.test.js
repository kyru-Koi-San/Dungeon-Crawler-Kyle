'use strict';
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync('game.js','utf8');
const renderer = source.slice(source.indexOf('function dungeonStoryKind('),source.indexOf('function paintDungeonPassageDetail('));

function drawCamp(floor, excluded='') {
 const marks=[];
 const ctx={fillRect(x,y,w,h){marks.push([x,y,w,h,this.fillStyle]);}};
 const {dungeonStoryKind,paintDungeonStory}=runInNewContext(renderer+'\n({dungeonStoryKind,paintDungeonStory})',{
  ctx,state:Object.freeze({floor}),
  inArena:()=>excluded==='arena',
  sanctuaryAt:()=>excluded==='sanctuary',
  regionAt:()=>excluded==='region'
 });
 for(let y=2;y<50;y++){
  for(let x=2;x<50;x++){
   if(dungeonStoryKind(floor,x,y)===1){
    paintDungeonStory(x,y,64,96);
    return {marks,x,y};
   }
  }
 }
 assert.fail('No campsite sampled on floor '+floor);
}

test('09.04 quiet, wet and industrial camps retain bounded, stable belongings and cold ash',()=>{
 const samples=[1,2,3].map(floor=>drawCamp(floor));
 assert.equal(new Set(samples.map(({marks})=>JSON.stringify(marks))).size,3);
 for(const [i,{marks}] of samples.entries()){
  assert.deepEqual(drawCamp(i+1),samples[i]);
  assert.ok(marks.every(([x,y,w,h])=>x>=64&&x+w<=96&&y>=96&&y+h<=128));
  assert.ok(marks.some(mark=>mark[4]==='#6f6c67'),'cold ash remains readable in each floor palette');
 }
});

test('09.04 campsite scenery stays out of guardian arenas, sanctuaries and regional structures',()=>{
 for(const zone of ['arena','sanctuary','region'])assert.deepEqual(drawCamp(2,zone).marks,[]);
});
