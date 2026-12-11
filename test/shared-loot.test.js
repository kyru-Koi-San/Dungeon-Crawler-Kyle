'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
function section(from,to){
 const a=source.indexOf(from),b=source.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a,from);return source.slice(a,b);
}
const state={inventory:[],equipment:{}};
const rewardCatalog=[
 {id:'dock-knife',name:'Dock knife',slot:'weapon',mods:{power:3}},
 {id:'rail-hammer',name:'Rail hammer',slot:'weapon',mods:{power:6,armor:-2}},
 {id:'ember-tea',name:'Ember tea',effect:'buff'}
];
const supplies={tonic:{name:'Health tonic',desc:'Restores health.'}};
const api=vm.runInNewContext([
 section('const safeAttr=','const canvas='),
 section('function gearModifiers(','function showComparison('),
 section('const forgeRunes=','function forgeRuneQuote('),
 section('const socketGems=','function socketQuote('),
 section('function rankedModifiers(','function variedRoomSpec('),
 section('function canonicalDrop(','function requestGuestDrop('),
 section('function gearComparison(','function revealBoxReward('),
 section('function incomingLootItem(','function drawLoot('),
 section('function itemArt(','function equippedCondition('),
 '({incomingLootItem,lootComparisonMarkup,itemArt,gearComparison})'
].join('\n'),{state,rewardCatalog,supplies,lootNames:{gold:'Gold coins'}});
const {incomingLootItem,lootComparisonMarkup,itemArt,gearComparison}=api;
function row(id,extra={}){return {id,qty:1,index:0,key:'0',name:'Fallen goblin',...extra}}
test('field loot reconstructs ranked, runed and socketed gear without confusing the source with the item name',()=>{
 const cases=[['dock-knife-3',7,'Dock knife'],['dock-knife-3-rune-ember',10,'Dock knife · Ember'],['dock-knife-3-rune-ember-gem-ruby',12,'Dock knife · Ember · Ruby']];
 for(const [id,power,name] of cases){
  const raw=row(id),before=JSON.stringify(raw),item=incomingLootItem(raw);
  assert.equal(item.name,name);assert.equal(item.slot,'weapon');assert.equal(item.rank,3);assert.equal(item.mods.power,power);assert.equal(itemArt(item),'dock-knife');
  assert.equal(JSON.stringify(raw),before);
 }
});
test('comparison uses only worn same-slot gear, includes negative modifiers, and does not mutate inventory',()=>{
 state.inventory=[{id:'dock-knife-3',name:'Worn knife',slot:'weapon',rank:3,mods:{power:7},qty:1},{id:'dock-knife-5',name:'Unused knife',slot:'weapon',rank:5,mods:{power:11},qty:1}];
 state.equipment={weapon:'dock-knife-3'};
 const before=JSON.stringify(state),html=lootComparisonMarkup(incomingLootItem(row('rail-hammer-1')));
 assert.match(html,/Worn knife/);assert.doesNotMatch(html,/Unused knife|<select/);assert.match(html,/class="loss">-1/);assert.match(html,/class="loss">-2/);
 assert.equal(JSON.stringify(state),before);
});
test('empty slots, identical gear and supplies have meaningful comparison output',()=>{
 state.inventory=[];state.equipment={};
 const found=incomingLootItem(row('dock-knife-1'));
 assert.match(lootComparisonMarkup(found),/Unarmed/);assert.match(lootComparisonMarkup(found),/class="gain">\+3/);
 state.inventory=[{...found,qty:1}];state.equipment={weapon:found.id};
 assert.doesNotMatch(lootComparisonMarkup(found),/class="(?:gain|loss)"/);
 assert.match(lootComparisonMarkup(incomingLootItem(row('tonic'))),/No equipped slot/);
 assert.match(incomingLootItem(row('ember-tea-2')).desc,/Gain 4 power/);
});
test('comparison escapes custom equipment names and abilities',()=>{
 state.inventory=[];state.equipment={};
 const html=lootComparisonMarkup({id:'test',name:'<script>',slot:'weapon',mods:{power:1},ability:'<img src=x>'});
 assert.match(html,/&lt;script&gt;/);assert.match(html,/&lt;img src=x&gt;/);assert.doesNotMatch(html,/<script>|<img src=x>/);
});

test('field loot binds every row and take-all using the correct selector helper',()=>{
 const buttons=[{dataset:{take:'0'}},{dataset:{take:'1'}}],actions={takeAll:{},leaveLoot:{}},taken=[],inspected=[];
 const rows=[row('dock-knife-1'),row('tonic',{key:'1'})];
 const draw=vm.runInNewContext(section('function drawLoot(','function finishLoot(')+'\ndrawLoot',{
  safeAttr:String,incomingLootItem,lootIcons:{},showModal:()=>{},
  $:selector=>actions[selector.slice(1)],$$:selector=>{assert.equal(selector,'[data-take]');return buttons},
  partyGuest:()=>false,transferLoot:key=>taken.push(key),closeModal:()=>{},
  inspectItem:(item,label,action,options)=>inspected.push({item,label,action,options})
 });
 draw({name:'Remains',rows},true);
 buttons[0].onclick();buttons[1].onclick();
 assert.equal(inspected.length,2);assert.equal(inspected[0].item.id,'dock-knife-1');
 assert.equal(inspected[0].options.allowLeave,true);assert.match(inspected[1].label,/Add to bag/);
 assert.equal(taken.length,0);inspected[0].action();actions.takeAll.onclick();
 assert.deepEqual(taken,['0','all']);
});

test('inventory, field loot and box reveals render one shared pair of art cards without duplicating icons',()=>{
 state.inventory=[{id:'rail-hammer-1',name:'Rail hammer',slot:'weapon',rank:1,mods:{power:6,armor:-2},qty:1}];
 state.equipment={weapon:'rail-hammer-1'};
 const found=incomingLootItem(row('dock-knife-2'));
 for(const [name,owned,reveal] of [['SELECTED ITEM',true,false],['FOUND GEAR',false,false],['NEW REWARD',false,true]]){
  const html=gearComparison(found,name,owned,reveal);
  assert.equal((html.match(/<img /g)||[]).length,2);
  assert.match(html,/item-art\.svg#rail-hammer/);assert.match(html,/item-art\.svg#dock-knife/);
  assert.match(html,new RegExp(name));assert.match(html,/CURRENTLY EQUIPPED/);
  assert.match(html,/class="loss">-1/);assert.match(html,/class="gain">\+2/);
  assert.doesNotMatch(html,/<select/);
  assert.equal(html.includes('id="rewardComparison"'),reveal);
  assert.ok(html.includes(owned?'Equipped versus selected item':'Equipped versus incoming loot'));
 }
 const supply=gearComparison(incomingLootItem(row('tonic')),'FOUND GEAR');
 assert.match(supply,/No equipped slot/);assert.doesNotMatch(supply,/<img /);
});
