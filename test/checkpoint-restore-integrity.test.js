'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function extractFunction(source, name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name + ' exists in production source');
  const open = source.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '\`') { quote = c; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('Unterminated production function: ' + name);
}

const source = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const restoreSource = extractFunction(source, 'restoreSafeCheckpoint');

function harness({ failWrite = false } = {}) {
  const now = 1_000_000;
  const checkpoint = {
    state: {
      chapter: 'mine', floor: 2, hp: 80, maxHp: 100, dead: false,
      minorHealUntil: now + 30_000, inventory: [{ id: 'silver-pendant', qty: 1 }],
      hall: { index: 0 }, sanctuaries: [{}], collapseLeft: 700
    },
    tiles: [[1]], seen: [[true]], entities: [], encounter: null, savedAt: now - 10_000
  };
  const liveState = {
    chapter: 'mine', floor: 2, hp: 0, maxHp: 100, dead: true,
    minorHealUntil: now + 120_000, inventory: [{ id: 'silver-pendant', qty: 1 }, { id: 'rare-drop', qty: 1 }]
  };
  const oldBytes = '{"old":"authoritative-save"}';
  const writes = [];
  let stored = oldBytes, reloads = 0, notices = [];
  const context = {
    state: liveState,
    safeCheckpoint: checkpoint,
    switchingCampaign: false,
    saveKey: 'dck-final-save-v1',
    canRestoreSafeCheckpoint: () => true,
    minorHealRemaining: (s, time) => Math.max(0, Math.min(180_000, (s.minorHealUntil || 0) - time)),
    readCampaign: raw => { try { return JSON.parse(raw); } catch { return null; } },
    localStorage: {
      setItem: (key, value) => {
        writes.push({ key, value });
        if (failWrite) throw new Error('quota exceeded');
        stored = value;
      }
    },
    location: { reload: () => { reloads++; } },
    notify: message => notices.push(message),
    Date: class extends Date { static now() { return now; } },
    Math, JSON
  };
  const wrapped = '(()=>{ let state, safeCheckpoint, switchingCampaign=false; return null; })()';
  const executable = '(()=>{ let switchingCampaign=false; const state=__state; const safeCheckpoint=__checkpoint; const saveKey=__saveKey; const canRestoreSafeCheckpoint=__canRestore; const minorHealRemaining=__remaining; const readCampaign=__read; const localStorage=__storage; const location=__location; const notify=__notify; const Date=__Date; const Math=__Math; const JSON=__JSON; ' +
    restoreSource +
    '; return {run:restoreSafeCheckpoint, get switching(){return switchingCampaign;}}; })()';
  const api = vm.runInNewContext(executable, {
    __state: liveState, __checkpoint: checkpoint, __saveKey: context.saveKey,
    __canRestore: context.canRestoreSafeCheckpoint, __remaining: context.minorHealRemaining,
    __read: context.readCampaign, __storage: context.localStorage,
    __location: context.location, __notify: context.notify, __Date: context.Date,
    __Math: Math, __JSON: JSON
  });
  return { api, liveState, checkpoint, oldBytes, writes, get stored(){return stored;}, get reloads(){return reloads;}, notices };
}

test('failed checkpoint restore write preserves authoritative bytes and does not reload', () => {
  const h = harness({ failWrite: true });
  const beforeState = JSON.stringify(h.liveState);
  h.api.run();
  assert.equal(h.stored, h.oldBytes);
  assert.equal(JSON.stringify(h.liveState), beforeState);
  assert.equal(h.reloads, 0);
  assert.equal(h.api.switching, false);
  assert.match(h.notices[0], /Checkpoint restore failed/);
});

test('successful restore writes checkpoint snapshot and preserves the longer live cooldown', () => {
  const h = harness();
  h.api.run();
  assert.equal(h.writes.length, 1);
  const saved = JSON.parse(h.stored);
  assert.equal(saved.state.inventory.length, 1);
  assert.equal(saved.state.minorHealUntil, 1_120_000);
  assert.equal(saved.state.hp, 80);
  assert.equal(h.reloads, 1);
  assert.equal(h.api.switching, true);
});

test('repeated restore activation is idempotent and commits only once', () => {
  const h = harness();
  h.api.run();
  h.api.run();
  assert.equal(h.writes.length, 1, 'second activation must not write or reload again');
  assert.equal(h.reloads, 1);
});
