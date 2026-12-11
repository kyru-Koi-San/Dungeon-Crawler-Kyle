'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
const safeAsset=(url)=>{
 if(typeof url!=='string'||!url.startsWith('./'))throw Error('Nonlocal shell asset: '+url);
 const p=url.slice(2).split('?')[0];
 if(!p)return 'index.html';
 if(!/^[a-zA-Z0-9_.-]+$/.test(p)||p==='.'||p==='..')throw Error('Unsafe shell asset: '+url);
 return p;
};
const versionFrom=(html)=>{const versions=Array.from(html.matchAll(/BUILD (\d+\.\d+\.\d+)/g),x=>x[1]);if(!versions.length||!versions.every(v=>v===versions[0]))throw Error('Missing or conflicting release labels');return versions[0]};
function packagePreview(destination,commit){
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Expected full Git commit SHA');
 const out=path.resolve(destination);
 if(out===root||root.startsWith(out+path.sep)||fs.existsSync(out))throw Error('Preview destination must be a new directory outside the source tree or a new subdirectory');
 const html=read('index.html'),version=versionFrom(html),sw=read('sw.js');
 const {shell,cache}=vm.runInNewContext(sw+'\n;({shell:FILES,cache:CACHE})',{self:{addEventListener(){}}});
 const files=[...new Set([...Array.from(shell,safeAsset),'sw.js','index.html'])].sort();
 const manifest=JSON.parse(read('manifest.webmanifest'));
 for(const icon of manifest.icons||[])if(!files.includes(safeAsset('./'+icon.src.replace(/^\.\//,''))))throw Error('Missing manifest icon '+icon.src);
 const assets=files.map(file=>{const bytes=fs.readFileSync(path.join(root,file));if(!bytes.length)throw Error('Empty asset '+file);return {file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
 fs.mkdirSync(out,{recursive:true});
 for(const file of files)fs.copyFileSync(path.join(root,file),path.join(out,file));
 fs.writeFileSync(path.join(out,'preview-build.json'),JSON.stringify({version,commit,cache,assets,hosting:'Use an isolated HTTPS origin, not a path on the live game origin.'},null,2)+'\n');
 fs.writeFileSync(path.join(out,'PREVIEW-INSTRUCTIONS.txt'),['Dungeon Crawler Kyle '+version+' candidate', 'Commit: '+commit,'','Static preview only. This package is not a production deployment.','Host at a dedicated HTTPS origin (different scheme/host/port from the live game).','Do not host under a different path on kyru-koi-san.github.io: localStorage and cache storage are origin-wide.','Keep production saves intact. Do not clear website data. Start a new test campaign on the preview origin.','Verify preview-build.json commit before testing. Hosted relay is not included.'].join('\n')+'\n');
 return {version,commit,assets:assets.length};
}
if(require.main===module){if(process.argv.length!==4)throw Error('Usage: node scripts/package-preview.cjs NEW_DIR FULL_COMMIT_SHA');console.log(JSON.stringify(packagePreview(process.argv[2],process.argv[3])))}
module.exports={safeAsset,versionFrom,packagePreview};
