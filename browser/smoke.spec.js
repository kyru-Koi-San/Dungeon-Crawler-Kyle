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

test('stairs open at the recap and stale party updates cannot undo descent', async ({page}) => {
 test.setTimeout(90000);
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state, {
   floor: 1, chapter: 'mine', guildTrained: true, rowanIntroduced: true,
   hall: null, x: 5, y: 5, collapseLeft: 306, arena: null, sanctuaries: [],
   safe: null, scenery: [], rivals: [], patrolFloor: 1, rivalFloor: 1,
   hazardFloor: 1, discoveryFloor: 1, secretFloor: 1
  });
  save.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2)
  );
  save.tiles[5][5] = 3;
  save.seen = save.tiles.map(row => row.map(() => true));
  save.entities = [];
  save.encounter = null;
  sessionStorage.setItem('dck-evacuation-fixture', JSON.stringify(save));
 });
 await page.addInitScript(() => {
  const fixture = sessionStorage.getItem('dck-evacuation-fixture');
  if (!fixture) return;
  localStorage.setItem('dck-final-save-v1', fixture);
  sessionStorage.removeItem('dck-evacuation-fixture');
 });
 await page.reload();

 const readFloor = () => page.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state.floor);
 await page.getByRole('button', {name: 'Interact: Stairs sealed'}).click();
 await expect(page.getByText('Stairs sealed until five minutes remain.', {exact: true})).toBeVisible();
 expect(await readFloor()).toBe(1);

 const descend = page.getByRole('button', {name: 'Interact: Descend'});
 await expect(descend).toBeVisible({timeout: 15000});
 await descend.click();
 await expect.poll(readFloor, {timeout: 30000}).toBe(2);
 await page.reload();
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 expect(await readFloor()).toBe(2);

 await page.evaluate(() => {
  window.DCKNet = {
   ...window.DCKNet, inRoom: true, isHost: false,
   sendState: position => { window.dckEvacuationGuestFloor = position.floor; }
  };
  window.dispatchEvent(new CustomEvent('dcknet', {
   detail: {type: 'world', world: {floor: 1, collapse: 123}}
  }));
 });
 await expect.poll(() => page.evaluate(() => window.dckEvacuationGuestFloor)).toBe(2);
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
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
 // The revised threshold enters the playable stairwell directly, without the retired cutscene button.
 await expect(page.locator('#descentContinue')).toHaveCount(0);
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

