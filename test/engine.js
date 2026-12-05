'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function engine(){
 const source=fs.readFileSync('game.js','utf8'),i=source.indexOf("if('serviceWorker' in navigator");assert.ok(i>0,'startup boundary');
 const el={getContext:()=>({}),classList:{add(){},remove(){},toggle(){}},style:{},dataset:{}};
 let stored=null;
 const context={window:{matchMedia:()=>({matches:false}),addEventListener(){}},document:{querySelector:()=>el,querySelectorAll:()=>[],addEventListener(){}},Image:class{},localStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},performance:{now:()=>0}};
 const api=vm.runInNewContext(source.slice(0,i)+`return {wallReliefRects,paintFirstFloorRelief,introSurveyProfile,applyIntroSurvey,affinityBonus,expandedMapMarkers,recordMapCityVisit,underwearProtection,physicalStrikeDamage,physicalAttackChoices,oddEquipmentFlags,itemArt,rollReward,finalizeEnemyDeaths,creatureAppearance,creatureDetailProfile,bossTurn,bossIntent,techniqueDamage,abilityCost,quantity,equipItem,applyClassBonus,battle:e=>{bossFight={e,turn:1,group:[],partyActions:{},roundId:'a'.repeat(32)}},encounter:()=>bossFight,nextFloor,chooseSubclass,trainRace,trainBranch,learned,skillPaths, floorDifficulty,guardianBalance,guardianRewardTier,progressionXp,patrolBudget,grubHatchAllowance,floorEnemy,fresh,generate,hatchGrub,moveStack,canonicalDrop,writeCampaign,load,solid,sanctuaryAt,snapshot:()=>({state,tiles,seen,entities,W,H}),setup:floor=>{state={...fresh(),floor,chapter:'mine'};bossFight=null;},quiet:()=>{render=()=>{};ai=()=>{};feed=()=>{};notify=()=>{};caption=()=>{};ridiculous=()=>{};unlock=()=>{};showModal=()=>{};closeModal=()=>{};guildIdentity=()=>{};enterHall=()=>{state.hall={index:0,x:6,y:7}};backpack=()=>{};openTab=()=>{};highlight=()=>{};bossScreen=()=>{};openDeath=()=>{};beep=()=>{};}};})()`,context);
 api.quiet();return api;
}
module.exports=engine;
