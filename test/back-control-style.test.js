'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('style.css','utf8');
test('23.10 menu, nested and combat Back controls use black styling and visible focus',()=>{
 assert.match(css,/#modalClose,button\\[id\\$="Back"\\],button\\[id\\$="back"\\],button\\[data-boss="back"\\]\\{background:#080808!important;color:#fff2ce!important;border:1px solid #aaa!important;min-height:44px\\}/);
 assert.match(css,/#modalClose:focus-visible,#inspectBack:focus-visible\\{outline:3px solid #ffdb86;outline-offset:-4px\\}/);
});
