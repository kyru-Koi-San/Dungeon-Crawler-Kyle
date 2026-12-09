'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {safeAsset,versionFrom,packagePreview}=require('../scripts/package-preview.cjs');
test('preview packager rejects external and traversal assets',()=>{
 assert.equal(safeAsset('./'),'index.html');
 assert.equal(safeAsset('./game.js?v=0499'),'game.js');
 for(const bad of ['https://example.com/evil','./../secrets','./nested/file','./..','./%2e%2e'])assert.throws(()=>safeAsset(bad));
 assert.throws(()=>versionFrom('BUILD 0.49.8 BUILD 0.49.9'));
});
test('preview includes only shell files, verified byte hashes, commit and isolated origin warning',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dck-preview-')),out=path.join(tmp,'package'),commit='a'.repeat(40);
 try{
  assert.throws(()=>packagePreview(out,'short'));
  const report=packagePreview(out,commit);
  const meta=JSON.parse(fs.readFileSync(path.join(out,'preview-build.json'),'utf8'));
  assert.equal(meta.commit,commit);assert.equal(meta.version,report.version);assert.equal(meta.assets.length,report.assets);
  for(const a of meta.assets){const bytes=fs.readFileSync(path.join(out,a.file));assert.equal(bytes.length,a.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),a.sha256)}
  assert.ok(meta.assets.some(a=>a.file==='sw.js'));
  assert.ok(meta.assets.some(a=>a.file==='game.js'));
  assert.ok(!fs.existsSync(path.join(out,'relay.js')));
  assert.match(fs.readFileSync(path.join(out,'PREVIEW-INSTRUCTIONS.txt'),'utf8'),/dedicated HTTPS origin/);
  assert.throws(()=>packagePreview(out,commit));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