test('the generated Floor 4 guild registers an identity and returns to the path', async ({page}) => {
 test.setTimeout(90000);
 const game = require('../test/engine')();
 game.setup(4);
 game.generate();
 const {state, tiles, seen, entities} = game.snapshot();
 const {door, room} = state.sanctuaries[0];
 const dx = door.x < room.x ? -1 : door.x >= room.x + room.w ? 1 : 0;
 const dy = door.y < room.y ? -1 : door.y >= room.y + room.h ? 1 : 0;
 const outside = {x: door.x + dx, y: door.y + dy};
 Object.assign(state, outside, {rowanIntroduced: true, guildTrained: true});

 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(save => {
  const existing = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  save.state.character = existing.state.character;
  sessionStorage.setItem('dck-floor-four-fixture', JSON.stringify(save));
 }, {state, tiles, seen, entities, encounter: null});
 await page.addInitScript(() => {
  const fixture = sessionStorage.getItem('dck-floor-four-fixture');
  if (!fixture) return;
  localStorage.setItem('dck-final-save-v1', fixture);
  sessionStorage.removeItem('dck-floor-four-fixture');
 });
 await page.reload();
 const readState = () => page.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const enterKey = dx ? (dx > 0 ? 'ArrowLeft' : 'ArrowRight') : (dy > 0 ? 'ArrowUp' : 'ArrowDown');
 await page.keyboard.press(enterKey);
 await expect.poll(async () => (await readState()).hall?.index).toBe(0);
 await page.getByRole('button', {name: /Skip announcement/}).click();
 const begin = page.getByRole('button', {name: 'Begin identity registration'});
 await page.keyboard.down('ArrowUp');
 try {
  await expect(begin).toBeVisible({timeout: 10000});
 } finally {
  await page.keyboard.up('ArrowUp');
 }
 await begin.click();
 await expect(page.getByRole('heading', {name: 'Choose your new identity'})).toBeVisible();
 await page.locator('#ascRace').selectOption('Elf');
 await page.locator('#ascClass').selectOption('Ranger');
 await page.getByRole('button', {name: 'Review selection'}).click();
 await page.getByRole('button', {name: 'Confirm for this campaign'}).click();
 await expect.poll(async () => (await readState()).identityLocked).toBe(true);

 await page.keyboard.down('ArrowDown');
 try {
  await expect.poll(async () => (await readState()).hall, {timeout: 10000}).toBeNull();
 } finally {
  await page.keyboard.up('ArrowDown');
 }
 expect(await readState()).toMatchObject({...outside, specialization: 'Ranger', character: {race: 'Elf'}});
 await page.reload();
 expect(await readState()).toMatchObject({identityLocked: true, specialization: 'Ranger', character: {race: 'Elf'}});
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

test('regular combat offers Run away and saves the cleared encounter', async ({page}) => {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(() => {
  const key = 'dck-final-save-v1';
  const save = JSON.parse(localStorage.getItem(key));
  Object.assign(save.state, {
   floor: 1, chapter: 'mine', guildTrained: true, hall: null, x: 5, y: 5,
   collapseLeft: 900, arena: null, sanctuaries: [], safe: null, scenery: [],
   rivals: [], patrolFloor: 1, rivalFloor: 1, hazardFloor: 1, discoveryFloor: 1, secretFloor: 1
  });
  save.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2)
  );
  save.seen = save.tiles.map(row => row.map(() => true));
  save.entities = [{
   type: 'enemy', name: 'Retreat Test Rat', sprite: 'sewer-rat',
   small: true, alive: true, x: 7, y: 5, hp: 12, max: 12, atk: 1, armor: 0,
   xp: 2, rosterVersion: 2
  }];
  save.encounter = null;
  sessionStorage.setItem('dck-smoke-fixture', JSON.stringify(save));
 });
 await page.addInitScript(() => {
  const fixture = sessionStorage.getItem('dck-smoke-fixture');
  if (!fixture) return;
  localStorage.setItem('dck-final-save-v1', fixture);
  sessionStorage.removeItem('dck-smoke-fixture');
 });
 await page.reload();
 await expect(page.locator('#game')).toBeVisible();
 await page.keyboard.press('j');
 const retreat = page.getByRole('button', {name: 'Run away'});
 await expect(retreat).toBeVisible();
 const readSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')));
 const inBattle = await readSave();
 expect(inBattle.encounter).toBeTruthy();
 await retreat.click();
 await expect(page.locator('.duel')).toBeHidden();

 const escaped = await readSave();
 expect(escaped.encounter).toBeNull();
 expect(escaped.state.hp).toBe(inBattle.state.hp);
 expect(escaped.entities[0]).toMatchObject({alive: true, hp: 12});
 await page.reload();
 await expect(page.locator('#game')).toBeVisible();
 await expect(page.locator('.duel')).toBeHidden();
});

