'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('let progressionNotice=null;'),end=source.indexOf('function updateProgressionNotice()',start);
assert.ok(start>=0&&end>start);
test('consecutive level gains preserve stats and announce one aggregated reward without replay',()=>{
 const state={floor:4,level:1,xp:400,nextXp:100,maxHp:100,hp:30,maxMp:35,mp:5,power:8,skillPoints:1};
 const logs=[],toasts=[],voices=[],sounds=[],awards=[];
 const ctx={state,performance:{now:()=>100},progressionXp:level=>Math.round(100+38*(level-1)+7*(level-1)**2),restoreHealth:amount=>{state.hp=state.maxHp},feed:v=>logs.push(v),notify:v=>toasts.push(v),unlock:v=>awards.push(v),beep:()=>sounds.push(true),window:{dungeonHostVoice:{speak:(...args)=>voices.push(args)}}};
 const api=vm.runInNewContext(source.slice(start,end)+';({checkLevel,notice:()=>progressionNotice})',ctx);
 api.checkLevel();assert.equal(state.level,3);assert.equal(state.skillPoints,3);assert.equal(state.maxHp,124);assert.equal(state.hp,124);assert.equal(state.power,12);assert.equal(state.maxMp,43);assert.equal(state.mp,43);
 assert.deepEqual(toasts,['LEVEL 3 · +2 SP · 3 SP AVAILABLE']);assert.equal(logs.length,1);assert.equal(awards.length,1);assert.equal(sounds.length,1);assert.equal(voices.length,1);assert.equal(voices[0][1],'ambient');
 assert.equal(api.notice().gained,2);api.checkLevel();assert.equal(toasts.length,1);assert.equal(voices.length,1);
});
