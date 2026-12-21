const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {createHash}=require('node:crypto');

async function startUpgradeServer(previous){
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
 return {
  url:'http://127.0.0.1:'+server.address().port+'/',
  useCandidate:()=>{root=process.cwd()},
  close:async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
 };
}

test('previous release to 0.49.11 same-origin upgrade preserves campaign and replaces offline shell',async({page,context})=>{
 test.setTimeout(90000);
 const previous=process.env.DCK_PREVIOUS_ROOT;
 const previousVersion=process.env.DCK_PREVIOUS_VERSION;
 expect(['0.49.6','0.49.7','0.49.9','0.49.10','0.49.11']).toContain(previousVersion);
 const previousHasHunger=['0.49.9','0.49.10','0.49.11'].includes(previousVersion);
 expect(previous,'checkout the exact previous release before running').toBeTruthy();
 const server=await startUpgradeServer(previous);
 try{
  const url=server.url;
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
  const save=()=>page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const cacheNames=()=>page.evaluate(()=>caches.keys());
  const oldCache='dck-shell-v'+previousVersion.slice(2).replaceAll('.',''),newCache='dck-shell-v4911-crit1';
  await page.goto(url);
  await expect(page.locator('.brand small')).toContainText(previousVersion);
  await page.locator('[name=crawlerName]').fill('Upgrade Crawler');
  await page.getByRole('button',{name:'Begin on the surface'}).click();
  await page.locator('#filmSkip').click();
  await page.evaluate(hasHunger=>{
   const run=JSON.parse(localStorage.getItem('dck-final-save-v1'));
   Object.assign(run.state,{chapter:'mine',floor:1,guildTrained:true,rowanIntroduced:true,hall:null,x:5,y:5,collapseLeft:900,sanctuaries:[],safe:null,scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,hazardFloor:1,discoveryFloor:1,secretFloor:1,inventory:[{id:'odd-toe-ring',name:'Toe Ring of Brutality',qty:2},{id:'odd-button',name:'Unremarkable Button',qty:1},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,qty:1,mods:{power:3}},{id:'scrap',name:'Metal scrap',qty:7}],skillPoints:2,equipment:{weapon:'dock-knife-1'},gold:37});
   run.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));run.seen=run.tiles.map(row=>row.map(()=>true));run.entities=[];run.encounter=null;
   if(hasHunger)Object.assign(run.state,{hunger:42,minorHealUntil:Date.now()+180000});
   sessionStorage.setItem('dck-upgrade-fixture',JSON.stringify(run));
  },previousHasHunger);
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
  server.useCandidate();
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  await expect.poll(cacheNames,{timeout:20000}).toContain(newCache);
  await expect.poll(cacheNames,{timeout:20000}).not.toContain(oldCache);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.11');
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
  await expect(page.getByRole('meter',{name:'Hunger fullness'})).toHaveAttribute('aria-valuenow',previousHasHunger?'42':'100');
  await expect(page.locator('#collapseClock')).toHaveText(/^FLOOR COLLAPSE [0-9]{2}:[0-9]{2}$/);
  await expect(page.locator('.bottom-tabs [data-tab="skills"] .skill-point-count')).toHaveText('2 SP');
  await page.locator('#packBtn').tap();
  await page.locator('[data-bag-section="general"]').tap();
  await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
  await expect(page.locator('.bag-slot[data-slot]').filter({hasText:'Metal scrap'})).toHaveCount(0);
  await page.locator('[data-bag-section="materials"]').tap();
  await expect(page.locator('.bag-slot[data-slot]').filter({hasText:'Metal scrap'})).toBeVisible();
  await page.locator('[data-bag-section="general"]').tap();
  await page.locator('#modalClose').tap();
  await save();
  const after=await read();
  const identity=s=>({character:s.character,floor:s.floor,x:s.x,y:s.y,gold:s.gold,skillPoints:s.skillPoints,power:s.power,armor:s.armor,equipment:s.equipment,items:s.inventory.map(i=>[i.id,i.qty])});
  expect(identity(after)).toEqual(identity(before));
  expect(after.inventory.find(i=>i.id==='odd-toe-ring')).toMatchObject({slot:'toe',qty:2,mods:{}});
  expect(after.inventory.find(i=>i.id==='odd-button')).toMatchObject({slot:'pin',qty:1,mods:{}});
  if(previousHasHunger){
   expect(Math.ceil(after.hunger)).toBe(42);
   expect(after.minorHealUntil).toBe(before.minorHealUntil);
   expect(after.minorHealUntil).toBeGreaterThan(Date.now());
  }else{
   expect(after.hunger).toBeGreaterThan(99);
   expect(after.hunger).toBeLessThanOrEqual(100);
  }
  for(const asset of ['game.js','music.js','style.css','multiplayer.js']){
   const expected=createHash('sha256').update(fs.readFileSync(asset)).digest('hex');
   await expect.poll(()=>page.evaluate(async file=>{
    const response=await (await caches.open('dck-shell-v4911-crit1')).match('./'+file+'?v=04911-crit1');
    if(!response)return null;
    const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
    return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
   },asset)).toBe(expected);
  }
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.11');
  await page.locator('#packBtn').tap();
  await page.locator('[data-bag-section="general"]').tap();
  await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
  expect(identity(await read())).toEqual(identity(after));
 }finally{
  await context.setOffline(false);
  await server.close();
 }
});