test('guardian battle controls, victory and corpse loot',async({page})=>{
 test.setTimeout(90000);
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
 await expect(page.getByRole('button',{name:'Run away'})).toHaveCount(0);
 await expect(page.locator('#bossbar')).not.toHaveClass(/hidden/);
 await expect(page.locator('[data-boss="punch"]')).toBeEnabled();
 await expect(page.locator('[data-boss="kick"]')).toBeEnabled();
 await expect(page.locator('[data-boss="stomp"]')).toBeEnabled();
 await expect(page.locator('[data-boss="attack"]')).toHaveCount(0);
 await page.locator('[data-boss="punch"]').click();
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
 await expect(page.locator('[data-boss="punch"]')).toBeEnabled();

 for(let i=0;i<3;i++){
  if(await page.locator('#bossDone').isVisible())break;
  await page.locator('[data-boss="punch"]').click();
  await expect.poll(async()=>{
   if(await page.locator('#bossDone').isVisible())return true;
   const punch=page.locator('[data-boss="punch"]');
   return await punch.isVisible()&&await punch.isEnabled();
  },{timeout:15000,message:'A resolved guardian turn must restore attack controls or show victory'}).toBe(true);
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

const runEndingSaveKey = 'dck-final-save-v1';

async function startRunEndingFixture(page, {floor, player, enemy, stairs = false}) {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(({key, floor, player, enemy, stairs}) => {
  const run = JSON.parse(localStorage.getItem(key));
  Object.assign(run.state, {
   chapter: 'mine', floor, guildTrained: true, hall: null, x: 5, y: 5,
   hp: 100, maxHp: 100, safe: null, sanctuaries: [], scenery: [], rivals: [],
   patrolFloor: floor, rivalFloor: floor, hazardFloor: floor, discoveryFloor: floor,
   secretFloor: floor, ...player
  });
  run.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2));
  if (stairs) run.tiles[5][5] = 3;
  run.seen = run.tiles.map(row => row.map(() => true));
  run.entities = enemy ? [{
   type: 'enemy', sprite: 'goblin', x: 7, y: 5, alive: true, armor: 0,
   xp: 1, balanceVersion: 1, rosterVersion: 2, ...enemy
  }] : [];
  run.encounter = null;
  sessionStorage.setItem('dck-run-ending-fixture', JSON.stringify(run));
 }, {key: runEndingSaveKey, floor, player, enemy, stairs});
 await page.addInitScript(key => {
  // Install after the previous page has completed its unload autosave.
  const fixture = sessionStorage.getItem('dck-run-ending-fixture');
  if (!fixture) return;
  localStorage.setItem(key, fixture);
  sessionStorage.removeItem('dck-run-ending-fixture');
 }, runEndingSaveKey);
 await page.reload({waitUntil: 'domcontentloaded'});
}

function readRunEndingSave(page) {
 return page.evaluate(key => JSON.parse(localStorage.getItem(key)), runEndingSaveKey);
}

test('floor collapse remains terminal after a reload', async ({page}) => {
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await startRunEndingFixture(page, {floor: 1, player: {collapseLeft: 1.5}});
 const title = page.getByRole('heading', {name: 'Floor collapsed'});
 const terminalState = {floor: 1, collapseLeft: 0, collapsed: true, dead: true, hp: 0};
 await expect(title).toBeVisible();
 expect((await readRunEndingSave(page)).state).toMatchObject(terminalState);

 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(title).toBeVisible();
 await expect(page.getByRole('button', {name: 'Revive at entrance'})).toHaveCount(0);
 expect((await readRunEndingSave(page)).state).toMatchObject(terminalState);
 await page.getByRole('button', {name: /^new run$/i}).click();
 await expect(page.locator('#campaignPanel')).toBeVisible();
 await page.locator('#freshCampaign').click();
 await page.getByRole('button', {name: 'Confirm', exact: true}).click();
 await expect(page.locator('#creator')).toBeVisible();
 expect(errors).toEqual([]);
});

test('combat death can be revived after reload on the same floor', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 2, player: {hp: 1, power: 1, armor: 0, collapseLeft: 600},
  enemy: {name: 'Test sentry', hp: 100, max: 100, atk: 60}
 });
 await page.keyboard.press('Space');
 await page.locator('[data-boss="punch"]').click();
 const title = page.getByRole('heading', {name: 'The dungeon claims you'});
 await expect(title).toBeVisible();
 expect((await readRunEndingSave(page)).state).toMatchObject({floor: 2, dead: true, hp: 0});

 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(title).toBeVisible();
 await page.getByRole('button', {name: 'Revive at entrance'}).click();
 await expect(title).toBeHidden();
 const revived = await readRunEndingSave(page);
 expect(revived.state).toMatchObject({floor: 2, dead: false, hp: 50, wounds: {}});
 expect(revived.encounter).toBeNull();
 expect(revived.state.collapseLeft).toBeGreaterThan(0);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 await expect(title).toBeHidden();
});

test('final guardian unlocks campaign victory and the all-clear survives reload', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 18, stairs: true,
  player: {
   identityLocked: true, power: 100, collapseLeft: 240,
   arena: {x: 4, y: 3, w: 8, h: 6, gates: []},
   achievements: ['Management Has Been Terminated', 'Getting stronger', 'Scavenger']
  },
  enemy: {name: 'The final guardian', x: 9, hp: 1, max: 1, atk: 1, boss: true}
 });
 const stairs = page.locator('.pad-interact');
 await stairs.click();
 await expect(page.locator('#toast')).toContainText('Defeat the guardian');
 expect((await readRunEndingSave(page)).state.campaignWon).toBeFalsy();

 await page.keyboard.press('ArrowRight');
 await page.locator('[data-boss="punch"]').click();
 await page.locator('#bossDone').click();
 await page.keyboard.press('ArrowLeft');
 await expect(page.getByRole('heading', {name: 'Seattle hears the last bell'})).toBeVisible();
 const won = await readRunEndingSave(page);
 expect(won.state).toMatchObject({floor: 18, campaignWon: true});
 expect(won.entities[0].alive).toBe(false);
 await page.getByRole('button', {name: 'Return to the floor'}).click();
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(page.locator('#objective')).toHaveText('CAMPAIGN COMPLETE');
 await expect(page.locator('#collapseClock')).toHaveText('ALL CLEAR');
 const restored = await readRunEndingSave(page);
 expect(restored.state).toMatchObject({floor: 18, campaignWon: true, collapseLeft: won.state.collapseLeft});
});

