'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('effects-only setup unlocks audio on a gesture without starting music', async () => {
  const listeners = new Map();
  const toggles = { '#musicOn': {}, '#effectsOn': {}, '#hostVoiceOn': {}, '#hostVoiceUnavailable': {}, button: {} };
  const panel = { querySelector: selector => toggles[selector] };
  const window = { addEventListener() {} };
  const storage = new Map([['dck-music', 'off']]);
  const document = {
    hidden: false,
    querySelector: selector => selector === '#audioPanel' ? panel : {},
    addEventListener: (event, handler) => listeners.set(event, handler),
  };
  let contextRequests = 0, resumeCalls = 0;
  const audio = {
    state: 'suspended',
    async resume() {
      resumeCalls++;
      await Promise.resolve();
      this.state = 'running';
    },
  };
  runInNewContext(readFileSync('music.js', 'utf8'), {
    window, document,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval: () => assert.fail('the music scheduler must stay off'),
  });
  window.startDungeonAudio({
    context: () => { contextRequests++; return audio; },
    scene: () => 'collapse',
    setEffects: () => {},
  });
  assert.equal(contextRequests, 0);
  assert.equal(toggles['#musicOn'].checked, false);
  assert.equal(toggles['#effectsOn'].checked, true);
  listeners.get('click')();
  assert.equal(contextRequests, 1);
  assert.equal(resumeCalls, 1);
  await Promise.resolve();
  assert.equal(audio.state, 'running');
  listeners.get('click')();
  assert.equal(resumeCalls, 1);
});

test('optional Underfloor audio is spaced out and deduplicated, without silencing priority lines', () => {
  let time=0,cancelled=0;
  const spoken=[];
  const voice={name:'Device English',lang:'en-US',localService:true};
  const speech={
    getVoices:()=>[voice],
    speak:utterance=>spoken.push(utterance),
    cancel:()=>cancelled++,
  };
  const enabled={},unavailable={};
  const panel={querySelector:selector=>selector==='#hostVoiceOn'?enabled:unavailable};
  const bind=runInNewContext(readFileSync('music.js','utf8')+'\nbindDungeonHostVoice', {
    window:{speechSynthesis:speech,SpeechSynthesisUtterance:class {constructor(text){this.text=text}}},
    document:{hidden:false},
    performance:{now:()=>time},
    localStorage:{getItem:()=> 'on'},
  });
  const host=bind(panel,()=>true,()=>{});
  const finish=()=>spoken.at(-1).onend();
  const lines=()=>spoken.map(line=>line.text);
  host.speak('First quip.','ambient');
  finish();
  time=59_999;
  host.speak('Another quip.','ambient');
  assert.deepEqual(lines(),['First quip.']);
  time++;
  host.speak(' first  QUIP. ','ambient');
  host.speak('Another quip.','ambient');
  assert.deepEqual(lines(),['First quip.','Another quip.']);
  host.speak('Collapse in ten seconds.','priority');
  assert.equal(cancelled,1);
  assert.equal(lines().at(-1),'Collapse in ten seconds.');
  time+=70_000;
  host.speak('Third quip.','ambient');
  assert.equal(lines().length,3,'ambient does not interrupt even after its cooldown');
  host.speak('The stairs are open.','priority');
  assert.equal(cancelled,2);
  finish();
  time+=14_999;
  host.speak('Third quip.','ambient');
  assert.equal(lines().length,4,'priority audio leaves a quiet window');
  time++;
  host.speak('Third quip.','ambient');
  assert.equal(lines().at(-1),'Third quip.');
  enabled.checked=false;
  enabled.onchange();
  assert.equal(cancelled,3);
  host.speak('Muted priority.','priority');
  assert.equal(lines().length,5);
});
