'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('style.css','utf8');
test('23.10 menu, nested and combat Back controls use black styling and visible focus',()=>{
 assert.match(css,/#modalClose,button\[id\$="Back"\],button\[id\$="back"\],button\[data-boss="back"\]\{background:#080808!important;color:#fff2ce!important;border:1px solid #aaa!important;min-height:44px\}/);
 assert.match(css,/#modalClose:focus-visible,#inspectBack:focus-visible,button\[id\$="Back"\]:focus-visible,button\[id\$="back"\]:focus-visible,button\[data-boss="back"\]:focus-visible\{outline:3px solid #f0c879;outline-offset:2px\}/);
});