test('party guardian bar follows the guest across the arena boundary', async ({page}) => {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state, {
   floor: 3, chapter: 'mine', guildTrained: true, hall: null, x: 5, y: 5,
   collapseLeft: 900, arena: {x: 6, y: 3, w: 6, h: 6, gates: []},
   sanctuaries: [], safe: null, scenery: [], rivals: [],
   patrolFloor: 3, rivalFloor: 3, hazardFloor: 3, discoveryFloor: 3, secretFloor: 3
  });
  save.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2)
  );
  save.seen = save.tiles.map(row => row.map(() => true));
  save.entities = [{
   type: 'enemy', name: 'Pip, Keeper of the Cage', sprite: 'goblin',
   boss: true, alive: true, x: 7, y: 5, hp: 45, max: 45, atk: 12, armor: 2,
   xp: 100, balanceVersion: 1
  }];
  save.encounter = null;
  sessionStorage.setItem('dck-guardian-guest-fixture', JSON.stringify(save));
 });
 await page.addInitScript(() => {
  const fixture = sessionStorage.getItem('dck-guardian-guest-fixture');
  if (!fixture) return;
  localStorage.setItem('dck-final-save-v1', fixture);
  sessionStorage.removeItem('dck-guardian-guest-fixture');
 });
 await page.reload();
 await expect(page.locator('#game')).toBeVisible();
 await page.evaluate(() => {
  window.DCKNet = {
   ...window.DCKNet, inRoom: true, isHost: false,
   sendState: position => { window.dckGuardianGuestX = position.x; }
  };
  const world = {
   floor: 3,
   encounter: {index: 0, name: 'Pip, Keeper of the Cage', hp: 32, max: 45, turn: 2, assist: 0}
  };
  for (let i = 0; i < 3; i++) {
   window.dispatchEvent(new CustomEvent('dcknet', {detail: {type: 'world', world}}));
  }
 });
 const guestPosition = () => page.evaluate(() => window.dckGuardianGuestX);
 await expect.poll(guestPosition).toBe(5);
 const encounterNotice = page.getByText(/Party encounter · Pip/);
 await expect(encounterNotice).toHaveCount(1);
 await expect(encounterNotice).toBeVisible();
 const bar = page.locator('#bossbar');
 await expect(bar).toBeHidden();

 await page.keyboard.press('ArrowRight');
 await expect.poll(guestPosition).toBe(6);
 await expect(bar).toBeVisible();
 await expect(page.locator('#bossHpText')).toHaveText('32 / 45');

 await page.keyboard.press('ArrowLeft');
 await expect.poll(guestPosition).toBe(5);
 await expect(bar).toBeHidden();

 await page.evaluate(() => window.dispatchEvent(new CustomEvent('dcknet', {
  detail: {type: 'world', world: {floor: 3, encounter: null}}
 })));
 await expect(encounterNotice).toHaveCount(0);
});

