'use strict';
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');

const source=readFileSync('game.js','utf8');
const start=source.indexOf('function realisticBeastArt(');
const art=source.slice(start,source.indexOf('\nfunction ',start+1));
const cache=source.slice(source.indexOf('function cachedArt('),source.indexOf('\n',source.indexOf('function retainArt(')));

function makeRenderer(){
 const customEnemyArt=new Map();
 const document={createElement(tag){
  assert.equal(tag,'canvas');
  const marks=[];
  let points=[];
  const g={
   save(){},restore(){},translate(){},scale(){},
   beginPath(){points=[];},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){},
   fill(){marks.push(['path',points,this.fillStyle]);},
   stroke(){marks.push(['line',points,this.strokeStyle]);},
   fillRect(x,y,w,h){marks.push(['rect',[x,y,w,h],this.fillStyle]);}
  };
  return {marks,getContext:()=>g};
 }};
 const draw=runInNewContext(cache+'\n'+art+'\nrealisticBeastArt',{document,customEnemyArt});
 return {draw,customEnemyArt};
}

test('06.01 distinct toad silhouettes retain mire glands and blackwater webbing through all gait frames',()=>{
 const {draw,customEnemyArt}=makeRenderer();
 const has=(canvas,color)=>canvas.marks.some(([, ,fill])=>fill===color);
 for(let frame=0;frame<12;frame++){
  const mire=draw('mire-toad',frame),blackwater=draw('blackwater-toad',frame);
  assert.equal(mire.width,96);
  assert.equal(blackwater.height,96);
  assert.ok(has(mire,'#465638'));
  assert.ok(has(blackwater,'#72908b'));
  assert.equal(has(mire,'#72908b'),false);
  assert.notDeepEqual(mire.marks.map(([,points])=>points),blackwater.marks.map(([,points])=>points));
  assert.equal(draw('mire-toad',frame+12),mire);
  assert.equal(draw('blackwater-toad',frame+12),blackwater);
 }
 assert.equal(customEnemyArt.size,24);
});

test('06.02 toad attack art uses distinct tongue shapes and separate cached frames',()=>{
 const {draw,customEnemyArt}=makeRenderer();
 for(let frame=0;frame<12;frame++){
  for(const [sprite,shapes] of [
   ['mire-toad',[[46,55,5,9],[44,60,9,4]]],
   ['blackwater-toad',[[46,55,5,13]]]
  ]){
   const idle=draw(sprite,frame),attack=draw(sprite,frame,true);
   assert.notEqual(idle,attack);
   assert.ok(idle.marks.every(([, ,color])=>color!=='#c48b8a'));
   assert.deepEqual(attack.marks.filter(([, ,color])=>color==='#c48b8a').map(([,rect])=>rect),shapes);
   assert.equal(draw(sprite,frame+12,true),attack);
  }
 }
 assert.equal(customEnemyArt.size,48);
});
