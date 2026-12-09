'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8'),svg=fs.readFileSync('item-art.svg','utf8');
const start=source.indexOf('function carriedWeaponArt('),end=source.indexOf('function baseCrawlerPose(',start);
assert.ok(start>=0&&end>start);
const api=vm.runInNewContext(source.slice(start,end)+';({carriedWeaponArt,strikeWeaponArt})');
function paint(kind,reach=0,action='attack'){
 const ops=[],g={save(){ops.push(['save'])},restore(){ops.push(['restore'])},rotate(...a){ops.push(['rotate',...a])},translate(...a){ops.push(['translate',...a])},fillRect(...a){ops.push(['rect',this.fillStyle,...a])},beginPath(){},moveTo(...a){ops.push(['move',...a])},lineTo(...a){ops.push(['line',...a])},closePath(){},fill(){ops.push(['fill',this.fillStyle])}};
 api.strikeWeaponArt(g,kind,reach,action);
 assert.equal(ops.filter(o=>o[0]==='save').length,ops.filter(o=>o[0]==='restore').length);
 return ops;
}
test('all six weapon classes have distinct strike artwork',()=>{
 const kinds=['knife','sword','contractblade','hammer','staff','bow'];
 const results=kinds.map(k=>JSON.stringify(paint(k,.7)));
 assert.equal(new Set(results).size,kinds.length);
 assert.ok(paint('staff').some(o=>o[0]==='rect'&&o[1]==='#e8f5d9'));
 assert.ok(paint('bow').some(o=>o[0]==='fill'&&o[1]==='#e7dcc4'));
 assert.ok(paint('hammer').some(o=>o[0]==='rect'&&o[1]==='#89949c'));
});
test('bow pull reflects aim and is bounded; blades share the carried art',()=>{
 assert.notDeepEqual(paint('bow',1,'quickshot'),paint('bow',1,'aimedshot'));
 assert.deepEqual(paint('bow',3,'aimedshot'),paint('bow',1,'aimedshot'));
 assert.deepEqual(paint('bow',NaN),paint('bow',0));
 assert.ok(paint('sword').some(o=>o[0]==='rotate'&&o[1]===Math.PI/2));
 assert.match(source,/strikeWeaponArt\(g,weapon,reach,action\)/);
 assert.match(source,/if\(weapon!=='bow'&&p>contact/);
});
test('equipment catalog and generated gear art resolve to actual unique SVG groups',()=>{
 const ids=[...svg.matchAll(/<g id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 const knownIds=[...source.matchAll(/\{(?:group:'[^']+',)?id:'([^']+)',name:'[^']+',slot:'(?:armor|weapon|charm)',look:/g)].map(m=>m[1]);
 const a=source.indexOf('function itemArt('),b=source.indexOf('function equippedCondition(',a);
 const itemArt=vm.runInNewContext(source.slice(a,b)+';itemArt',{rewardCatalog:knownIds.map(id=>({id}))});
 for(const id of knownIds)assert.ok(ids.includes(itemArt({id})),id);
 for(const [look,expected] of Object.entries({knife:'dock-knife',sword:'gear-sword',hammer:'rail-hammer',bow:'gear-bow',staff:'gear-staff'})){
  const icon=itemArt({id:'gear-example-2',slot:'weapon',look});assert.equal(icon,expected);assert.ok(ids.includes(icon));
 }
});