test('private party reload preserves identity, loot and combat receipts through the relay', async ({browser, request, browserName}) => {
 test.setTimeout(90000);
 const {spawn} = require('node:child_process');
 const {createServer} = require('node:net');
 const reservation = createServer();
 await new Promise((resolve, reject) => {
  reservation.once('error', reject);
  reservation.listen(0, '127.0.0.1', resolve);
 });
 const {port} = reservation.address();
 await new Promise(resolve => reservation.close(resolve));

 const relay = spawn(process.execPath, ['relay.js'], {
  env: {...process.env, PORT: String(port), ALLOWED_ORIGIN: 'http://127.0.0.1:8000', DCK_STORAGE_FILE: ''},
  stdio: ['ignore', 'ignore', 'inherit']
 });
 const contexts = [];
 try {
  await expect.poll(async () => {
   if (relay.exitCode !== null) throw new Error('Local relay exited');
   try {
    const health = await request.get('http://127.0.0.1:' + port + '/health', {timeout: 1000});
    return health.ok();
   } catch {
    return false;
   }
  }, {timeout: 8000}).toBe(true);
  const {devices} = require('@playwright/test');
  const device = devices[browserName === 'webkit' ? 'iPhone 13' : 'Pixel 7'];
  for (let i = 0; i < 2; i++) contexts.push(await browser.newContext(device));
  const [host, guest] = await Promise.all(contexts.map(context => context.newPage()));
  for (const page of [host, guest]) {
   await page.goto('http://127.0.0.1:8000/');
   await page.getByRole('button', {name: 'Begin on the surface'}).click();
   await page.locator('#filmSkip').click();
  }

  const endpoint = 'ws://127.0.0.1:' + port;
  const room = await host.evaluate(async url => {
   await window.DCKNet.connect(url, 'Host');
   return window.DCKNet.createRoom();
  }, endpoint);
  const guestId = await guest.evaluate(async ({endpoint, room}) => {
   await window.DCKNet.connect(endpoint, 'Guest');
   await window.DCKNet.joinRoom(room);
   return window.DCKNet.playerId;
  }, {endpoint, room});
  expect(guestId).toBeTruthy();

  const readGuest = () => guest.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
  const before = await readGuest();
  // Simulate a page unload after the local save, before acknowledgements reach the relay.
  await guest.evaluate(() => {
   window.DCKNet.ackLoot = () => {};
   window.DCKNet.ackRound = () => {};
  });
  const lootId = 'a'.repeat(32), roundId = 'b'.repeat(32);
  const deliver = () => host.evaluate(({guestId, lootId, roundId}) => {
   window.DCKNet.sendLoot(guestId, {gold: 27}, lootId);
   window.DCKNet.sendRoundResult(guestId, roundId, 1, 6, 0);
  }, {guestId, lootId, roundId});
  await deliver();
  const expected = {gold: before.gold + 27, hp: before.hp - 6,
   partyLootReceipts: {[room + '/' + lootId]: true}, partyRoundReceipts: [roundId + '/1']};
  await expect.poll(readGuest).toMatchObject(expected);

  await guest.reload();
  const recovered = await guest.evaluate(async () => {
   const events = [];
   window.addEventListener('dcknet', ({detail}) => events.push(detail.type));
   window.dckTestPartyEvents = events;
   await window.DCKNet.resumeSavedParty();
   return {code: window.DCKNet.roomCode, id: window.DCKNet.playerId};
  });
  expect(recovered).toEqual({code: room, id: guestId});
  await expect.poll(() => guest.evaluate(() => window.dckTestPartyEvents)).toEqual(
   expect.arrayContaining(['loot_bundle', 'round_result'])
  );
  expect(await readGuest()).toMatchObject(expected);
 } finally {
  await Promise.allSettled(contexts.map(context => context.close()));
  relay.kill();
 }
});


