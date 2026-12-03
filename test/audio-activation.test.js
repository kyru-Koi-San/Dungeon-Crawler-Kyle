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
