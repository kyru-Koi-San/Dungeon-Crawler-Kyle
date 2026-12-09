'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('function paintSanctuaryBroadcast('),end=source.indexOf('function sanctuaryFurnitureDetail(',start);
assert.ok(start>=0&&end>start);
const api=vm.runInNewContext(source.slice(start,end)+';({paintSanctuaryBroadcast,paintSanctuaryFurnitureShadow})');
function context(){
 const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},fillRect(...args){ops.push(['rect',...args,this.fillStyle])},fillText(...args){ops.push(['text',...args,this.fillStyle])}};
 return {ops,g};
}
test('broadcast artwork follows station coordinates and distinguishes live and idle',()=>{
 const a=context(),b=context(),c=context();
 api.paintSanctuaryBroadcast(a.g,{x:11,y:2},true,2);
 api.paintSanctuaryBroadcast(b.g,{x:8,y:2},true,2);
 api.paintSanctuaryBroadcast(c.g,{x:11,y:2},false,2);
 assert.ok(a.ops.some(o=>o[0]==='text'&&o[1]==='TV RECAP LIVE'&&o[2]===368));
 assert.ok(b.ops.some(o=>o[0]==='text'&&o[1]==='TV RECAP LIVE'&&o[2]===272));
 assert.ok(c.ops.some(o=>o[0]==='text'&&o[1]==='BROADCAST TV'));
 assert.notDeepEqual(a.ops,c.ops);
 for(const {ops} of [a,b,c]){assert.equal(ops[0][0],'save');assert.equal(ops.at(-1)[0],'restore')}
});
test('lounge screen fits room and reduced motion can hold a static frame',()=>{
 const a=context(),b=context(),c=context();
 api.paintSanctuaryBroadcast(a.g,{x:6,y:2},true,0,true);
 api.paintSanctuaryBroadcast(b.g,{x:6,y:2},true,0,true);
 api.paintSanctuaryBroadcast(c.g,{x:6,y:2},true,5,true);
 assert.deepEqual(a.ops,b.ops);assert.notDeepEqual(a.ops,c.ops);
 for(const [,x,y,w,h] of a.ops.filter(o=>o[0]==='rect'))assert.ok(x>=0&&y>=0&&x+w<=416&&y+h<=320);
 assert.match(source,/paintSanctuaryBroadcast\(g,tvStation,recapAvailable\(\),ambientMotion\.matches\?0:/);
});
test('furniture contact shading stays entirely inside its own tile',()=>{
 for(const [x,y] of [[2,3],[6,2],[10,6]]){
  const {ops,g}=context();api.paintSanctuaryFurnitureShadow(g,x,y);
  assert.equal(ops.length,2);
  for(const [,a,b,w,h] of ops)assert.ok(a>=x*32&&b>=y*32&&a+w<=(x+1)*32&&b+h<=(y+1)*32);
 }
});