test('safe-room wardrobe preserves identity and persists conditional enchantments',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/');
 await page.locator('[name=crawlerName]').fill('Wardrobe Tester');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.addInitScript(()=>{
  const fixture=sessionStorage.getItem('dck-wardrobe-fixture');
  if(fixture){localStorage.setItem('dck-final-save-v1',fixture);sessionStorage.removeItem('dck-wardrobe-fixture')}
 });
 await page.evaluate(()=>{
  const save=JSON.parse(localStorage.getItem('dck-final-save-v1'));
  const guild={x:11,y:10,door:{x:11,y:8},room:{x:9,y:9,w:5,h:4}};
  Object.assign(save.state,{floor:1,chapter:'mine',guildTrained:true,rowanIntroduced:true,x:11,y:10,collapseLeft:850,arena:null,safe:null,hall:{index:0,x:6,y:7,wing:'storage',returnX:11,returnY:7},sanctuaries:[guild],scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,hazardFloor:1,discoveryFloor:1,secretFloor:1,equipment:{},inventory:[{id:'odd-underwear',qty:1},{id:'odd-toe-ring',qty:1}]});
  Object.assign(save.state.character,{shirt:'Jacket',pants:'Trousers',shoes:'Boots'});
  save.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
  save.seen=save.tiles.map(row=>row.map(()=>true));save.entities=[];save.encounter=null;
  sessionStorage.setItem('dck-wardrobe-fixture',JSON.stringify(save));
 });
 await page.reload();
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const before=await read();
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="equipped"]').click();
 await page.locator('#bagWardrobe').click();
 await expect(page.getByRole('heading',{name:'Safe-room wardrobe'})).toBeVisible();
 for(const key of ['crawlerName','race','skin','gender','hair'])await expect(page.locator('#creator [name='+key+']')).toBeDisabled();
 await expect(page.locator('#wardrobeEffects')).toContainText('Toe ring: Inactive');
 await expect(page.locator('#wardrobeEffects')).toContainText('Underwear shield: Inactive');
 await page.locator('#creator [name=shirt]').selectOption({label:'None'});
 await page.locator('#creator [name=pants]').selectOption({label:'Underwear'});
 await page.locator('#creator [name=shoes]').selectOption({label:'Barefoot'});
 await expect(page.locator('#wardrobeEffects')).toContainText('Toe ring: ACTIVE');
 await expect(page.locator('#wardrobeEffects')).toContainText('Underwear shield: ACTIVE');
 await page.getByRole('button',{name:'Save clothing'}).click();
 await expect.poll(async()=>(await read()).character.pants).toBe('Underwear');
 const after=await read();
 for(const key of ['name','race','skin','gender','hair'])expect(after.character[key]).toEqual(before.character[key]);
 expect(after.character).toMatchObject({shirt:'None',pants:'Underwear',shoes:'Barefoot'});
 // Clothing milestones legitimately grant two Bronze boxes; verify no existing stack is changed.
 const original=after.inventory.filter(i=>before.inventory.some(b=>b.id===i.id));
 expect(original).toEqual(before.inventory);
 expect(after.inventory.filter(i=>!before.inventory.some(b=>b.id===i.id))).toEqual([expect.objectContaining({id:'box-Bronze',qty:2})]);
 expect(after.achievements).toEqual(expect.arrayContaining(['Underwear Is Not Armor','No Shoes, No Service, No Survival Instinct']));
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await expect(page.locator('#awardScreen')).toBeHidden();
 await page.reload();
 expect((await read()).character).toEqual(after.character);
 expect((await read()).inventory).toEqual(after.inventory);
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await expect(page.locator('#awardScreen')).toBeHidden();
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="equipped"]').click();
 await expect(page.getByText(/Toe ring: ACTIVE/)).toBeVisible();
 await expect(page.getByText(/Underwear shield: ACTIVE/)).toBeVisible();
 expect(errors).toEqual([]);
});


test('field backpack and nested inspection are interrupted by an enemy encounter without consuming items',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await startRunEndingFixture(page,{
  floor:2,player:{collapseLeft:850,retreatGrace:9,inventory:[{id:'tonic',name:'Health potion',qty:2}],equipment:{},achievements:['Management Has Been Terminated','Getting stronger','Scavenger']},
  enemy:{name:'Backpack ambusher',x:6,y:5,hp:100,max:100,atk:4,cool:0}
 });
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="general"]').click();
 await expect(page.locator('.bag-layout')).toContainText('Enemies can attack');
 await page.locator('.bag-slot[data-slot]').first().click();
 await expect(page.locator('#inspectScreen')).toBeVisible();
 await expect(page.locator('.duel')).toBeVisible({timeout:25000});
 await expect(page.locator('#inspectScreen')).toBeHidden();
 await expect(page.locator('.bag-layout')).toHaveCount(0);
 await expect(page.locator('.duel h2')).toHaveText('Backpack ambusher');
 const save=await readRunEndingSave(page);
 expect(save.state.inventory.find(i=>i.id==='tonic')?.qty).toBe(2);
 expect(save.encounter).not.toBeNull();
 expect(errors).toEqual([]);
});

test('sanctuary backpack remains protected from nearby enemies',async({page})=>{
 await startRunEndingFixture(page,{
  floor:2,player:{collapseLeft:850,sanctuaries:[{x:5,y:5,room:{x:4,y:4,w:2,h:3},door:{x:4,y:5}}],inventory:[{id:'tonic',name:'Health potion',qty:2}],equipment:{}},
  enemy:{name:'Outside sentry',x:6,y:5,hp:100,max:100,atk:4,cool:0}
 });
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await expect(page.locator('#awardScreen')).toBeHidden();
 await page.locator('#packBtn').click();
 await expect(page.locator('.bag-layout')).toBeVisible();
 await expect(page.locator('.bag-layout')).not.toContainText('Enemies can attack');
 await page.waitForTimeout(2200);
 await expect(page.locator('.bag-layout')).toBeVisible();
 await expect(page.locator('.duel')).toHaveCount(0);
 const save=await readRunEndingSave(page);
 expect(save.state.hp).toBe(100);
 expect(save.encounter).toBeNull();
 expect(save.state.inventory.find(i=>i.id==='tonic')?.qty).toBe(2);
});


