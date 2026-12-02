'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const engine=require('./engine');
test('floor one mobs are dangerous to an unequipped human',()=>{
 const e=engine();for(let i=0;i<20;i++){const mob=e.floorEnemy(1,i,0,0);assert.ok(mob.hp>=16);assert.ok(mob.atk>=5);}
});
test('physical attacks depend on weapon type',()=>{
 const e=engine();e.setup(1);
 const ids=w=>Array.from(e.physicalAttackChoices(w),m=>m[0]);
 assert.deepEqual(ids(null),['punch','kick','stomp']);
 assert.deepEqual(ids('knife'),['stab','cut']);
 assert.deepEqual(ids('hammer'),['smash','overhead']);
 assert.deepEqual(ids('bow'),['quickshot','aimedshot']);
 assert.deepEqual(ids('contractblade'),['slash','thrust']);
});
test('unusual rewards have dedicated artwork',()=>{
 const e=engine(),svg=fs.readFileSync('item-art.svg','utf8');
 for(const id of ['odd-underwear','odd-toe-ring','odd-button']){
  assert.equal(e.itemArt({id}),id);assert.ok(svg.includes('id="'+id+'"'));
 }
});
test('enchantments require ownership and compatible clothing',()=>{
 const e=engine();e.setup(1);const s=e.snapshot().state;
 s.character={shirt:'None',pants:'Underwear',shoes:'Barefoot'};
 assert.equal(e.oddEquipmentFlags().toe,false);assert.equal(e.oddEquipmentFlags().shield,false);
 s.inventory.push({id:'odd-toe-ring',qty:1},{id:'odd-underwear',qty:1});
 assert.equal(e.oddEquipmentFlags().toe,true);assert.equal(e.oddEquipmentFlags().shield,true);
 s.character.shoes='Boots';assert.equal(e.oddEquipmentFlags().toe,false);assert.equal(e.oddEquipmentFlags().shield,false);
 s.character.shoes='Barefoot';s.equipment={armor:'test'};assert.equal(e.oddEquipmentFlags().shield,false);
});

test('physical damage grants toe-ring bonus only to a valid unarmed kick',()=>{
 const e=engine(),d=e.physicalStrikeDamage;
 for(const small of [true,false]){
  const target={small};
  for(const move of ['punch','kick','stomp']){
   const plain=d(move,null,10,target,{toe:false});
   assert.equal(d(move,null,10,target,{toe:true})-plain,move==='kick'?3:0);
  }
  for(const weapon of ['knife','hammer','sword','contractblade','bow','staff']){
   assert.equal(d('kick',weapon,10,target,{toe:true}),null);
   for(const [move] of e.physicalAttackChoices(weapon)){
    assert.equal(d(move,weapon,10,target,{toe:true}),d(move,weapon,10,target,{toe:false}));
   }
  }
 }
 assert.equal(d('stomp',null,10,{small:true}),11);
 assert.equal(d('stomp',null,10,{small:false}),7);
 assert.equal(d('kick',null,10,{small:true},{toe:true}),15);
 assert.equal(d('slash',null,10,{small:true}),null);
});
