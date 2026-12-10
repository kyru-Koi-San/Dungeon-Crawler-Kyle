'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');

const game = fs.readFileSync('game.js', 'utf8');
const start = game.indexOf('function rowanProfile(');
const end = game.indexOf('function sanctuaryRecruit(', start);
assert.ok(start >= 0 && end > start);

test('14.06 Rowan recounts his failed Floor 13 run, resumes, and can be revisited', () => {
  const persisted = [];
  let dialogue;
  let openings = 0;
  let inductions = 0;
  const noop = () => {};
  const harness = {
    state: {chapter: 'descent', floor: 1, hall: null},
    dialogueFrame(speaker, line, profile, choices, tag) {
      openings++;
      dialogue = {speaker, line, profile, choices, tag};
    },
    persistCampaign() { persisted.push(JSON.stringify(harness.state)); },
    personalMenusLocked: () => !harness.state.guildTrained,
    hallTutorial() { inductions++; },
    guildReview: noop, onAir: noop, fieldManual: noop, closeModal: noop
  };
  const guildMaster = vm.runInNewContext(game.slice(start, end) + '\nguildMaster', harness);
  guildMaster();
  assert.equal(openings, 0, 'Rowan dialogue is only available inside the sanctuary');

  harness.state.hall = {index: 0};
  guildMaster();
  assert.equal(dialogue.speaker, 'Guild Master Rowan');
  assert.equal(dialogue.profile.race, 'Ratfolk');
  assert.equal(dialogue.profile.ratMaster, true);
  assert.match(dialogue.line, /different dungeon.*cannot tell you what lies ahead/i);
  assert.equal(dialogue.tag, 'THE SURVIVOR · 1 / 3');
  dialogue.choices[0].run();
  harness.state = JSON.parse(persisted.at(-1));
  guildMaster();
  assert.equal(dialogue.tag, 'THE SURVIVOR · 2 / 3');
  assert.match(dialogue.line, /reached floor thirteen, but I never made it past it/i);
  assert.match(dialogue.line, /serve as a guild master/i);
  dialogue.choices[0].run();
  assert.equal(dialogue.choices[0].label, 'Thank you, Rowan');
  dialogue.choices[0].run();
  const completed = JSON.parse(persisted.at(-1));
  assert.equal(completed.rowanIntroduced, true);
  assert.equal(completed.rowanIntroPage, undefined);
  assert.equal(inductions, 1);

  harness.state = {...completed, guildTrained: true};
  guildMaster();
  const review = dialogue.choices.find(choice => choice.label === 'Tell me about your old crawl');
  assert.ok(review);
  review.run();
  dialogue.choices[0].run();
  assert.equal(dialogue.tag, 'THE SURVIVOR · 2 / 3');
  assert.equal(harness.state.rowanIntroPage, undefined, 'replaying does not restore the onboarding gate');
});
