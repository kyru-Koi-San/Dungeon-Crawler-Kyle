const {test,expect}=require('@playwright/test');
  test('startup, creator, movement and save menu',async({page})=>{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   await expect(page.locator('#creator')).toBeVisible();
   await page.locator('[name=crawlerName]').fill('Test Crawler');
   await page.locator('[name=hair]').selectOption({index:2});
   await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
   await expect(page.locator('#modal')).toBeHidden();
   await expect(page.locator('#game')).toBeVisible();
   const before=await page.locator('#coords').innerText();
   await page.locator('body').click({position:{x:5,y:5}});
   await page.keyboard.press('ArrowDown');
   await expect(page.locator('#coords')).not.toHaveText(before,{timeout:5000});
   await page.locator('#saveBtn').click();
   await expect(page.locator('#campaignPanel')).toBeVisible();
   await page.locator('#campaignPanel [data-dismiss]').click();
   await expect(page.locator('#campaignPanel')).toBeHidden();
   await page.reload();
   await expect(page.locator('#creator')).toHaveCount(0);
   expect(errors).toEqual([]);
  });

test('native touch joystick moves and resets after release',async({page})=>{
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await expect(page.locator('#modal')).toBeHidden();
 const joy=page.locator('#joystick'),knob=page.locator('#joyKnob');
 await expect(joy).toBeVisible();
 const before=await page.locator('#coords').innerText();
 await joy.evaluate(el=>{
  const b=el.getBoundingClientRect();
  const touch={identifier:7,target:el,clientX:b.left+b.width/2,clientY:b.top+b.height*.85};
  const event=new Event('touchstart',{bubbles:true,cancelable:true});
  Object.defineProperties(event,{touches:{value:[touch]},changedTouches:{value:[touch]}});
  el.dispatchEvent(event);
 });
 await expect(page.locator('#coords')).not.toHaveText(before,{timeout:5000});
 await joy.evaluate(el=>{
  const event=new Event('touchend',{bubbles:true,cancelable:true});
  Object.defineProperties(event,{touches:{value:[]},changedTouches:{value:[{identifier:7,target:el}]}});
  el.dispatchEvent(event);
 });
 await expect.poll(()=>knob.evaluate(el=>el.style.transform)).toBe('');
});

