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
