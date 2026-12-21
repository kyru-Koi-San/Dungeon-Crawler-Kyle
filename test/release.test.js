'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
const {shell, cache}=vm.runInNewContext(sw+'\n;({shell:FILES, cache:CACHE})',{self:{addEventListener(){}}});
test('every precached asset exists and is nonempty',()=>{
 for(const url of shell){const p=url.split('?')[0];if(p==='./')continue;assert.ok(fs.statSync(p).isFile(),p);assert.ok(fs.statSync(p).size>0,p)}
});
test('release versions and offline cache references agree',()=>{
 const build=html.match(/BUILD (\d+)\.(\d+)\.(\d+)(-[a-z0-9]+)?/);assert.ok(build);
 const version=build[1]+build[2].padStart(2,'0')+build[3];const expected=version.padStart(4,'0');
 const suffix=build[4]||'';
 assert.equal(cache,'dck-shell-v'+Number(expected)+suffix);
 const labels=Array.from(html.matchAll(/BUILD (\d+\.\d+\.\d+(?:-[a-z0-9]+)?)/g),match=>match[1]);
 assert.equal(labels.length,2);
 assert.ok(labels.every(label=>label===labels[0]));
 for(const file of ['game.js','multiplayer.js','music.js','style.css']){const url=file+'?v='+expected+suffix;assert.ok(html.includes(url+'"'),url);assert.ok(shell.includes('./'+url),url)}
});
test('manifest entry and icons exist',()=>{
 assert.ok(fs.existsSync(manifest.start_url));assert.equal(manifest.display,'standalone');for(const icon of manifest.icons)assert.ok(fs.statSync(icon.src).size>0)
});

test('a versioned shell asset reads from the installed cache before the network',async()=>{
 const handlers={},scope='https://example.test/game/',asset=shell.find(u=>u.startsWith('./game.js?')),saved={source:'installed'};
 let network=0,result;
 vm.runInNewContext(sw,{URL,self:{registration:{scope},location:{origin:new URL(scope).origin},addEventListener:(name,fn)=>{handlers[name]=fn}},
  caches:{open:async name=>{assert.equal(name,cache);return {match:async request=>request.url===new URL(asset,scope).href?saved:undefined}}},
  fetch:async()=>{network++;throw Error('unexpected network fetch')}});
 handlers.fetch({request:{url:new URL(asset,scope).href,method:'GET',mode:'cors'},respondWith:p=>{result=p}});
 assert.equal(await result,saved);
 assert.equal(network,0);
});