test('surface to guild induction and backpack',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 // The surface threshold and entrance hallway are separate stages.
 await page.keyboard.down('ArrowDown');
 try{await expect(page.locator('#surfaceEnter')).toBeVisible({timeout:20000})}finally{await page.keyboard.up('ArrowDown')}
 await page.locator('#surfaceEnter').click();
 await page.locator('#descentContinue').click();
 await expect.poll(async()=> (await saved()).chapter).toBe('descent');
 await page.keyboard.down('ArrowDown');
 try{await expect.poll(async()=>!!(await saved()).hall,{timeout:30000}).toBe(true)}finally{await page.keyboard.up('ArrowDown')}
 for(let i=0;i<6;i++){
  if(await page.locator('[data-conversation="0"]').isVisible())break;
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(350);
 }
 if(!await page.locator('[data-conversation="0"]').isVisible())await page.keyboard.press('e');
 await expect(page.getByRole('button',{name:'Continue listening'})).toBeVisible();
 for(let i=0;i<2;i++)await page.getByRole('button',{name:'Continue listening'}).click();
 await page.getByRole('button',{name:'Thank you, Rowan'}).click();
 for(let i=0;i<3;i++)await page.locator('[data-conversation="0"]').click();
 await page.getByRole('button',{name:'Finish induction & unlock menu'}).click();
 await expect.poll(async()=> (await saved()).guildTrained).toBe(true);
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await page.locator('#packBtn').click();
 await expect(page.locator('[data-bag-section="general"]')).toBeVisible();
 await page.locator('[data-bag-section="boxes"]').click();
 await expect(page.locator('[data-bag-section="boxes"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-bag-section="trade"]').click();
 await expect(page.locator('[data-bag-section="trade"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#modalClose').click();
 await page.reload();
 await expect.poll(async()=> (await saved()).guildTrained).toBe(true);
 expect(errors).toEqual([]);
});

test('a safe-room recap opens on time and survives reload', async ({page}) => {
 test.setTimeout(90000);
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();

 const readState = () => page.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 await page.addInitScript(() => {
  const fixture = sessionStorage.getItem('dck-recap-fixture');
  if (!fixture) return;
  localStorage.setItem('dck-final-save-v1', fixture);
  sessionStorage.removeItem('dck-recap-fixture');
 });
 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  const guild = {x: 11, y: 10, door: {x: 11, y: 8}, room: {x: 9, y: 9, w: 5, h: 4}};
  Object.assign(save.state, {
   floor: 1, chapter: 'mine', guildTrained: true, rowanIntroduced: true,
   x: guild.x, y: guild.y, collapseLeft: 307, arena: null, safe: null,
   hall: {index: 0, x: 6, y: 3, wing: 'lounge', returnX: 11, returnY: 7},
   sanctuaries: [guild], scenery: [], rivals: [], patrolFloor: 1, rivalFloor: 1,
   hazardFloor: 1, discoveryFloor: 1, secretFloor: 1
  });
  save.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2)
  );
  save.seen = save.tiles.map(row => row.map(() => true));
  save.entities = [];
  save.encounter = null;
  sessionStorage.setItem('dck-recap-fixture', JSON.stringify(save));
 });
 await page.reload();
 const television = page.getByRole('button', {name: 'Interact: Watch TV'});
 await television.click();
 await expect(page.locator('#toast')).toContainText('TV standby');
 await expect(page.locator('#rivalScene')).toHaveCount(0);

 const liveLounge = 'TV RECAP LIVE · Use the television at the north wall.';
 await expect(page.locator('#goals')).toHaveText(liveLounge, {timeout: 15000});
 const broadcastNotices = state => state.feed.filter(line => line.s.includes('Five minutes until collapse.')).length;
 const live = await readState();
 expect(live.recapAlertFloor).toBe(1);
 expect(broadcastNotices(live)).toBe(1);
 await television.click();
 await expect(page.locator('#rivalScene')).toBeVisible();
 const firstEpisode = (await readState()).season.episodes['1'];
 expect(firstEpisode.fans).toBeGreaterThan(0);
 await page.getByRole('button', {name: 'Return to your crawl'}).click();

 await page.reload();
 await expect(page.locator('#goals')).toHaveText(liveLounge);
 await television.click();
 await expect(page.locator('#rivalScene')).toBeVisible();
 const reopened = await readState();
 expect(reopened.season.episodes['1']).toEqual(firstEpisode);
 expect(broadcastNotices(reopened)).toBe(1);
 await page.getByRole('button', {name: 'Return to your crawl'}).click();

 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state.hall, {wing: 'dorm', x: 6, y: 7});
  sessionStorage.setItem('dck-recap-fixture', JSON.stringify(save));
 });
 await page.reload();
 await expect(page.locator('#goals')).toContainText('Return south to the main hall');
 await expect(television).toHaveCount(0);

 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state, {hall: null, x: 5, y: 5});
  sessionStorage.setItem('dck-recap-fixture', JSON.stringify(save));
 });
 await page.reload();
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
 await expect(page.locator('#objective')).toContainText('TV RECAP LIVE');
 await expect(television).toHaveCount(0);
 await expect(page.locator('#rivalScene')).toHaveCount(0);
});

test('offline reload retains the created crawler',async({page,context})=>{
 await page.goto('http://127.0.0.1:8000/');
 await page.locator('[name=crawlerName]').fill('Offline Crawler');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:15000}).toBe(true);
 await context.setOffline(true);
 try{
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#creator')).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.character.name)).toBe('Offline Crawler');
 }finally{await context.setOffline(false)}
});

