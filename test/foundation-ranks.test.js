'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function normalizeFoundationRanks('),end=source.indexOf('const openPaths=',start);
assert.ok(start>=0&&end>start);
const {normalizeFoundationRanks,trainFoundation,foundationRankLabel}=vm.runInNewContext(source.slice(start,end)+';({normalizeFoundationRanks,trainFoundation,foundationRankLabel})');
test('legacy foundation migration never reapplies bonuses or invents prior purchases',()=>{
 const s={guildTrained:true,skillPoints:2,power:50,armor:20,maxHp:240,level:10};
 normalizeFoundationRanks(s);assert.equal(s.foundationRanksLegacy,true);assert.equal(foundationRankLabel(s,'power'),'Tracked rank 0');assert.equal(s.power,50);
 assert.equal(trainFoundation(s,'power'),true);assert.equal(trainFoundation(s,'armor'),true);
 assert.equal(s.skillPoints,0);assert.equal(s.power,52);assert.equal(s.maxHp,255);assert.equal(s.armor,21);assert.equal(s.level,10);
 assert.equal(trainFoundation(s,'power'),false);
 const restored=JSON.parse(JSON.stringify(s));normalizeFoundationRanks(restored);assert.equal(foundationRankLabel(restored,'armor'),'Tracked rank 1');assert.equal(restored.maxHp,255);
});
test('fresh ranks are exact and invalid training cannot spend points',()=>{
 const s={guildTrained:true,skillPoints:1,power:8,armor:0,maxHp:100,foundationRanks:{power:0,armor:0},foundationRanksLegacy:false};
 assert.equal(foundationRankLabel(s,'power'),'Rank 0');assert.equal(trainFoundation(s,'unknown'),false);assert.equal(s.skillPoints,1);
 s.dead=true;assert.equal(trainFoundation(s,'armor'),false);s.dead=false;
 s.guildTrained=false;assert.equal(trainFoundation(s,'power'),false);s.guildTrained=true;
 assert.equal(trainFoundation(s,'power'),true);assert.equal(foundationRankLabel(s,'power'),'Rank 1');assert.equal(s.power,10);assert.equal(s.skillPoints,0);
});
