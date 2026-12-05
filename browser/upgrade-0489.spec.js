const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');

test('0.49.0 to 0.49.1 same-origin upgrade preserves campaign and replaces offline shell',async({page,context})=>{
 test.setTimeout(90000);
 const previous=process.env.DCK_PREVIOUS_ROOT;
 expect(previous,'checkout the exact previous release before running').toBeTruthy();
 let root=path.resolve(previous);
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(target,(error,bytes)=>{
   if(error){res.writeHead(404).end();return}
   res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/';
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
  const save=()=>page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const cacheNames=()=>page.evaluate(()=>caches.keys());
  const oldCache='dck-shell-v490',newCache='dck-shell-v491';
  await page.goto(url);
  await expect(page.locator('.brand small')).toContainText('0.49.0');
  await page.locator('[name=crawlerName]').fill('Upgrade Crawler');
  await page.getByRole('button',{name:'Begin on the surface'}).click();
  await page.locator('#filmSkip').click();
  await page.evaluate(()=>{
   const run=JSON.parse(localStorage.getItem('dck-final-save-v1'));
   Object.assign(run.state,{chapter:'mine',floor:1,guildTrained:true,rowanIntroduced:true,hall:null,x:5,y:5,collapseLeft:900,sanctuaries:[],safe:null,scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,hazardFloor:1,discoveryFloor:1,secretFloor:1,inventory:[{id:'odd-toe-ring',name:'Toe Ring of Brutality',qty:2},{id:'odd-button',name:'Unremarkable Button',qty:1},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,qty:1,mods:{power:3}}],equipment:{weapon:'dock-knife-1'},gold:37});
   run.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));run.seen=run.tiles.map(row=>row.map(()=>true));run.entities=[];run.encounter=null;
   sessionStorage.setItem('dck-upgrade-fixture',JSON.stringify(run));
  });
  await page.addInitScript(()=>{
   const raw=sessionStorage.getItem('dck-upgrade-fixture');
   if(raw){localStorage.setItem('dck-final-save-v1',raw);sessionStorage.removeItem('dck-upgrade-fixture')}
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await expect.poll(cacheNames).toContain(oldCache);
  await save();
  const before=await read();
  expect(before.inventory.find(i=>i.id==='odd-toe-ring')).toMatchObject({slot:'toe',qty:2,mods:{}});
  expect(before.equipment).toEqual({weapon:'dock-knife-1'});
  // Switch the same HTTP origin from actual previous checkout to candidate.
  root=process.cwd();
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  await expect.poll(cacheNames,{timeout:20000}).toContain(newCache);
  await expect.poll(cacheNames,{timeout:20000}).not.toContain(oldCache);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.1');
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
  await page.locator('#packBtn').tap();
  await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
  await page.locator('#modalClose').tap();
  await save();
  const after=await read();
  const identity=s=>({character:s.character,floor:s.floor,x:s.x,y:s.y,gold:s.gold,power:s.power,armor:s.armor,equipment:s.equipment,items:s.inventory.map(i=>[i.id,i.qty])});
  expect(identity(after)).toEqual(identity(before));
  expect(after.inventory.find(i=>i.id==='odd-toe-ring')).toMatchObject({slot:'toe',qty:2,mods:{}});
  expect(after.inventory.find(i=>i.id==='odd-button')).toMatchObject({slot:'pin',qty:1,mods:{}});
  await expect.poll(()=>page.evaluate(async()=>!!(await (await caches.open('dck-shell-v491')).match('./game.js?v=0491')))).toBe(true);
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.1');
  await page.locator('#packBtn').tap();
  await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
  expect(identity(await read())).toEqual(identity(after));
 }finally{
  await context.setOffline(false);
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 }
});