test('weapon switching changes available physical attacks and persists across reload',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await startRunEndingFixture(page,{
  floor:2,player:{collapseLeft:850,retreatGrace:35,power:10,armor:0,equipment:{},inventory:[{id:'dock-knife-1',name:'Dock knife',slot:'weapon',look:'knife',rank:1,mods:{power:3},qty:1},{id:'odd-toe-ring',name:'Toe ring',qty:1}],achievements:['Management Has Been Terminated','Getting stronger','Scavenger']},
  enemy:{name:'Weapon practice sentry',x:7,y:5,hp:150,max:150,atk:1,cool:0}
 });
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="equipped"]').click();
 await page.locator('[data-gear="weapon"]').click();
 await page.getByRole('button',{name:'Dock knife'}).click();
 await expect(page.locator('#inspectAction')).toHaveText('Equip');
 await page.locator('#inspectAction').click();
 await expect.poll(async()=>(await readRunEndingSave(page)).state.equipment.weapon).toBe('dock-knife-1');
 await page.locator('[data-bag-section="equipped"]').click();
 await expect(page.locator('[data-gear="weapon"]')).toContainText('Dock knife');
 await page.locator('[data-gear="weapon"]').click();
 await expect(page.locator('#inspectAction')).toHaveText('Unequip');
 await page.locator('#inspectAction').click();
 await expect.poll(async()=>!!(await readRunEndingSave(page)).state.equipment.weapon).toBe(false);
 await page.locator('[data-bag-section="equipped"]').click();
 await expect(page.locator('[data-gear="weapon"]')).toContainText('Unarmed');
 await page.locator('[data-gear="weapon"]').click();
 await page.getByRole('button',{name:'Dock knife'}).click();
 await page.locator('#inspectAction').click();
 await expect.poll(async()=>(await readRunEndingSave(page)).state.equipment.weapon).toBe('dock-knife-1');
 await page.reload();
 expect((await readRunEndingSave(page)).state.equipment.weapon).toBe('dock-knife-1');
 await page.keyboard.press('Space');
 await expect(page.locator('.duel')).toBeVisible({timeout:15000});
 for(const move of ['stab','cut'])await expect(page.locator('[data-boss="'+move+'"]')).toBeEnabled();
 for(const move of ['punch','kick','stomp'])await expect(page.locator('[data-boss="'+move+'"]')).toHaveCount(0);
 const before=(await readRunEndingSave(page)).entities[0].hp;
 await page.locator('[data-boss="stab"]').click();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2',{timeout:15000});
 expect((await readRunEndingSave(page)).entities[0].hp).toBeLessThan(before);
 await page.reload();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2');
 await expect(page.locator('[data-boss="stab"]')).toBeEnabled();
 await expect(page.locator('[data-boss="kick"]')).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('kick-only toe ring and one-use underwear shield resolve actual combat turns',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await startRunEndingFixture(page,{
  floor:2,player:{collapseLeft:850,retreatGrace:25,power:10,armor:0,equipment:{},inventory:[{id:'odd-toe-ring',name:'Toe ring',qty:1},{id:'odd-underwear',name:'Underwear shield',qty:1}],achievements:['Management Has Been Terminated','Getting stronger','Scavenger','Underwear Is Not Armor','No Shoes, No Service, No Survival Instinct']},
  enemy:{name:'Enchantment practice sentry',x:7,y:5,hp:150,max:150,atk:10,armor:0,cool:0}
 });
 // Set a controlled clothing fixture and a deterministic damage roll.
 await page.evaluate(()=>{
  const o=JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(o.state.character,{shirt:'None',pants:'Underwear',shoes:'Barefoot'});
  sessionStorage.setItem('dck-run-ending-fixture',JSON.stringify(o));
 });
 await page.reload();
 await page.evaluate(()=>{Math.random=()=>.4});
 await page.keyboard.press('Space');
 await expect(page.locator('.duel')).toBeVisible({timeout:15000});
 const before=await readRunEndingSave(page),base=before.state.power+2;
 await page.locator('[data-boss="punch"]').click();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2',{timeout:15000});
 const first=await readRunEndingSave(page);
 expect(before.entities[0].hp-first.entities[0].hp).toBe(base);
 expect(before.state.hp-first.state.hp).toBe(2);
 expect(first.encounter.underwearShieldUsed).toBe(true);
 await expect(page.locator('.duel')).toContainText('Questionable Protection absorbed 8 damage');
 await page.reload();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2');
 await page.evaluate(()=>{Math.random=()=>.4});
 await page.locator('[data-boss="kick"]').click();
 await expect(page.locator('.duel small').first()).toContainText('TURN 3',{timeout:15000});
 const second=await readRunEndingSave(page);
 expect(first.entities[0].hp-second.entities[0].hp).toBe(Math.round(base*1.15)+3);
 expect(first.state.hp-second.state.hp).toBe(10);
 expect(second.encounter.underwearShieldUsed).toBe(true);
 await expect(page.locator('.duel')).not.toContainText('Questionable Protection absorbed');
 expect(errors).toEqual([]);
});


