'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function engine(){
 const source=fs.readFileSync('game.js','utf8'),i=source.indexOf("if('serviceWorker' in navigator");assert.ok(i>0,'startup boundary');
 const el={getContext:()=>({}),setAttribute(){},classList:{add(){},remove(){},toggle(){}},style:{},dataset:{}};
 let stored=null,now=Date.now();
 const context={clearInterval(){},setClock:value=>{now=value},window:{matchMedia:()=>({matches:false}),addEventListener(){}},document:{querySelector:()=>el,querySelectorAll:()=>[],addEventListener(){}},Image:class{},localStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},performance:{now:()=>0},Date:class extends Date{static now(){return now}}};
 const layoutProbe=`
 function measureLayout(){
  const shapes=new Set(),bands=new Set();
  const footprint=roomFootprint,band=carveCorridorBand;
  roomFootprint=(shape,...args)=>{
   if(footprint(shape,...args)){shapes.add(shape);return true}
   return false;
  };
  carveCorridorBand=(carve,x,y,width,horizontal)=>{
   bands.add(width+':'+(horizontal?'horizontal':'vertical'));
   band(carve,x,y,width,horizontal);
  };
  try{
   generate();
   return {shapes:[...shapes],bands:[...bands],theme:state.layoutTheme,version:state.layoutVersion};
  }finally{roomFootprint=footprint;carveCorridorBand=band}
 }
 `;
 const api=vm.runInNewContext(source.slice(0,i)+`${layoutProbe}return {measureLayout,checkpointEligible,checkpointHasPartyTransactions,organizeBag,sanctuaryWingLayout,sanctuaryLayoutFor,introSurveyProfile,applyIntroSurvey,affinityBonus,wallReliefRects,paintFirstFloorRelief,discoveredWallEdges,expandedMapMarkers,recordMapCityVisit,underwearProtection,physicalStrikeDamage,physicalAttackChoices,oddEquipmentFlags,itemArt,rollReward,finalizeEnemyDeaths,creatureAppearance,creatureDetailProfile,bossTurn,bossIntent,techniqueDamage,abilityCost,quantity,equipItem,applyClassBonus,battle:e=>{bossFight={e,turn:1,group:[],partyActions:{},roundId:'a'.repeat(32)}},encounter:()=>bossFight,nextFloor,arrivalRecapRemaining,recapFloor,leaveHall,setNow:value=>setClock(value),chooseSubclass,trainRace,trainBranch,learned,skillPaths, floorDifficulty,guardianBalance,guardianRewardTier,progressionXp,patrolBudget,grubHatchAllowance,floorEnemy,fresh,generate,hatchGrub,moveStack,canonicalDrop,writeCampaign,load,solid,sanctuaryAt,snapshot:()=>({state,tiles,seen,entities,W,H}),setup:floor=>{state={...fresh(),floor,chapter:'mine'};bossFight=null;},quiet:()=>{render=()=>{};ai=()=>{};feed=()=>{};notify=()=>{};caption=()=>{};ridiculous=()=>{};unlock=()=>{};showModal=()=>{};closeModal=()=>{};guildIdentity=()=>{};backpack=()=>{};openTab=()=>{};highlight=()=>{};bossScreen=()=>{};openDeath=()=>{};beep=()=>{};}};})()`,context);
 api.quiet();return api;
}
module.exports=engine;
