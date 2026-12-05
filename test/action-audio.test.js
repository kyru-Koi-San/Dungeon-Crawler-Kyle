'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const music=readFileSync('music.js','utf8');
const game=readFileSync('game.js','utf8');
const plan=runInNewContext(music+'\nactionSoundPlan',{window:{}});
test('action cues are distinct, short and bounded',()=>{
 const names=['box-open','field-loot','impact','slash','arrow','spell','heal','shield'];
 const signatures=new Set();
 for(const name of names){
  const p=plan(name);assert.ok(p.length>0&&p.length<=3);signatures.add(JSON.stringify(p));
  for(const [type,offset,duration,from,to,volume] of p){
   assert.ok(['tone','rumble','crash','glass','debris'].includes(type));
   assert.ok(offset>=0&&duration>0&&offset+duration<=.5);
   assert.ok(from>0&&to>0&&volume>0&&volume<=.08);
  }
 }
 assert.equal(signatures.size,names.length);
 assert.equal(plan('unknown').length,0);
});
test('action effects respect effects toggle, activation, visibility and voice budget',()=>{
 const toggles={'#musicOn':{},'#effectsOn':{},'#hostVoiceOn':{},'#hostVoiceUnavailable':{},button:{}};
 const panel={querySelector:s=>toggles[s]};
 const listeners=new Map(); const window={addEventListener(){}};
 const document={hidden:false,querySelector:s=>s==='#audioPanel'?panel:{},addEventListener:(e,h)=>listeners.set(e,h)};
 let started=0,stopped=0;
 const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({connect(){},disconnect(){},frequency:param(),start(){started++},stop(){stopped++}});
 const audio={state:'running',currentTime:0,destination:{},createOscillator:node,createGain:()=>({...node(),gain:param()})};
 const storage=new Map([['dck-music','off']]);
 runInNewContext(music,{window,document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setInterval:()=>assert.fail('music should remain off')});
 window.startDungeonAudio({context:()=>audio,scene:()=>'',setEffects(){}});
 assert.equal(window.dungeonActionEffect('heal'),false);
 listeners.get('click')();
 assert.equal(window.dungeonActionEffect('heal'),true);assert.equal(started,2);
 for(let i=0;i<7;i++)assert.equal(window.dungeonActionEffect('heal'),true);
 assert.equal(started,16);assert.equal(window.dungeonActionEffect('heal'),false);
 toggles['#effectsOn'].checked=false;toggles['#effectsOn'].onchange();
 assert.equal(window.dungeonActionEffect('heal'),false);assert.equal(stopped,32);
 toggles['#effectsOn'].checked=true;toggles['#effectsOn'].onchange();
 document.hidden=true;assert.equal(window.dungeonActionEffect('heal'),false);
});
test('reward and local loot cues run after persistence; combat cue follows turn guards',()=>{
 assert.match(game,/persistCampaign\(\);\s*window\.dungeonActionEffect\?\.\('box-open'\)/);
 assert.match(game,/persistCampaign\(\);if\(!owner\)window\.dungeonActionEffect\?\.\('field-loot'\)/);
 const turn=game.slice(game.indexOf('async function animateTurn('),game.indexOf('const guardianCounterStyles'));
 assert.ok(turn.indexOf('if(!battle||animatingTurn||state.dead)return;')<turn.indexOf('window.dungeonActionEffect'));
 assert.ok(turn.indexOf('animatingTurn=true;')<turn.indexOf('window.dungeonActionEffect'));
});
