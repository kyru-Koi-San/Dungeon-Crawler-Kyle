'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('01.08: the collapse mixer cancels layered effects and does not depend on music', () => {
  const listeners = new Map();
  const controls = { '#musicOn': {}, '#effectsOn': {}, '#hostVoiceOn': {}, '#hostVoiceUnavailable': {}, button: {} };
  const panel = { querySelector: key => controls[key] };
  const storage = new Map([['dck-music', 'off']]);
  const window = { addEventListener() {} };
  const document = {
    hidden: false,
    querySelector: key => key === '#audioPanel' ? panel : {},
    addEventListener: (event, handler) => listeners.set(event, handler),
  };
  const voices = [];
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  const makeVoice = kind => {
    const voice = { ...node(), kind, frequency: param(), stops: [],
      start(time) { this.startTime = time; }, stop(time) { this.stops.push(time); } };
    voices.push(voice);
    return voice;
  };
  const audio = {
    state: 'running', currentTime: 10, sampleRate: 48_000, destination: {},
    createOscillator: () => makeVoice('oscillator'),
    createBufferSource: () => makeVoice('noise'),
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), Q: {}, frequency: param() }),
    createBuffer: (_channels, samples) => ({ getChannelData: () => new Float32Array(samples) }),
  };
  runInNewContext(readFileSync('music.js', 'utf8'), {
    window, document,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval: () => assert.fail('the music scheduler remains off'),
  });
  window.startDungeonAudio({ context: () => audio, scene: () => 'collapse', setEffects() {} });
  assert.equal(window.dungeonSceneEffect('collapse'), false);
  listeners.get('click')();
  assert.equal(window.dungeonSceneEffect('collapse'), true);
  assert.equal(voices.length, 8);
  assert.equal(voices.filter(voice => voice.kind === 'noise').length, 5);
  assert.ok(voices.some(voice => voice.kind === 'oscillator' && voice.type === 'sine'));
  for (const voice of voices) assert.ok(voice.stops[0] > voice.startTime);
  window.stopDungeonSceneEffects();
  assert.ok(voices.every(voice => voice.stops.length === 2 && voice.stops[1] === undefined));

  assert.equal(window.dungeonSceneEffect('aftershock'), true);
  const aftershock = voices.slice(8);
  assert.equal(aftershock.length, 4);
  const effects = controls['#effectsOn'];
  effects.checked = false;
  effects.onchange();
  assert.equal(storage.get('dck-effects'), 'off');
  assert.ok(aftershock.every(voice => voice.stops.length === 2));
  assert.equal(window.dungeonSceneEffect('aftershock'), false);
  assert.equal(voices.length, 12);
  effects.checked = true;
  effects.onchange();
  document.hidden = true;
  assert.equal(window.dungeonSceneEffect('collapse'), false);
  assert.equal(storage.get('dck-music'), 'off');
});