test('09.15 / 20.09 a trained reward companion keeps its next lesson through the 0.49.10 upgrade',async({page})=>{
 test.skip(process.env.DCK_PREVIOUS_VERSION!=='0.49.10','Reward companions were introduced in 0.49.10');
 const server=await startUpgradeServer(process.env.DCK_PREVIOUS_ROOT);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const cacheNames=()=>page.evaluate(()=>caches.keys());
 const pet={species:'rabbit',name:'Fern',crawler:true,rewardPet:true,level:2,wins:10,hp:26};
 const reward={kind:'reward',x:6,y:5,cx:8,cy:5,dx:1,dy:0,approachX:5,approachY:5,
  opened:true,claimed:true,gear:'storm-glass-3',species:'rabbit'};
 try{
  await page.goto(server.url);
  await expect(page.locator('.brand small')).toContainText('0.49.10');
  await page.getByRole('button',{name:'Begin on the surface'}).click();
  await page.locator('#filmSkip').click();
  await page.evaluate(({pet,reward})=>{
   const run=JSON.parse(localStorage.getItem('dck-final-save-v1'));
   Object.assign(run.state,{chapter:'mine',floor:2,guildTrained:true,rowanIntroduced:true,hall:null,x:8,y:5,collapseLeft:850,
    safe:null,sanctuaries:[],scenery:[],rivals:[],patrolFloor:2,rivalFloor:2,hazardFloor:2,discoveryFloor:2,secretFloor:2,
    guardianRecord:[],secrets:[reward],pet,inventory:[{id:reward.gear,name:'Stormglass pendant',qty:1,rank:3,slot:'charm'}]});
   run.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
   run.seen=run.tiles.map(row=>row.map(()=>true));
   run.entities=[];
   run.encounter=null;
   sessionStorage.setItem('dck-warm-reward-fixture',JSON.stringify(run));
  },{pet,reward});
  await page.addInitScript(()=>{
   const fixture=sessionStorage.getItem('dck-warm-reward-fixture');
   if(!fixture)return;
   localStorage.setItem('dck-final-save-v1',fixture);
   sessionStorage.removeItem('dck-warm-reward-fixture');
  });
  const companions=page.locator('.bottom-tabs [data-tab="companions"]');
  const body=page.locator('#companionBody');
  const lesson=page.locator('#trainRewardPet');
  const assertReward=async()=>{
   const state=await read();
   expect(state.guardianRecord).toEqual([]);
   expect(state.secrets[0]).toMatchObject(reward);
   expect(state.inventory.filter(item=>item.id===reward.gear)).toMatchObject([{qty:1,rank:3,slot:'charm'}]);
   await expect(page.locator('.pad-interact')).not.toHaveAttribute('aria-label',/Claim/);
   return state.pet;
  };
  await page.reload({waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await expect.poll(cacheNames).toContain('dck-shell-v4910');
  expect(await assertReward()).toMatchObject(pet);
  await companions.tap();
  await expect(lesson).toHaveText('Train to level 3');
  await expect(lesson).toBeEnabled();
  server.useCandidate();
  await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update()});
  await expect.poll(cacheNames,{timeout:20000}).toContain('dck-shell-v4911-crit1');
  await expect.poll(cacheNames,{timeout:20000}).not.toContain('dck-shell-v4910');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.11');
  expect(await assertReward()).toMatchObject(pet);
  await companions.tap();
  await expect(body).toContainText('Fern');
  await expect(body).toContainText('5 / 5 victories');
  await expect(lesson).toHaveText('Train to level 3');
  await lesson.tap();
  await expect(body).toContainText('Level 3');
  await expect(lesson).toBeDisabled();
  await page.reload({waitUntil:'domcontentloaded'});
  expect(await assertReward()).toMatchObject({...pet,level:3,hp:32});
  await companions.tap();
  await expect(body).toContainText('0 / 5 victories');
  await expect(lesson).toBeDisabled();
 }finally{await server.close()}
});

