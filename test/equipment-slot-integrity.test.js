'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');

function extract(name){
 const marker='function '+name+'(';
 const start=source.indexOf(marker);
 assert.ok(start>=0,'production helper '+name+' exists');
 const open=source.indexOf('{',start);
 let depth=0,quote=null,escape=false;
 for(let i=open;i<source.length;i++){
  const c=source[i];
  if(quote){if(escape)escape=false;else if(c==='\\\\')escape=true;else if(c===quote)quote=null;continue}
  if(c==='"'||c==="'"||c==='\x60'){quote=c;continue}
  if(c==='{')depth++;
  if(c==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error('unterminated production helper '+name);
}
const helpers=['normalizeOddAccessory','gearModifiers','equipItem'].map(extract).join('\n');
function fixture(){
 const state={power:10,armor:4,spellBonus:2,inventory:[],equipment:{}};
 const context={state,supplies:{'odd-toe-ring':{name:'Toe ring'},'odd-button':{name:'Button'}}};
 vm.runInNewContext(helpers+';globalThis.api={equipItem,gearModifiers}',context);
 return {state,api:context.api};
}
test('equipping a weapon applies its modifiers and records exactly one weapon slot',()=>{
 const f=fixture(),blade={id:'blade',slot:'weapon',mods:{power:7},qty:1};
 f.state.inventory.push(blade);f.api.equipItem(blade);
 assert.equal(f.state.equipment.weapon,'blade');assert.equal(f.state.power,17);
 assert.deepEqual(Object.keys(f.state.equipment),['weapon']);
});
test('replacing a weapon removes old modifiers before applying the new item',()=>{
 const f=fixture(),a={id:'a',slot:'weapon',mods:{power:7,armor:2},qty:1},b={id:'b',slot:'weapon',mods:{power:3,spellBonus:5},qty:1};
 f.state.inventory.push(a,b);f.api.equipItem(a);f.api.equipItem(b);
 assert.equal(f.state.equipment.weapon,'b');assert.equal(f.state.power,13);
 assert.equal(f.state.armor,4);assert.equal(f.state.spellBonus,7);
 assert.equal(Object.values(f.state.equipment).filter(id=>id==='a'||id==='b').length,1);
});
test('equipping the same item toggles it off and restores base stats',()=>{
 const f=fixture(),item={id:'ward',slot:'armor',mods:{armor:8,power:-2},qty:1};
 f.state.inventory.push(item);f.api.equipItem(item);f.api.equipItem(item);
 assert.equal(f.state.equipment.armor,undefined);assert.equal(f.state.armor,4);assert.equal(f.state.power,10);
});
test('weapon, armor and charm slots remain independent when each is equipped',()=>{
 const f=fixture(),items=[
  {id:'knife',slot:'weapon',mods:{power:4},qty:1},
  {id:'mail',slot:'armor',mods:{armor:6},qty:1},
  {id:'charm',slot:'charm',mods:{spellBonus:9},qty:1}
 ];
 f.state.inventory.push(...items);for(const item of items)f.api.equipItem(item);
 assert.deepEqual(JSON.parse(JSON.stringify(f.state.equipment)),{weapon:'knife',armor:'mail',charm:'charm'});
 assert.equal(f.state.power,14);assert.equal(f.state.armor,10);assert.equal(f.state.spellBonus,11);
});
