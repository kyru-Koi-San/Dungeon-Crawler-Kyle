'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('December combat, art, companion, loot and navigation requirements stay in the master checklist',()=>{
 const text=fs.readFileSync('MASTER_CHECKLIST.md','utf8');
 const entries=[...text.matchAll(/^- \[([ x])\] (?:- \[[ x]\] )?(\d\d\.\d\d) (.+)$/gm)];
 const byId=new Map(entries.map(([,checked,id,line])=>[id,line]));
 assert.equal(byId.size,entries.length,'duplicate requirement IDs');
 assert.equal(entries.length,Number(text.match(/Total tracked requirements: (\d+)/)[1]));
 assert.equal(entries.filter(([,mark])=>mark==='x').length,Number(text.match(/Tested and verified: (\d+)/)[1]));
 for(const [id,topic] of Object.entries({
  '03.06':/three-dimensional|2.5D/i,'03.07':/obstacle|collision/i,'04.02':/collision/i,
  '05.05':/Expedition 33/i,'05.14':/strength.*mana/i,'05.15':/weakness.*critical/i,'06.15':/dramatic/i,
  '09.15':/rare items.*pet/i,'20.09':/level 1.*larger/i,'17.03':/loot.box/i,'17.07':/reward.*once/i,
  '17.09':/add to bag.*equip now.*leave your shit/i,'17.13':/side by side/i,'23.07':/back/i,'23.10':/black/i
 }))assert.match(byId.get(id)||'',topic,id);
});
