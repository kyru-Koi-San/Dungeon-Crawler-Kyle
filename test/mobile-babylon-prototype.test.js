const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pagePath = path.join(root, 'prototype/mobile-floor1/index.html');
const scriptPath = path.join(root, 'prototype/mobile-floor1/prototype.js');
const stylePath = path.join(root, 'prototype/mobile-floor1/prototype.css');

test('mobile Babylon prototype is isolated from the campaign runtime', () => {
  const html = fs.readFileSync(pagePath, 'utf8');
  assert.match(html, /id="renderCanvas"/);
  assert.match(html, /id="stick"/);
  assert.match(html, /id="run"/);
  assert.match(html, /id="interact"/);
  assert.match(html, /babylon\.js/);
  assert.match(html, /prototype\.js/);
  assert.doesNotMatch(html, /<script[^>]+game\.js/);
  assert.doesNotMatch(html, /<script[^>]+multiplayer\.js/);
});

test('mobile Babylon prototype provides WebGL2, touch, shadows and rollback messaging', () => {
  const js = fs.readFileSync(scriptPath, 'utf8');
  const css = fs.readFileSync(stylePath, 'utf8');
  assert.match(js, /getContext\('webgl2'/);
  assert.match(js, /moveWithCollisions/);
  assert.match(js, /updateOcclusion/);
  assert.match(js, /ground\.receiveShadows\s*=\s*true/);
  assert.match(js, /pointerdown/);
  assert.match(js, /pointermove/);
  assert.match(js, /current game is unchanged/);
  assert.match(css, /@media\(max-width:650px\)/);
});