test('Bronze boxes reveal distinct situational loot with activation instructions',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await startRunEndingFixture(page,{
  floor:2,player:{collapseLeft:850,sanctuaries:[{x:5,y:5,room:{x:4,y:4,w:2,h:3},door:{x:4,y:5}}],inventory:[{id:'box-Bronze',name:'Bronze loot box',qty:2}],equipment:{}}
 });
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await expect(page.locator('#awardScreen')).toBeHidden();
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="boxes"]').click();
 const expected=[['Underwear of Questionable Protection','once per encounter','odd-underwear'],['Toe Ring of Brutality','No bonus to punches or stomps','odd-toe-ring']];
 for(const [name,description,id] of expected){
  await page.locator('.bag-slot[data-slot]').filter({hasText:'Bronze loot box'}).click();
  await expect(page.locator('#inspectAction')).toHaveText('Open');
  await page.evaluate(()=>{Math.random=()=>.1});
  await page.locator('#inspectAction').click();
  await expect(page.locator('.box-reveal h3')).toHaveText(name);
  await expect(page.locator('.box-reveal')).toContainText(description);
  expect((await readRunEndingSave(page)).state.inventory.find(i=>i.id===id)?.qty).toBe(1);
  await page.locator('#rewardDone').click();
 }
 const saved=await readRunEndingSave(page);
 expect(saved.state.inventory.find(i=>i.id==='box-Bronze')?.qty||0).toBe(0);
 await page.reload();
 const restored=await readRunEndingSave(page);
 for(const [, ,id] of expected)expect(restored.state.inventory.find(i=>i.id===id)?.qty).toBe(1);
 expect(errors).toEqual([]);
});

test('first floor unarmed victory leaves a recoverable knife and tonic in the corpse',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await startRunEndingFixture(page,{
  floor:1,player:{collapseLeft:850,retreatGrace:25,power:10,armor:0,hp:100,maxHp:100,kills:0,firstFloorRecoveryAwarded:false,equipment:{},inventory:[],achievements:['Management Has Been Terminated','Getting stronger','Scavenger','First blood','Local Pest Control']},
  enemy:{name:'Sewer rat',sprite:'sewer-rat',x:6,y:5,hp:23,max:23,atk:8,armor:0,small:true,cool:0,contents:[{id:'gold',qty:5}]}
 });
 await page.evaluate(()=>{Math.random=()=>.4});
 await page.keyboard.press('Space');
 await expect(page.locator('.duel')).toBeVisible();
 await page.locator('[data-boss="punch"]').click();
 await expect(page.locator('.duel small').first()).toContainText('TURN 2',{timeout:15000});
 const first=await readRunEndingSave(page);
 expect(first.state.hp).toBeLessThan(100);
 expect(first.entities[0].hp).toBeGreaterThan(0);
 expect(first.state.equipment.weapon).toBeFalsy();
 await page.locator('[data-boss="punch"]').click();
 await expect.poll(async()=>(await readRunEndingSave(page)).entities[0].alive,{timeout:15000}).toBe(false);
 const victory=await readRunEndingSave(page);
 expect(victory.state.firstFloorRecoveryAwarded).toBe(true);
 expect(victory.entities[0].contents).toEqual(expect.arrayContaining([expect.objectContaining({id:'dock-knife-1',qty:1}),expect.objectContaining({id:'tonic',qty:1})]));
 expect(victory.state.inventory.some(i=>i.id==='dock-knife-1')).toBe(false);
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await page.locator('[data-action="loot"]').click();
 await expect(page.locator('#takeAll')).toBeVisible();
 await page.locator('#takeAll').click();
 const recovered=await readRunEndingSave(page);
 expect(recovered.state.inventory).toEqual(expect.arrayContaining([expect.objectContaining({id:'dock-knife-1',qty:1,slot:'weapon'}),expect.objectContaining({id:'tonic',qty:1})]));
 expect(recovered.entities[0].looted).toBe(true);
 expect(errors).toEqual([]);
});
