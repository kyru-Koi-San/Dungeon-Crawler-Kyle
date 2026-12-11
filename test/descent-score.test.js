'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('01.09: the descent score yields to the guild score and respects the saved music toggle', () => {
  const listeners = new Map();
  const controls = { '#musicOn': {}, '#effectsOn': {}, '#hostVoiceOn': {}, '#hostVoiceUnavailable': {}, button: {} };
  const panel = { querySelector: selector => controls[selector] };
  const storage = new Map([['dck-effects', 'off']]);
  const notes = [];
  const fades = [];
  const window = { addEventListener() {} };
  const document = {
    hidden: false,
    querySelector: selector => selector === '#audioPanel' ? panel : {},
    addEventListener: (event, handler) => listeners.set(event, handler),
  };
  const makeNode = () => ({ connect() {}, disconnect() {} });
  const audio = {
    state: 'running', currentTime: 0, destination: {},
    createGain() {
      return { ...makeNode(), gain: {
        setValueAtTime() {}, exponentialRampToValueAtTime() {},
        setTargetAtTime: value => fades.push(value),
      } };
    },
    createOscillator() {
      return { ...makeNode(), frequency: {}, stop() {}, start(time) {
        const pitch = Math.round(69 + 12 * Math.log2(this.frequency.value / 440));
        notes.push({ pitch, time });
      } };
    },
  };
  let tick = null;
  const campaign = { chapter: 'descent', hall: false };
  const game = readFileSync('game.js', 'utf8');
  const sceneBinding = game.match(/\n  scene:(.+),\n  setEffects:/)?.[1];
  assert.ok(sceneBinding, 'the game supplies an audio scene binding');
  const scene = runInNewContext(sceneBinding, { state: campaign, bossFight: null });
  runInNewContext(readFileSync('music.js', 'utf8'), {
    window, document,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval(handler) { tick = handler; return 1; },
    clearInterval() { tick = null; },
    setTimeout(handler) { handler(); },
  });
  window.startDungeonAudio({ context: () => audio, scene, setEffects() {} });
  assert.equal(notes.length, 0, 'music waits for a gesture');
  listeners.get('click')();
  assert.deepEqual(notes.map(note => note.pitch), [26, 50]);
  audio.currentTime = 0.46;
  tick();
  assert.deepEqual(notes.slice(2).map(note => note.pitch), [57, 57]);
  assert.ok(Math.abs(notes[3].time - notes[2].time - 0.21) < 1e-9, 'the bell has a delayed echo');

  campaign.chapter = 'mine';
  campaign.hall = true;
  audio.currentTime = 1;
  tick();
  assert.ok(notes.length > 4, 'hall music begins on the running scheduler');
  assert.notEqual(notes[4].pitch, 26, 'the hall starts a different phrase');

  const music = controls['#musicOn'];
  music.checked = false;
  music.onchange();
  assert.equal(storage.get('dck-music'), 'off');
  assert.equal(tick, null);
  assert.deepEqual(fades, [0]);
  const notesAtMute = notes.length;
  listeners.get('click')();
  listeners.get('visibilitychange')();
  assert.equal(notes.length, notesAtMute, 'gestures and visibility events respect mute');
  music.checked = true;
  music.onchange();
  assert.equal(storage.get('dck-music'), 'on');
  assert.ok(notes.length > notesAtMute, 'reenabling music restarts the scheduler');
});
