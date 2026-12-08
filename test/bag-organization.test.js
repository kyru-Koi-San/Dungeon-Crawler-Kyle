'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
test('organizeBag is non-mutating, deterministic and ranks equal names before pagination',()=>{
 const e=engine(),items=[{id:'z',name:'Torch',qty:2},{id:'b',name:'dock knife',rank:1,qty:3},{id:'a',name:'Dock knife',rank:3,qty:1},{id:'c',name:'Dock knife',rank:3,qty:2},...Array.from({length:15},(_,i)=>({id:'s'+i,name:'Supply '+String(15-i).padStart(2,'0'),qty:1}))];
 const before=JSON.stringify(items),sorted=e.organizeBag(items);
 assert.equal(JSON.stringify(items),before);assert.notStrictEqual(sorted,items);
 assert.deepEqual(Array.from(sorted.slice(0,3),i=>i.id),['a','c','b']);
 assert.deepEqual(Array.from(sorted.slice(3,-1),i=>i.name),Array.from({length:15},(_,i)=>'Supply '+String(i+1).padStart(2,'0')));
 assert.equal(sorted.at(-1).id,'z');assert.strictEqual(sorted[0],items[2]);
});

test('stack transfers reject invalid quantities and preserve exact ownership and metadata',()=>{
 const e=engine(),item={id:'test-ring',name:'Ring',slot:'toe',rank:2,qty:5,mods:{power:3}},from=[item],to=[];
 assert.equal(e.transferableQuantity(from,item,1),4);
 assert.equal(e.transferableQuantity(from,item,1,2),2);
 for(const q of [0,-1,1.5,NaN,Infinity,'2',6])assert.equal(e.moveStack(from,to,item,q),false);
 assert.equal(item.qty,5);assert.equal(to.length,0);
 assert.equal(e.moveStack(from,to,item,2),true);
 assert.equal(item.qty,3);assert.equal(to[0].qty,2);assert.equal(to[0].rank,2);assert.equal(to[0].mods.power,3);
 assert.equal(e.moveStack(from,to,item,2),true);assert.equal(item.qty,1);assert.equal(to[0].qty,4);
 assert.equal(e.transferableQuantity(from,item,1),0);
 assert.equal(e.moveStack(to,from,to[0],4),true);
 assert.equal(item.qty,5);assert.equal(to.length,0);
 assert.equal(e.transferableQuantity([],item),0);
});
