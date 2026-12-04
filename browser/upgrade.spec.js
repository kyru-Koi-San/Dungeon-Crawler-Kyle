const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.env.DCK_UPGRADE_ROOT;
const url='http://127.0.0.1:8001/';
const saveKey='dck-final-save-v1';
test('actual 0.48.7 to 0.48.8 service worker and saved crawler upgrade',async({page,context})=>{
 test.setTimeout(90000);
 if(!root)throw Error('DCK_UPGRADE_ROOT required');
 const live=path.join(root,'live'),old=path.join(root,'old'),candidate=path.join(root,'candidate');
 const publish=(source,workerModifiedAt)=>{
  fs.rmSync(live,{recursive:true,force:true});
  fs.cpSync(source,live,{recursive:true});
  // The two fixture releases may be copied in the same second. Give the
  // worker distinct Last-Modified values so the HTTP server can revalidate it.
  fs.utimesSync(path.join(live,'sw.js'),workerModifiedAt,workerModifiedAt);
 };
 publish(old, new Date("2026-12-02T00:00:00Z"));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const cacheKeys=()=>page.evaluate(()=>caches.keys());
 const snapshot=()=>page.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key)).state;return {name:s.character.name,chapter:s.chapter,floor:s.floor,x:s.x,y:s.y,inventory:s.inventory.map(i=>[i.id,i.qty]),equipment:s.equipment};},saveKey);
 const build=page.locator('.brand small');
 await page.goto(url);
 await expect(build).toContainText('BUILD 0.48.7');
 await page.locator('[name=crawlerName]').fill('Upgrade Crawler');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(key=>{
  const run=JSON.parse(localStorage.getItem(key));
  Object.assign(run.state,{chapter:'mine',floor:1,guildTrained:true,rowanIntroduced:true,hall:null,x:5,y:5,hp:100,maxHp:100,collapseLeft:900,safe:null,sanctuaries:[],scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,hazardFloor:1,discoveryFloor:1,secretFloor:1,inventory:[{id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,mods:{power:3},qty:1},{id:'tonic',name:'Health tonic',qty:2}],equipment:{weapon:'dock-knife-1'}});
  run.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
  run.seen=run.tiles.map(row=>row.map(()=>true));run.entities=[];run.encounter=null;
  sessionStorage.setItem('upgrade-fixture',JSON.stringify(run));
 },saveKey);
 await page.addInitScript(key=>{const fixture=sessionStorage.getItem('upgrade-fixture');if(fixture){localStorage.setItem(key,fixture);sessionStorage.removeItem('upgrade-fixture');}},saveKey);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#coords')).toHaveText('X: 05 / Y: 05');
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:15000}).toBe(true);
 await expect.poll(cacheKeys).toContain('dck-shell-v487');
 const before=await snapshot();
 expect(before).toMatchObject({name:'Upgrade Crawler',chapter:'mine',floor:1,x:5,y:5,equipment:{weapon:'dock-knife-1'}});
 expect(before.inventory).toEqual(expect.arrayContaining([['dock-knife-1',1],['tonic',2]]));
 publish(candidate, new Date("2026-12-03T00:00:00Z"));
 await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update();});
 await expect.poll(cacheKeys,{timeout:20000}).toContain('dck-shell-v488');
 await expect.poll(cacheKeys,{timeout:20000}).not.toContain('dck-shell-v487');
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(build).toContainText('BUILD 0.48.8');
 await expect(page.locator('#coords')).toHaveText('X: 05 / Y: 05');
 expect(await snapshot()).toEqual(before);
 const cache=await page.evaluate(async()=>{
  const c=await caches.open('dck-shell-v488'),keys=await c.keys(),hashes={};
  for(const name of ['game.js','music.js','style.css','multiplayer.js']){
   const response=await c.match('./'+name+'?v=0488');
   if(!response)throw Error('Missing cached '+name);
   const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
   hashes[name]=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  return {count:keys.length,hashes};
 });
 expect(cache.count).toBeGreaterThanOrEqual(29);
 for(const [name,hash] of Object.entries(cache.hashes))expect(hash).toBe(crypto.createHash('sha256').update(fs.readFileSync(path.join(candidate,name))).digest('hex'));
 await context.setOffline(true);
 try{
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(build).toContainText('BUILD 0.48.8');
  await expect(page.locator('#coords')).toHaveText('X: 05 / Y: 05');
  expect(await snapshot()).toEqual(before);
 }finally{await context.setOffline(false)}
 expect(errors).toEqual([]);
});
