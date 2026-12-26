'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8');
const begin=source.indexOf('function interactionTarget(){'),end=source.indexOf('function hiddenBossSite(',begin);
assert.ok(begin>=0&&end>begin);
function controls(){
 const opened=[],notices=[],mode={dialog:false};let safe=false;
 const state={chapter:'mine',floor:2,x:5,y:5,hall:null,sanctuaries:[]};
 const api=vm.runInNewContext(source.slice(begin,end)+';({interactionTarget,interactionButtonLabel,interact})',{
  state,animalNames:{cat:'Cat'},tile:()=>1,near:(p)=>!!p&&Math.hypot(p.x-state.x,p.y-state.y)<=2,recruitedCrawlers:()=>[],activeCourier:()=>null,courierHideout:()=>null,
  basicRefuge:q=>q?.refugeKind==='basic',atRewardRoom:()=>false,sanctuaryAt:()=>safe,window:{},bossFight:null,modalOpen:()=>false,activeLoot:null,remoteLoot:null,pauseStarted:null,
  document:{body:{classList:{contains:()=>false}},querySelector:()=>mode.dialog},notify:s=>notices.push(s),enterHall:q=>opened.push(q)
 });
 return {state,mode,opened,notices,setSafe:value=>{safe=value},...api};
}
test('Interact distinguishes the two safe-room services and opens only the nearby door',()=>{
 const {state,opened,notices,interact,interactionTarget,interactionButtonLabel}=controls();
 const basic={door:{x:6,y:5},refugeKind:'basic'},guild={door:{x:8,y:5}};
 state.sanctuaries=[guild,basic];
 assert.equal(interactionTarget().label,'Enter basic refuge');
 assert.equal(interactionButtonLabel(interactionTarget()),'Refuge');
 interact();assert.equal(opened.pop(),basic);
 state.x=9;
 assert.equal(interactionTarget().label,'Enter guild sanctuary');
 assert.equal(interactionButtonLabel(interactionTarget()),'Guild');
 interact();assert.equal(opened.pop(),guild);
 state.x=11;
 assert.equal(interactionTarget(),undefined);
 assert.equal(interactionButtonLabel(interactionTarget()),'Interact');
 interact();assert.equal(opened.length,0);assert.match(notices.at(-1),/doorway/);
});
test('an open native dialog blocks activating a nearby safe-room door',()=>{
 const {state,mode,opened,interact}=controls();
 const basic={door:{x:6,y:5},refugeKind:'basic'};state.sanctuaries=[basic];
 mode.dialog=true;interact();assert.equal(opened.length,0);
 mode.dialog=false;interact();assert.deepEqual(opened,[basic]);
});


test('wild companion interaction is suppressed inside a safe-room footprint',()=>{
 const {state,setSafe,interactionTarget}=controls();
 state.wildAnimal={x:6,y:5,species:'cat'};
 setSafe(true);
 assert.equal(interactionTarget(),undefined,'safe-room interior must not introduce a wild companion');
 setSafe(false);
 assert.equal(interactionTarget().kind,'animal','the ordinary field encounter remains available outside');
});