test('guardian battle controls, victory and corpse loot',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(()=>{
  const key='dck-final-save-v1',o=JSON.parse(localStorage.getItem(key));
  Object.assign(o.state,{floor:3,chapter:'mine',guildTrained:true,hall:null,x:5,y:5,hp:100,maxHp:100,power:22,armor:12,collapseLeft:900,arena:{x:6,y:3,w:6,h:6,gates:[]},sanctuaries:[],safe:null,scenery:[],rivals:[],patrolFloor:3,rivalFloor:3,hazardFloor:3,discoveryFloor:3,secretFloor:3,achievements:['Management Has Been Terminated','Getting stronger','Scavenger'],inventory:[]});
  o.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
  o.seen=o.tiles.map(row=>row.map(()=>true));
  o.entities=[{type:'enemy',name:'Pip, Keeper of the Cage',sprite:'goblin',small:true,boss:true,alive:true,x:7,y:5,hp:45,max:45,atk:12,armor:2,xp:100,balanceVersion:1,contents:[{id:'gold',qty:9}]}];
  o.encounter=null;sessionStorage.setItem('dck-smoke-fixture',JSON.stringify(o));
 });
 // Install the fixture at document start, after any previous page's unload autosave.
 await page.addInitScript(()=>{const fixture=sessionStorage.getItem('dck-smoke-fixture');if(fixture){localStorage.setItem('dck-final-save-v1',fixture);sessionStorage.removeItem('dck-smoke-fixture')}});
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.floor)).toBe(3);
 await expect(page.locator('#bossbar')).toHaveClass(/hidden/);
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('#guardianWarning')).toBeVisible();
 await expect(page.locator('.duel')).toBeVisible();
 await expect(page.locator('#bossbar')).not.toHaveClass(/hidden/);
 await page.locator('[data-boss="attack"]').click();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2');
 await expect(page.locator('.resolved-hit.enemy-hit')).toBeVisible();
 const battleSave=()=>page.evaluate(()=>{const o=JSON.parse(localStorage.getItem('dck-final-save-v1'));return {turn:o.encounter?.turn,enemyHp:o.entities[0].hp,hp:o.state.hp,gold:o.state.gold}});
 const beforeReload=await battleSave();
 expect(beforeReload.turn).toBe(2);
 expect(beforeReload.enemyHp).toBeLessThan(45);
 await page.reload();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2');
 await expect(page.locator('#bossbar')).not.toHaveClass(/hidden/);
 expect(await battleSave()).toEqual(beforeReload);
 await expect(page.locator('[data-boss="attack"]')).toBeEnabled();

 for(let i=0;i<3;i++){
  if(await page.locator('#bossDone').isVisible())break;
  await page.locator('[data-boss="attack"]').click();
  await expect.poll(async()=>await page.locator('#bossDone').isVisible()||await page.locator('[data-boss="attack"]').isEnabled()).toBe(true);
 }
 await expect(page.locator('#bossDone')).toBeVisible();
 await page.locator('#bossDone').click();
 await expect(page.locator('#bossbar')).toHaveClass(/hidden/);
 await page.locator('[data-action="loot"]').click();
 await expect(page.locator('#takeAll')).toBeVisible();
 await page.locator('#takeAll').click();
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 expect(result.entities[0].alive).toBe(false);
 expect(result.entities[0].looted).toBe(true);
 expect(result.state.inventory.filter(i=>i.id==='box-Gold').reduce((n,i)=>n+i.qty,0)).toBeGreaterThanOrEqual(2);
 // Use the recovered premium boxes for a real inventory transfer and dropped-bag round trip.
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="boxes"]').click();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'}).click();
 await page.getByRole('button',{name:/Move .* to For sale/}).click();
 await page.locator('[data-bag-section="trade"]').click();
 await expect(page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'})).toBeVisible();
 const transfer=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 expect(transfer.tradeInventory.find(i=>i.id==='box-Gold').qty).toBeGreaterThanOrEqual(2);
 expect(transfer.inventory.some(i=>i.id==='box-Gold'&&i.qty>0)).toBe(false);
 // Verify sale inventory survives reload without duplicating guardian rewards.
 await page.reload();
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="trade"]').click();
 await expect(page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'})).toBeVisible();
 const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 expect(restored.state.tradeInventory.filter(i=>i.id==='box-Gold').reduce((n,i)=>n+i.qty,0)).toBe(transfer.tradeInventory.find(i=>i.id==='box-Gold').qty);
 expect(restored.state.inventory.some(i=>i.id==='box-Gold'&&i.qty>0)).toBe(false);
 expect(restored.entities[0].looted).toBe(true);
 expect(restored.entities[0].alive).toBe(false);
 // Return the sale stack, drop it physically, reload, and recover exactly once.
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'}).click();
 await page.getByRole('button',{name:'Return to backpack',exact:true}).click();
 await page.locator('[data-bag-section="boxes"]').click();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'}).click();
 await page.getByRole('button',{name:/Drop .* in a bag/}).click();
 const readWorld=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 const dropped=await readWorld();
 const bag=dropped.entities.find(e=>e.droppedBag&&e.alive);
 const qty=transfer.tradeInventory.find(i=>i.id==='box-Gold').qty;
 expect(bag.contents.find(i=>i.id==='box-Gold').qty).toBe(qty);
 expect(dropped.state.inventory.some(i=>i.id==='box-Gold')).toBe(false);
 await page.reload();
 await page.locator('[data-action="loot"]').click();
 await expect(page.locator('#takeAll')).toBeVisible();
 await page.locator('#takeAll').click();
 const recovered=await readWorld();
 expect(recovered.state.inventory.filter(i=>i.id==='box-Gold').reduce((n,i)=>n+i.qty,0)).toBe(qty);
 expect(recovered.entities.some(e=>e.droppedBag&&e.alive)).toBe(false);
 expect(recovered.state.loots).toBe(dropped.state.loots);
 expect(recovered.state.achievements).toEqual(dropped.state.achievements);



 expect(errors).toEqual([]);
});
