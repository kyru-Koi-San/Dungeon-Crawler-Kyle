'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),engine=require('./engine');
test('survey outcomes are bounded, deterministic and apply only once',()=>{
 const e=engine();
 for(let n=0;n<3;n++){
  const profile=e.introSurveyProfile([n,n,n,n,n,1]);
  assert.equal(profile.trait,['endurance','strength','caution'][n]);
  assert.equal(profile.hp+8*profile.power+8*profile.armor,8);
  assert.equal(e.affinityBonus(profile,'kick',null),1);
  assert.equal(e.affinityBonus(profile,'punch',null),0);
  const run={chapter:'surface',introPage:0,hp:100,maxHp:100,power:8,armor:0};
  assert.equal(e.applyIntroSurvey(run,[n,n,n,n,n,1]),true);
  const before=JSON.stringify(run);
  assert.equal(e.applyIntroSurvey(run,[n,n,n,n,n,1]),false);
  assert.equal(JSON.stringify(run),before);
 }
 assert.equal(e.introSurveyProfile([0,0,0,0,0,8]),null);
 const skipped={chapter:'surface',introPage:0,hp:100,maxHp:100,power:8,armor:0};
 assert.equal(e.applyIntroSurvey(skipped,null),true);assert.equal(skipped.hp,100);
 assert.equal(e.affinityBonus(e.introSurveyProfile([0,1,2,1,2,4]),'slash','contractblade'),1);
 assert.equal(e.applyIntroSurvey({...skipped,chapter:'mine',introSurvey:null},[0,0,0,0,0,0]),false);
});
test('self-interested scenario choices remain fictional and grant no extra stat budget',()=>{
 const e=engine(),cooperative=e.introSurveyProfile([0,0,0,0,0,1]),selfInterested=e.introSurveyProfile([0,0,0,3,3,1]);
 assert.ok(cooperative&&selfInterested);assert.equal(selfInterested.hp+8*selfInterested.power+8*selfInterested.armor,8);
 assert.equal(e.affinityBonus(selfInterested,'kick',null),1);assert.equal(Object.hasOwn(selfInterested,'answers'),false);
 assert.equal(e.introSurveyProfile([0,0,0,4,0,1]),null);assert.equal(e.introSurveyProfile([0,0,0,0,1]),null);
});