test('previous release arrival recap survives an in-place 0.49.11 upgrade',async({page,context})=>{
 test.setTimeout(90_000);
 const previous=process.env.DCK_PREVIOUS_ROOT,version=process.env.DCK_PREVIOUS_VERSION;
 expect(previous).toBeTruthy();
 expect(['0.49.6','0.49.7','0.49.9','0.49.10']).toContain(version);
 const server=await startUpgradeServer(previous);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const oldCache='dck-shell-v'+version.slice(2).replaceAll('.','');
 const cachesOnPage=()=>page.evaluate(()=>caches.keys());
 try{
  await page.goto(server.url);
  await expect(page.locator('.brand small')).toContainText(version);
  await page.locator('[name=crawlerName]').fill('Recap Upgrade');
  await page.getByRole('button',{name:'Begin on the surface'}).click();
  await page.locator('#filmSkip').click();
  await page.evaluate(()=>{
   const save=JSON.parse(localStorage.getItem('dck-final-save-v1'));
   Object.assign(save.state,{floor:1,chapter:'mine',guildTrained:true,rowanIntroduced:true,hall:null,x:5,y:5,collapseLeft:295,arena:null,sanctuaries:[],achievements:['Elevator Out of Service','Deeper down','Even Cowards Need a Break'],safe:null,scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,hazardFloor:1,discoveryFloor:1,secretFloor:1});
   save.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
   save.tiles[5][5]=3;
   save.seen=save.tiles.map(row=>row.map(()=>true));save.entities=[];save.encounter=null;
   sessionStorage.setItem('dck-recap-upgrade-fixture',JSON.stringify(save));
  });
  await page.addInitScript(()=>{
   const raw=sessionStorage.getItem('dck-recap-upgrade-fixture');
   if(raw){localStorage.setItem('dck-final-save-v1',raw);sessionStorage.removeItem('dck-recap-upgrade-fixture')}
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Interact: Descend'}).click();
  await expect.poll(async()=> (await read()).floor,{timeout:30000}).toBe(2);
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  const before=await read();
  expect(before.recapHold.fromFloor).toBe(1);
  expect(before.recapHold.endsAt).toBeGreaterThan(Date.now());
  expect(before.collapseLeft).toBe(900);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await expect.poll(cachesOnPage).toContain(oldCache);
  server.useCandidate();
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  await expect.poll(cachesOnPage,{timeout:20000}).toContain('dck-shell-v4911-crit1');
  await expect.poll(cachesOnPage,{timeout:20000}).not.toContain(oldCache);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText('0.49.11');
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  await expect(page.locator('#collapseClock')).toHaveText(/^RECAP /);
  expect((await read()).recapHold).toEqual(before.recapHold);
  expect((await read()).collapseLeft).toBe(900);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#toast')).toContainText('exit opens when the episode recap ends');
  expect((await read()).collapseLeft).toBe(900);
  // Advance the test clock only after checking the original persisted deadline.
  await page.evaluate(endsAt=>{
   const realNow=Date.now.bind(Date),offset=endsAt-realNow()+100;
   Date.now=()=>realNow()+offset;
  },before.recapHold.endsAt);
  await expect(page.locator('#toast')).toContainText('RECAP ENDED');
  await expect(page.locator('#collapseClock')).toHaveText(/^FLOOR COLLAPSE /);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
  await expect.poll(async()=> (await read()).hall).toBeNull();
  expect((await read()).recapHold).toBeUndefined();
 }finally{
  await context.setOffline(false);
  await server.close();
 }
});
