'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
test('all sanctuary layouts preserve walkable connectivity, station access and central exit',()=>{
 const e=engine(),wings=['dorm','lounge','kitchen','wash','storage'];
 for(const kind of wings){const signatures=new Set();
  for(let variant=0;variant<=6;variant++){
   const wing=e.sanctuaryWingLayout(kind,variant),blocked=new Set(Array.from(wing.furniture,p=>p.join(',')));
   signatures.add(Array.from(wing.partitions,p=>p.join(',')).sort().join(';'));
   assert.ok(!blocked.has('6,7')&&!blocked.has('6,6'));
   const visited=new Set(['6,7']),queue=[[6,7]];
   for(const [x,y] of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=a+','+b;if(a<1||a>11||b<2||b>7||blocked.has(k)||visited.has(k))continue;visited.add(k);queue.push([a,b])}
   assert.equal(visited.size,66-blocked.size,kind+' variant '+variant);
   for(const station of wing.stations)assert.ok(queue.some(([x,y])=>Math.abs(x-station.x)+Math.abs(y-station.y)===1),kind+' '+station.kind);
  }
  assert.equal(signatures.size,7,kind+' layouts differ');
 }
});
test('generated sanctuary variants cycle deterministically across all eighteen floors',()=>{
 const e=engine();
 for(let floor=1;floor<=18;floor++)assert.deepEqual(Array.from({length:6},(_,i)=>e.sanctuaryLayoutFor(floor,i)).sort((a,b)=>a-b),[1,2,3,4,5,6]);
 assert.equal(e.sanctuaryLayoutFor(1,0),1);
});
