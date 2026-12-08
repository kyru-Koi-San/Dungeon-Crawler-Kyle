'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const hallStyles='),end=source.indexOf('// Relay fixtures',start);
const doorsStart=source.indexOf('const sanctuaryDoors='),doorsEnd=source.indexOf('// Optional solid partitions',doorsStart);
const walkStart=source.indexOf('function hallCommonWalkable('),walkEnd=source.indexOf('function hallWalkable(',walkStart);
assert.ok(start>=0&&end>start&&doorsStart>=0&&doorsEnd>doorsStart&&walkStart>=0&&walkEnd>walkStart);
const {hallStyles,guildStations,sanctuaryDoors,hallCommonWalkable}=vm.runInNewContext(source.slice(start,end)+source.slice(doorsStart,doorsEnd)+source.slice(walkStart,walkEnd)+';({hallStyles,guildStations,sanctuaryDoors,hallCommonWalkable})');
for(let i=0;i<hallStyles.length;i++)test('hall theme '+i+' has a reachable central TV and every open arch',()=>{
 const queue=[[6,7]],seen=new Set(['6,7']);
 for(let j=0;j<queue.length;j++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[j][0]+dx,y=queue[j][1]+dy,key=x+','+y;if(!seen.has(key)&&hallCommonWalkable(i,x,y)){seen.add(key);queue.push([x,y])}}
 const tv=guildStations.find(s=>s.kind==='tv');assert.equal(tv.x,8);assert.equal(tv.y,2);
 assert.ok(seen.has('8,3'));assert.ok(seen.has('6,8'));
 for(const door of sanctuaryDoors)assert.ok(seen.has(door.x+','+door.y),'unreachable '+door.wing);
});
