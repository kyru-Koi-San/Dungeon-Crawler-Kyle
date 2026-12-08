'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('const hallStyles='),end=source.indexOf('// Relay fixtures',start);
const doorsStart=source.indexOf('const sanctuaryDoors='),doorsEnd=source.indexOf('// Optional solid partitions',doorsStart);
const walkStart=source.indexOf('function hallCommonWalkable('),walkEnd=source.indexOf('function hallWalkable(',walkStart);
assert.ok(start>=0&&end>start&&doorsStart>=0&&doorsEnd>doorsStart&&walkStart>=0&&walkEnd>walkStart);
const {hallStyles,guildStations,sanctuaryDoors,hallCommonWalkable,sanctuaryDoorLayout,sanctuaryHallLayoutFor,basicRefugeStations,basicRefugeWalkable,sanctuaryKindFor,basicRefuge}=vm.runInNewContext(source.slice(start,end)+source.slice(doorsStart,doorsEnd)+source.slice(walkStart,walkEnd)+';({hallStyles,guildStations,sanctuaryDoors,hallCommonWalkable,sanctuaryDoorLayout,sanctuaryHallLayoutFor,basicRefugeStations,basicRefugeWalkable,sanctuaryKindFor,basicRefuge})');
for(let i=0;i<hallStyles.length;i++)test('hall theme '+i+' has a reachable central TV and every open arch',()=>{
 const queue=[[6,7]],seen=new Set(['6,7']);
 for(let j=0;j<queue.length;j++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[j][0]+dx,y=queue[j][1]+dy,key=x+','+y;if(!seen.has(key)&&hallCommonWalkable(i,x,y)){seen.add(key);queue.push([x,y])}}
 const tv=guildStations.find(s=>s.kind==='tv');assert.equal(tv.x,8);assert.equal(tv.y,2);
 assert.ok(seen.has('8,3'));assert.ok(seen.has('6,8'));
 for(const door of sanctuaryDoors)assert.ok(seen.has(door.x+','+door.y),'unreachable '+door.wing);
});

test('new secondary refuges rotate four side wings, preserving fixed access and legacy arrangement',()=>{
 const signatures=new Set();
 for(let v=0;v<4;v++){
  const doors=sanctuaryDoorLayout(v);
  assert.deepEqual(doors.map(d=>d.x+','+d.y),sanctuaryDoors.map(d=>d.x+','+d.y));
  assert.equal(new Set(doors.map(d=>d.wing)).size,5);
  assert.equal(doors.find(d=>d.wing==='lounge').x,6);
  assert.equal(doors.find(d=>d.wing==='lounge').y,1);
  for(const d of doors)assert.equal(d.label,sanctuaryDoors.find(s=>s.wing===d.wing).label);
  signatures.add(doors.map(d=>d.wing).join(','));
 }
 assert.equal(signatures.size,4);
 assert.deepEqual(sanctuaryDoorLayout(),sanctuaryDoors);
 assert.deepEqual(sanctuaryDoorLayout(99),sanctuaryDoors);
 for(let floor=1;floor<=18;floor++){
  assert.equal(sanctuaryHallLayoutFor(floor,0),0);
  assert.equal(new Set([1,2,3].map(i=>sanctuaryHallLayoutFor(floor,i))).size,3);
 }
});

test('basic refuge has exactly two reachable services and a legal exit',()=>{
 assert.deepEqual(Array.from(basicRefugeStations,s=>s.kind),['meal','wash']);
 const queue=[[6,7]],seen=new Set(['6,7']);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[i][0]+dx,y=queue[i][1]+dy,key=x+','+y;if(!seen.has(key)&&basicRefugeWalkable(x,y)){seen.add(key);queue.push([x,y])}}
 assert.ok(seen.has('6,8'));assert.ok(seen.has('3,3'));assert.ok(seen.has('9,3'));
 assert.ok(!seen.has('3,2'));assert.ok(!seen.has('9,2'));assert.ok(!seen.has('0,4'));
 for(let floor=1;floor<=18;floor++){assert.equal(sanctuaryKindFor(floor,0),'guild');assert.equal(sanctuaryKindFor(floor,1),'guild');assert.equal([2,3,4].filter(i=>sanctuaryKindFor(floor,i)==='basic').length,1)}
 assert.equal(basicRefuge({}),false);assert.equal(basicRefuge({refugeKind:'basic'}),true);
});
