'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
const start=source.indexOf('const earlyCreatureDeathStyles='),end=source.indexOf('function drawCorpseSprite(',start);
assert.ok(start>=0&&end>start,'corpse presentation helpers must remain testable');
const api=vm.runInNewContext(source.slice(start,end)+';({deathStyle,creatureDeathPhase})',{enemySprite:e=>e.sprite});

const species=[
 ['sewer-rat','rat-fall'],['dingo','canine-fall'],['goblin','goblin-fall'],['mire-leprechaun','mire-fall'],['flood-grub','grub-fall'],
 ['drone','machine'],['golem','machine'],['automaton','machine'],
 ['skeleton','bones'],['bone-champion','bones'],
 ['wraith','spirit'],['ghost','spirit'],
 ['grub','ooze'],['ink-ooze','ooze'],['mimic','ooze'],
 ['spider','shell'],['beetle','shell'],['scorpion','shell'],['crab','shell'],['mite','shell'],
 ['bat','winged'],['moth','winged'],
 ['rat','beast'],['dingo-hound','beast'],['jackal','beast'],['toad','beast'],['salamander','beast'],['rope-stalker','beast'],['eel','beast'],
 ['unlisted','fallen']
];

test('mob realism: corpse presentation classifies every tracked visual family deliberately',()=>{
 for(const [sprite,expected] of species)assert.equal(api.deathStyle({sprite}),expected,sprite+' corpse style');
 assert.equal(api.deathStyle({sprite:'goblin',hostileCrawler:true}),'crawler');
 assert.equal(api.deathStyle({sprite:'dingo',boss:true}),'beast','bosses retain the broad family style rather than early-floor collapse');
});

test('corpse settle timing is bounded, deterministic and reduced-motion safe for every style',()=>{
 const styles=[...new Set(species.map(([,style])=>style)),'crawler'];
 for(const style of styles){
  const start=api.creatureDeathPhase(style,0),middle=api.creatureDeathPhase(style,start.duration/2),finish=api.creatureDeathPhase(style,start.duration);
  assert.equal(start.t,0,style+' begins at the living pose');
  assert.equal(middle.t,.5,style+' advances monotonically');
  assert.equal(middle.ease,.5,style+' uses a stable midpoint');
  assert.equal(finish.t,1,style+' reaches a settled pose');
  for(const reduced of [true,false]){
   const p=api.creatureDeathPhase(style,0,reduced);
   if(reduced)assert.equal(p.t,1,style+' settles immediately with reduced motion');
  }
  for(const age of [NaN,Infinity,-1])assert.equal(api.creatureDeathPhase(style,age).t,1,style+' handles invalid or stale clocks safely');
 }
});
