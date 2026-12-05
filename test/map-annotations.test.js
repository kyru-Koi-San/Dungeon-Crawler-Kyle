'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
test('expanded markers distinguish visits and never reveal hidden actors or corpses',()=>{
 const e=engine(),remembered=Array.from({length:12},()=>Array(12).fill(true));
 remembered[4][4]=false;
 const s={floor:6,cityServiceFloor:6,cityServices:[{id:'market',x:7,y:8},{id:'forge',x:7,y:7}],sanctuaries:[{x:9,y:9,visitedGuild:true},{x:8,y:9,visitedGuild:false}],rivals:[{x:2,y:3},{x:10,y:9},{x:3,y:4,gone:true}]};
 e.recordMapCityVisit(s,s.cityServices[0]);e.recordMapCityVisit(s,{id:'not-a-service'});
 const actors=[{type:'enemy',alive:true,x:1,y:1},{type:'enemy',alive:true,x:2,y:1},{type:'enemy',alive:true,x:0,y:0},{type:'enemy',alive:false,x:2,y:4},{type:'enemy',alive:false,hostileCrawler:true,x:3,y:3},{type:'enemy',alive:false,x:4,y:4},{type:'enemy',alive:false,x:3,y:2,looted:true},{type:'enemy',alive:true,x:10,y:10},{type:'enemy',alive:true,x:1,y:2,passiveGrub:true}];
 const visible=(x,y)=>x<6&&!(x===0&&y===0),party=[{floor:6,x:2,y:5},{floor:5,x:1,y:1},{floor:6,x:1,y:2,hall:{index:0}}];
 const original=JSON.stringify([s,actors,remembered,party]),markers=JSON.parse(JSON.stringify(e.expandedMapMarkers(s,actors,remembered,visible,party)));
 assert.deepEqual(markers,[{x:9,y:9,kind:'sanctuary',count:1},{x:7,y:8,kind:'city',count:1},{x:2,y:3,kind:'crawler',count:1},{x:2,y:5,kind:'ally',count:1},{x:2,y:4,kind:'body',count:1},{x:3,y:3,kind:'deadCrawler',count:1},{x:1,y:1,kind:'mobs',count:2}]);
 assert.equal(JSON.stringify([s,actors,remembered,party]),original);
 assert.deepEqual(JSON.parse(JSON.stringify(s.mapCityVisits)),{'6':{market:true}});
 const restored=JSON.parse(JSON.stringify(s));restored.floor=7;
 assert.equal(e.expandedMapMarkers(restored,[],remembered,visible).some(m=>m.kind==='city'),false);
});

test('city visits are personal, idempotent and limited to valid current-floor coordinates',()=>{
 const e=engine(),site={id:'market',x:6,y:5},a={floor:6,cityServiceFloor:6,cityServices:[site]},b=JSON.parse(JSON.stringify(a));
 assert.equal(e.recordMapCityVisit(a,{...site,x:7}),false);assert.equal(e.recordMapCityVisit(a,site),true);assert.equal(e.recordMapCityVisit(a,site),false);assert.equal(b.mapCityVisits,undefined);
 a.floor=7;assert.equal(e.recordMapCityVisit(a,site),false);assert.deepEqual(JSON.parse(JSON.stringify(a.mapCityVisits)),{'6':{market:true}});
});
