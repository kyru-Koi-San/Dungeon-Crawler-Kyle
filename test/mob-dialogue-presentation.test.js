'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const game=fs.readFileSync('game.js','utf8'),css=fs.readFileSync('style.css','utf8');
test('06.15 ordinary mob dialogue floats above the selected creature, not in the battle menu',()=>{
 const start=game.indexOf('function encounterScreen('),end=game.indexOf('function ',start+12);
 assert.ok(start>=0&&end>start);
 const encounter=game.slice(start,end);
 assert.ok(encounter.indexOf('class="mob-speech"')>0&&encounter.indexOf('class="mob-speech"')<encounter.indexOf('class="duel-health"'));
 assert.match(encounter,/<div class="mob-speech" role="status" aria-live="polite">/);
 assert.doesNotMatch(encounter,/boss-speech/);
 assert.match(css,/\.mob-speech\{position:absolute;left:50%;bottom:calc\(100% - 4px\)/);
 assert.match(css,/\.mob-speech::after/);
});

test('06.15 changing to a guardian or miniboss clears the previous mob speech bubble',()=>{
 const start=game.indexOf('function encounterScreen('),end=game.indexOf('function ',start+12),encounter=game.slice(start,end);assert.ok(encounter.includes('battle.speech=(!enemy.boss&&!enemy.optionalMiniboss)?mobRemark(enemy,battle.turn,battle.lastCritical):null'));
});

test('06.15 dialogue refreshes when a different creature occupies the same entity slot',()=>{
 const start=game.indexOf('function encounterScreen('),end=game.indexOf('function ',start+12);
 const encounter=game.slice(start,end);
 assert.ok(encounter.includes('battle.speechEnemy!==enemy||battle.speakerIndex!==entities.indexOf(enemy)||battle.speechTurn!==battle.turn'));
 assert.ok(encounter.includes('battle.speechEnemy=enemy'));
});
