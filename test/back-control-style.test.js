'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('style.css','utf8');
test('23.10 nested Back controls use black background, contrasting text and visible keyboard focus',()=>{
 assert.match(css,/button\[id\$="Back"\],button\[id\$="back"\]\{background:#080808!important;color:#f5eee2!important;border:1px solid #aaa!important;min-height:44px\}/);
 assert.match(css,/button\[id\$="Back"\]:focus-visible,button\[id\$="back"\]:focus-visible\{outline:3px solid #f0c879;outline-offset:2px\}/);
});
