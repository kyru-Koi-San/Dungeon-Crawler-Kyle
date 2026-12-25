const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
async function captureVisualEvidence(page,name){
 const dir=process.env.DCK_VISUAL_DIR;if(!dir)return;
 fs.mkdirSync(dir,{recursive:true});
 // Capture the actual rendered room rather than a just-mounted blank canvas.
 if(/^(02|03|04|05|06|12)-/.test(name)){
  await expect.poll(()=>page.locator('#game').evaluate(c=>{
   const g=c.getContext('2d'),w=c.width,h=c.height;
   if(!g||!w||!h)return 0;
   const data=g.getImageData(0,0,w,h).data,colors=new Set();
   let bright=0;
   for(let y=8;y<h;y+=12)for(let x=8;x<w;x+=12){
    const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];
    if(data[i+3]&&Math.max(r,g,b)>60){bright++;colors.add((r>>4)*256+(g>>4)*16+(b>>4))}
   }
   return bright>=40?colors.size:0;
  }),{timeout:10000,message:'Gameplay canvas should contain a rendered environment before '+name}).toBeGreaterThan(8);
 }
 await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled',fullPage:true});
}


async function openUnderfloorIntroduction(page) {
 await page.emulateMedia({reducedMotion: 'reduce'});
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmNext').click();
 await expect(page.locator('#introSurvey')).toBeVisible();
 await page.locator('#skipSurvey').click();
 for (let scene = 1; scene < 3; scene++) await page.locator('#filmNext').click();
 await expect(page.locator('#conversationLine')).toContainText('survival broadcast');
}

test('Underfloor speech is opt-in, interrupts old lines and leaves captions on', async ({page}) => {
 await page.addInitScript(() => {
  window.dckSpeechEvents = [];
  const speech = new EventTarget();
  speech.getVoices = () => [
   {name: 'Cloud English', lang: 'en-US', localService: false, default: true},
   {name: 'Device English', lang: 'en-US', localService: true}
  ];
  speech.speak = utterance => {
   window.dckFinishSpeech = () => utterance.onend();
   window.dckSpeechEvents.push([utterance.text, utterance.voice.name, utterance.pitch]);
  };
  speech.cancel = () => window.dckSpeechEvents.push('cancel');
  Object.defineProperty(window, 'speechSynthesis', {value: speech});
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {value: class {
   constructor(text) { this.text = text; }
  }});
 });
 const events = () => page.evaluate(() => window.dckSpeechEvents);
 const voice = page.getByRole('checkbox', {name: 'Underfloor host voice'});
 const audio = page.locator('#audioPanel');
 const settings = page.locator('#modal').getByRole('button', {name: 'Audio settings'});
 const next = page.getByRole('button', {name: 'Continue transmission'});
 await openUnderfloorIntroduction(page);
 expect(await events()).toEqual([]);
 await settings.click();
 await expect(voice).not.toBeChecked();
 await voice.check();
 expect(await events()).toEqual([['Underfloor Network online.', 'Device English', .65]]);
 await audio.getByRole('button', {name: 'Done'}).click();
 await next.click();
 const firstLine = await page.locator('#conversationLine').textContent();
 expect(firstLine).toContain('collapse timer');
 expect((await events()).slice(-2)).toEqual(['cancel', [firstLine, 'Device English', .65]]);
 await next.click();
 const secondLine = await page.locator('#conversationLine').textContent();
 expect(secondLine).toContain('reward boxes');
 expect((await events()).slice(-2)).toEqual(['cancel', [secondLine, 'Device English', .65]]);
 const duringIntro=await events();
 await page.evaluate(() => {
  window.dungeonHostVoice.speak('Test ambient Underfloor line.','ambient');
  window.dungeonHostVoice.speak('Test ambient Underfloor line.','ambient');
 });
 expect(await events()).toEqual(duringIntro);
 const scheduled = await page.evaluate(() => {
  const calls = window.dckSpeechEvents;
  const start = calls.length;
  const host = window.dungeonHostVoice;
  const clock = Object.getOwnPropertyDescriptor(performance, 'now');
  let now = Math.ceil(performance.now());
  Object.defineProperty(performance, 'now', {configurable: true, value: () => now});
  try {
   host.speak('Priority broadcast.', 'priority');
   window.dckFinishSpeech();
   now += 14_999;
   host.speak('Too soon after priority.', 'ambient');
   now++;
   host.speak('First optional line.', 'ambient');
   window.dckFinishSpeech();
   now += 59_999;
   host.speak('Too soon after chatter.', 'ambient');
   now++;
   host.speak(' FIRST  OPTIONAL LINE. ', 'ambient');
   host.speak('Second optional line.', 'ambient');
   host.speak('Collapse warning.', 'priority');
   return calls.slice(start).map(entry => Array.isArray(entry) ? entry[0] : entry);
  } finally {
   if (clock) Object.defineProperty(performance, 'now', clock);
   else delete performance.now;
  }
 });
 expect(scheduled).toEqual(['cancel', 'Priority broadcast.', 'First optional line.',
  'Second optional line.', 'cancel', 'Collapse warning.']);
 await settings.click();
 await voice.uncheck();
 const muted = await events();
 expect(muted.at(-1)).toBe('cancel');
 await audio.getByRole('button', {name: 'Done'}).click();
 await page.getByRole('button', {name: 'Skip introduction'}).click();
 await expect(page.locator('#storyCaption')).toContainText('Your broadcast is about to begin.');
 expect(await events()).toEqual(muted);
 await page.reload({waitUntil: 'domcontentloaded'});
 await page.getByRole('button', {name: 'Audio settings'}).click();
 await expect(voice).not.toBeChecked();
 expect(await events()).toEqual([]);
});

test('Underfloor captions work when browser speech is unavailable', async ({page}) => {
 await page.addInitScript(() => {
  Object.defineProperty(window, 'speechSynthesis', {value: undefined});
  localStorage.setItem('dck-host-voice', 'on');
 });
 await openUnderfloorIntroduction(page);
 await page.locator('#modal').getByRole('button', {name: 'Audio settings'}).click();
 await expect(page.getByRole('checkbox', {name: 'Underfloor host voice'})).toBeDisabled();
 await expect(page.getByText('No on-device English voice is available. Captions stay on.')).toBeVisible();
 await page.locator('#audioPanel').getByRole('button', {name: 'Done'}).click();
 await page.getByRole('button', {name: 'Continue transmission'}).click();
 await expect(page.locator('#conversationLine')).toContainText('collapse timer');
});

  test('startup, creator, movement and save menu',async({page})=>{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   expect(errors,'Startup JavaScript errors').toEqual([]);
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

test('stairs optionally descend into a sanctuary until the source recap ends', async ({page}) => {
 test.setTimeout(90000);
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state, {
   floor: 1, chapter: 'mine', guildTrained: true, rowanIntroduced: true,
   hall: null, x: 5, y: 5, collapseLeft: 306, hunger: 42, minorHealUntil: Date.now()+180000, arena: null, sanctuaries: [],
   achievements: ['Elevator Out of Service', 'Deeper down', 'Even Cowards Need a Break'],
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

 const readState = () => page.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const readFloor = async () => (await readState()).floor;
 await expect(page.locator('.pad-interact small')).toHaveText('Sealed');
 await page.getByRole('button', {name: 'Interact: Stairs sealed'}).click();
 await expect(page.getByText('Stairs sealed until five minutes remain.', {exact: true})).toBeVisible();
 expect(await readFloor()).toBe(1);
 const initialDeadline=(await readState()).minorHealUntil;

 const descend = page.getByRole('button', {name: 'Interact: Descend'});
 await expect(descend).toBeVisible({timeout: 15000});
 await expect(page.locator('.pad-interact small')).toHaveText('Descend');
 // Native dialogs must consume field input, even if a queued button click or
 // a keyboard event arrives during the transition to the dialog.
 await page.locator('#soundBtn').click();
 await expect(page.locator('#audioPanel')).toBeVisible();
 await page.evaluate(() => {
  document.querySelector('.pad-interact').click();
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true}));
 });
 expect(await readFloor()).toBe(1);
 await expect(page.locator('#audioPanel')).toBeVisible();
 await page.locator('#audioPanel').getByRole('button',{name:'Done'}).click();
 await expect(page.locator('#audioPanel')).toBeHidden();
 await descend.click();
 await expect.poll(readFloor, {timeout: 30000}).toBe(2);
 const arrival=await readState();
 expect(arrival.hall).toMatchObject({index:0,x:6,y:7});
 expect(arrival.recapHold.fromFloor).toBe(1);
 expect(arrival.collapseLeft).toBe(900);
 expect(Math.ceil(arrival.hunger)).toBe(42);
 expect(arrival.minorHealUntil).toBe(initialDeadline);
 await page.reload();
 await expect(page.getByRole('meter',{name:'Hunger fullness'})).toHaveAttribute('aria-valuenow','42');
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect(page.locator('#collapseClock')).toHaveText(/^RECAP /);
 await expect(page.locator('#objective')).toContainText('FLOOR 02 SAFE ROOM');
 await expect(page.locator('#goals')).toContainText('Watching is optional');
 expect((await readState()).recapHold).toEqual(arrival.recapHold);
 expect((await readState()).minorHealUntil).toBe(initialDeadline);
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#toast')).toContainText('exit opens when the episode recap ends');
 expect((await readState()).collapseLeft).toBe(900);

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
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await page.evaluate(endsAt => {
  const realNow=Date.now.bind(Date),offset=endsAt-realNow()+100;
  Date.now=()=>realNow()+offset;
 },arrival.recapHold.endsAt);
 await expect(page.locator('#toast')).toContainText('RECAP ENDED');
 await expect(page.locator('#collapseClock')).toHaveText(/^FLOOR COLLAPSE /);
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 await expect.poll(async () => (await readState()).hall).toBeNull();
 expect((await readState()).recapHold).toBeUndefined();
});

test('party guests receive the arrival sanctuary hold without resetting its deadline', async ({page}) => {
 test.setTimeout(90_000);
 await startRunEndingFixture(page,{floor:1,player:{
  rowanIntroduced:true,guildTrained:true,layoutVersion:4,
  achievements:['Even Cowards Need a Break']
 }});
 const announce=({floor,hold,collapse=900})=>window.dispatchEvent(new CustomEvent('dcknet',{
  detail:{type:'world',world:{floor,layoutVersion:4,collapse,recapHold:hold,enemies:[]}}
 }));
 const hold=await page.evaluate(() => {
  window.DCKNet={...window.DCKNet,inRoom:true,isHost:false,sendState(){}};
  return {fromFloor:1,endsAt:Date.now()+90_000};
 });
 await page.evaluate(announce,{floor:2,hold});
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect(page.locator('#objective')).toContainText('FLOOR 02 SAFE ROOM');
 const arrived=await readRunEndingSave(page);
 expect(arrived.state.recapHold).toEqual(hold);
 await page.evaluate(announce,{floor:2,hold:{...hold,endsAt:hold.endsAt+20_000}});
 await page.evaluate(announce,{floor:1,hold:null,collapse:0});
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#toast')).toContainText('exit opens when the episode recap ends');
 expect((await readRunEndingSave(page)).state).toMatchObject({floor:2,recapHold:hold});
 await page.evaluate(endsAt => {
  const realNow=Date.now.bind(Date),offset=endsAt-realNow()+100;
  Date.now=()=>realNow()+offset;
 },hold.endsAt);
 await expect(page.locator('#toast')).toContainText('RECAP ENDED');
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 const firstExit=(await readRunEndingSave(page)).state;
 expect(firstExit.hall).toBeNull();
 // Simulate a second host descent while the guest is still holding the
 // joystick. The old contact must not move the crawler in the new sanctuary.
 const nextHold=await page.evaluate(()=>({fromFloor:2,endsAt:Date.now()+90_000}));
 await page.locator('#joystick').evaluate((el,hold)=>{
  const rect=el.getBoundingClientRect();
  const touch={identifier:87,target:el,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height*.85};
  const start=new Event('touchstart',{bubbles:true,cancelable:true});
  Object.defineProperties(start,{touches:{value:[touch]},changedTouches:{value:[touch]}});
  el.dispatchEvent(start);
  window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'world',world:{
   floor:3,layoutVersion:4,collapse:900,recapHold:hold,enemies:[]
  }}}));
 },nextHold);
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect(page.locator('#objective')).toContainText('FLOOR 03 SAFE ROOM');
 await expect.poll(()=>page.locator('#joyKnob').evaluate(el=>el.style.transform)).toBe('');
 const secondArrival=(await readRunEndingSave(page)).state;
 expect(secondArrival.hall).toMatchObject({index:0,x:6,y:7});
 expect(secondArrival.recapHold).toEqual(nextHold);
 await page.evaluate(endsAt=>{
  const realNow=Date.now.bind(Date),offset=endsAt-realNow()+100;
  Date.now=()=>realNow()+offset;
 },nextHold.endsAt);
 await expect(page.locator('#toast')).toContainText('RECAP ENDED');
 const joy=await page.locator('#joystick').boundingBox();
 expect(joy).not.toBeNull();
 await page.touchscreen.tap(joy.x+joy.width/2,joy.y+joy.height*.85);
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 03');
 await expect.poll(async()=> (await readRunEndingSave(page)).state.hall).toBeNull();
 const exited=await readRunEndingSave(page);
 expect(exited.state).toMatchObject({floor:3,x:secondArrival.hall.returnX,y:secondArrival.hall.returnY});
 expect(exited.state.recapHold).toBeUndefined();
 expect(exited.tiles[exited.state.y][exited.state.x]).toBe(1);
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

test('joystick reverses an active step and moves inside sanctuary rooms',async({page})=>{
 const moveStick=async(type,x,y,releaseImmediately=false)=>page.locator('#joystick').evaluate((el,{type,x,y,releaseImmediately})=>{
  const b=el.getBoundingClientRect();
  const touch={identifier:17,target:el,clientX:b.left+b.width*(.5+x),clientY:b.top+b.height*(.5+y)};
  const dispatch=kind=>{
   const event=new Event(kind,{bubbles:true,cancelable:true});
   const active=kind==='touchend'?[]:[touch];
   Object.defineProperties(event,{touches:{value:active},changedTouches:{value:[touch]}});
   el.dispatchEvent(event);
  };
  dispatch(type);
  if(releaseImmediately)dispatch('touchend');
 },{type,x,y,releaseImmediately});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);

 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await expect(page.locator('#modal')).toBeHidden();
 const start=await saved();

 await moveStick('touchstart',.42,0);
 await page.waitForTimeout(70);
 await moveStick('touchmove',-.42,0);
 await expect.poll(()=>page.locator('#joyKnob').evaluate(el=>el.style.transform)).toContain('translate(-');
 await page.waitForTimeout(230);
 await moveStick('touchend',0,0);
 await expect.poll(()=>page.locator('#joyKnob').evaluate(el=>el.style.transform)).toBe('');
 await expect.poll(async()=>(await saved()).x).toBeLessThanOrEqual(start.x);

 const beforeDown=await saved();
 await moveStick('touchstart',0,.42);
 await page.waitForTimeout(350);
 await moveStick('touchend',0,0);
 await expect.poll(async()=>(await saved()).y).toBeGreaterThan(beforeDown.y);

 await page.evaluate(()=>{
  const save=JSON.parse(localStorage.getItem('dck-final-save-v1'));
  Object.assign(save.state,{
   chapter:'mine',floor:1,rowanIntroduced:true,guildTrained:true,identityLocked:true,
   hall:{index:0,x:6,y:7,returnX:5,returnY:6,wing:'lounge'},
   sanctuaries:[{door:{x:5,y:5},room:{x:4,y:4,w:4,h:4},residents:[],visitedGuild:true}],
   safe:null,scenery:[],rivals:[],dead:false
  });
  save.entities=[];save.encounter=null;
  sessionStorage.setItem('dck-joystick-hall-fixture',JSON.stringify(save));
 });
 await page.addInitScript(()=>{
  const fixture=sessionStorage.getItem('dck-joystick-hall-fixture');
  if(!fixture)return;
  localStorage.setItem('dck-final-save-v1',fixture);
  sessionStorage.removeItem('dck-joystick-hall-fixture');
 });
 await page.reload();
 await expect.poll(async()=>Boolean((await saved()).hall)).toBe(true);
 // Touchstart commits one step synchronously. Release in the same browser task
 // so a slow runner cannot keep the joystick held through a second step.
 await moveStick('touchstart',0,-.42,true);
 await expect.poll(()=>page.locator('#joyKnob').evaluate(el=>el.style.transform)).toBe('');
 await expect.poll(async()=>(await saved()).hall.y).toBe(6);
 // The released joystick must remain idle for longer than one walking step.
 await page.waitForTimeout(350);
 expect((await saved()).hall).toMatchObject({x:6,y:6,wing:'lounge'});
});

test('surface to guild induction and backpack',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await expect(page.locator('#surfaceFilm')).toBeVisible();
 if(process.env.DCK_VISUAL_DIR){await page.waitForTimeout(1400);await captureVisualEvidence(page,'01a-seattle-prologue');await page.locator('#filmNext').click();await page.locator('#skipSurvey').click();await expect(page.locator('#surfaceFilm')).toBeVisible();await page.waitForTimeout(2500);await captureVisualEvidence(page,'01b-seattle-collapse')}
 await page.locator('#filmSkip').click();
 await captureVisualEvidence(page,'02-seattle-street');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 const assertNoForcedAccessories=async()=>{const p=await saved();for(const id of ['odd-toe-ring','odd-button']){expect([...p.inventory,...(p.storage||[]),...(p.tradeInventory||[])].some(i=>i.id===id&&i.qty>0)).toBe(false);expect(Object.values(p.equipment||{})).not.toContain(id)}};
 await assertNoForcedAccessories();
 // The surface threshold leads directly onto the playable stairwell.
 await page.keyboard.down('ArrowDown');
 try{await expect(page.locator('#surfaceEnter')).toBeVisible({timeout:20000})}finally{await page.keyboard.up('ArrowDown')}
 await page.locator('#surfaceEnter').click();
 await expect.poll(async()=> (await saved()).chapter).toBe('descent');
 const stairStart = await saved();
 expect(stairStart).toMatchObject({x: 5, y: 2});
 await captureVisualEvidence(page,'03-descent-entry');
 // The sidewall blocks further travel. Returning to the center opens all three flights.
 await page.keyboard.down('ArrowLeft');
 try {
  await expect.poll(async () => (await saved()).x).toBe(3);
  await page.waitForTimeout(400);
  expect((await saved()).x).toBe(3);
 } finally {
  await page.keyboard.up('ArrowLeft');
 }
 for (const x of [4, 5]) {
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await saved()).x).toBe(x);
 }
 await page.keyboard.down('ArrowDown');
 try {
  await expect.poll(async () => (await saved()).y).toBeGreaterThanOrEqual(11);
 } finally {
  await page.keyboard.up('ArrowDown');
 }
 // Settle the released direction before checking that the in-flight landing save reloads.
 await expect.poll(async () => (await saved()).y).toBeLessThan(15);
 await page.waitForTimeout(400);
 const midway = await saved();
 await captureVisualEvidence(page,'04-descent-stairs');
 expect(midway.y).toBeGreaterThan(stairStart.y);
 await page.reload();
 await expect.poll(async () => (await saved()).chapter).toBe('descent');
 expect((await saved()).y).toBe(midway.y);
 await page.keyboard.down('ArrowDown');
 try {
  await expect.poll(async () => !!(await saved()).hall, {timeout: 30000}).toBe(true);
 } finally {
  await page.keyboard.up('ArrowDown');
 }
 expect((await saved()).y).toBe(39);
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
 await assertNoForcedAccessories();
 for(let i=0;i<10&&await page.locator('#awardScreen').isVisible();i++)await page.locator('#awardSkip').click();
 await captureVisualEvidence(page,'05-guild-induction');
 await page.locator('#packBtn').click();
 await expect(page.locator('[data-bag-section="general"]')).toBeVisible();
 await page.locator('[data-bag-section="boxes"]').click();
 await expect(page.locator('[data-bag-section="boxes"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-bag-section="trade"]').click();
 await expect(page.locator('[data-bag-section="trade"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#modalClose').click();
 await page.reload();
 await expect.poll(async()=> (await saved()).guildTrained).toBe(true);
 await assertNoForcedAccessories();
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

test('a field backpack ambush closes item inspection, offers unarmed moves and preserves the retreat after reload', async ({page}) => {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(() => {
  const key = 'dck-final-save-v1';
  const save = JSON.parse(localStorage.getItem(key));
  Object.assign(save.state, {
   floor: 1, chapter: 'mine', guildTrained: true, hall: null, x: 5, y: 5,
   collapseLeft: 900, arena: null, sanctuaries: [], safe: null, scenery: [],
   rivals: [], inventory: [{id: 'tonic', name: 'Health tonic', qty: 1}], patrolFloor: 1, rivalFloor: 1, hazardFloor: 1, discoveryFloor: 1, secretFloor: 1
  });
  save.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2)
  );
  save.seen = save.tiles.map(row => row.map(() => true));
  save.entities = [{
   type: 'enemy', name: 'Retreat Test Rat', sprite: 'sewer-rat',
   small: true, alive: true, x: 7, y: 5, hp: 12, max: 12, atk: 1, armor: 0,
   xp: 2, rosterVersion: 2, pursuit: 8, pursuitDelay: 3.5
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
 await page.locator('#packBtn').click();
 await expect(page.locator('.bag-layout')).toBeVisible();
 await page.locator('[data-bag-section="general"]').click();
 await page.locator('.bag-slot[data-slot]').filter({hasText: 'Health tonic'}).click();
 const inspect = page.locator('#inspectScreen');
 await expect(inspect).toBeVisible();
 await expect(page.locator('.duel')).toBeVisible({timeout: 15000});
 await expect(page.locator('.bag-layout')).toHaveCount(0);
 await expect(inspect).toBeHidden();
 for (const move of ['Punch', 'Kick', 'Stomp']) await expect(page.getByRole('button', {name: move, exact: true})).toBeVisible();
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
 expect(escaped.state.inventory.find(item => item.id === 'tonic')?.qty).toBe(1);
 expect(escaped.entities[0]).toMatchObject({alive: true, hp: 12});
 await page.reload();
 await expect(page.locator('#game')).toBeVisible();
 await expect(page.locator('.duel')).toBeHidden();
});

async function openGuardianArenaFixture(page) {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(()=>{
  const key='dck-final-save-v1',o=JSON.parse(localStorage.getItem(key));
  Object.assign(o.state,{floor:3,chapter:'mine',guildTrained:true,hall:null,x:5,y:5,hp:100,maxHp:100,power:22,armor:12,collapseLeft:900,arena:{x:6,y:3,w:6,h:6,gates:[]},sanctuaries:[],safe:null,scenery:[],rivals:[],patrolFloor:3,rivalFloor:3,hazardFloor:3,discoveryFloor:3,secretFloor:3,achievements:['Management Has Been Terminated','Getting stronger','Scavenger','Suspiciously Competent Wandering'],inventory:[]});
  o.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>x>0&&y>0&&x<15&&y<15?1:2));
  o.seen=o.tiles.map(row=>row.map(()=>true));
  o.entities=[{type:'enemy',name:'Pip, Keeper of the Cage',sprite:'goblin',small:true,boss:true,alive:true,x:7,y:5,hp:45,max:45,atk:12,armor:2,xp:100,balanceVersion:1,contents:[{id:'gold',qty:9}]}];
  o.encounter=null;sessionStorage.setItem('dck-smoke-fixture',JSON.stringify(o));
 });
 // Install the fixture at document start, after any previous page's unload autosave.
 await page.addInitScript(()=>{const fixture=sessionStorage.getItem('dck-smoke-fixture');if(fixture){localStorage.setItem('dck-final-save-v1',fixture);sessionStorage.removeItem('dck-smoke-fixture')}});
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.floor)).toBe(3);
}

for (const reducedMotion of ['no-preference', 'reduce']) {
 test(`guardian warning respects ${reducedMotion} motion preference`, async ({page}) => {
  await page.emulateMedia({reducedMotion});
  await openGuardianArenaFixture(page);
  const warning = page.getByRole('alert').filter({hasText: 'GET READY TO BATTLE'});
  await expect(warning).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(warning).toBeVisible();
  const colors = await warning.evaluate(banner => {
   const background = () => getComputedStyle(banner).backgroundColor;
   const [pulse] = banner.getAnimations();
   if (!pulse) return [background()];
   const duration = pulse.effect.getComputedTiming().duration;
   pulse.pause();
   return [0, duration / 2, duration].map(time => {
    pulse.currentTime = time;
    return background();
   });
  });
  expect(colors).toEqual(reducedMotion === 'reduce'
   ? ['rgb(120, 12, 24)']
   : ['rgb(120, 12, 24)', 'rgb(197, 33, 50)', 'rgb(120, 12, 24)']);
  await expect(warning).toHaveCount(0);
 });
}

test('guardian battle controls, victory and corpse loot',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await openGuardianArenaFixture(page);
 const warning = page.locator('#guardianWarning');
 await expect(warning).toHaveCount(0);
 await expect(page.locator('#bossbar')).toHaveClass(/hidden/);
 await page.keyboard.press('ArrowRight');
 await expect(warning).toBeVisible();
 await expect(warning).toHaveText('⚠ GET READY TO BATTLE ⚠');
 await expect(warning).toHaveAttribute('role', 'alert');
 await expect(page.locator('.duel')).toBeVisible();
 await expect(page.getByRole('button',{name:'Run away'})).toHaveCount(0);
 await expect(page.locator('#bossbar')).not.toHaveClass(/hidden/);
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

 const readyAttack = page.locator('[data-boss="punch"]:enabled');
 const victory = page.locator('#bossDone');
 for (let i = 0; i < 3; i++) {
  if (await victory.isVisible()) break;
  await readyAttack.click();
  // Victory replaces the attack buttons. Observe both possibilities in one query.
  await expect(readyAttack.or(victory)).toBeVisible({timeout: 10000});
 }
 await expect(victory).toBeVisible();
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
 await page.getByRole('button',{name:'All',exact:true}).click();
 await page.getByRole('button',{name:'Move to For sale',exact:true}).click();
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
 await page.getByRole('button',{name:'All',exact:true}).click();
 await page.getByRole('button',{name:'Return to backpack',exact:true}).click();
 await page.locator('[data-bag-section="boxes"]').click();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Gold loot box'}).click();
 await page.getByRole('button',{name:/Leave your shit in the dungeon/}).click();
 await page.getByRole('button',{name:'All',exact:true}).click();
 await page.getByRole('button',{name:'Leave your shit in the dungeon',exact:true}).click();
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

async function startRunEndingFixture(page, {floor, player, enemy, stairs = false, walls = [], extraEntities = []}) {
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(({key, floor, player, enemy, stairs, walls, extraEntities}) => {
  const run = JSON.parse(localStorage.getItem(key));
  Object.assign(run.state, {
   chapter: 'mine', floor, guildTrained: true, hall: null, x: 5, y: 5,
   hp: 100, maxHp: 100, safe: null, sanctuaries: [], scenery: [], rivals: [],
   patrolFloor: floor, rivalFloor: floor, hazardFloor: floor, discoveryFloor: floor,
   secretFloor: floor, ...player
  });
  run.tiles = Array.from({length: 16}, (_, y) =>
   Array.from({length: 16}, (_, x) => x > 0 && y > 0 && x < 15 && y < 15 ? 1 : 2));
  for (const [x, y] of walls) run.tiles[y][x] = 2;
  if (stairs) run.tiles[5][5] = 3;
  run.seen = run.tiles.map(row => row.map(() => true));
  run.entities = enemy ? [{
   type: 'enemy', sprite: 'goblin', x: 7, y: 5, alive: true, armor: 0,
   xp: 1, balanceVersion: 1, rosterVersion: 2, ...enemy
  }] : [];
  run.entities.push(...extraEntities);
  run.encounter = null;
  sessionStorage.setItem('dck-run-ending-fixture', JSON.stringify(run));
 }, {key: runEndingSaveKey, floor, player, enemy, stairs, walls, extraEntities});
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

for (const [remaining,phase,landscape] of [[299,'evacuation',false],[59,'danger',true],[9,'critical',false]]) {
 test('prominent collapse clock shows '+phase+' without covering field controls',async({page})=>{
  if(landscape)await page.setViewportSize({width:844,height:390});
  await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:remaining,retreatGrace:120,inventory:[],equipment:{}}});
  const clock=page.locator('#collapseClock');
  await expect(clock).toHaveAttribute('data-phase',phase);
  await expect(clock).toHaveText(/^FLOOR COLLAPSE [0-9]{2}:[0-9]{2}$/);
  const box=await clock.boundingBox(),joy=await page.locator('#joystick').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width+1);
  expect(box.y+box.height).toBeLessThan(joy.y);
  expect(await clock.locator('.collapse-value').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(22);
 });
}

test('a newly transformed pet shows the five-win progression after reload', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 2,
  player: {rowanIntroduced: true, identityLocked: true, collapseLeft: 850,
   pet: {species: 'dog', crawler: false, level: 1, wins: 4},
   inventory: [{id: 'biscuit', name: 'Enchanted biscuit', qty: 1}]}
 });
 const shortcut = page.locator('.bottom-tabs [data-tab="companions"]');
 const dialog = page.getByRole('dialog', {name: 'Companions'});
 const progress = dialog.getByRole('progressbar', {name: 'Progress to next level'});
 const verify = async () => {
  await expect(dialog).toContainText('Level 1');
  await expect(dialog).toContainText('5 victories to next level');
  await expect(progress).toHaveAttribute('value', '0');
  await expect(progress).toHaveAttribute('max', '5');
  const {state} = await readRunEndingSave(page);
  expect(state.pet).toMatchObject({species: 'dog', crawler: true, level: 1, wins: 0});
  expect(state.inventory.some(item => item.id === 'biscuit' && item.qty > 0)).toBe(false);
 };
 await shortcut.tap();
 await dialog.getByRole('button', {name: /Feed enchanted biscuit/}).tap();
 await verify();
 await page.reload({waitUntil: 'domcontentloaded'});
 await shortcut.tap();
 await verify();
});

test('skills shortcut shows available points and updates after training and reload',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,skillPoints:1,inventory:[],equipment:{}}});
 const shortcut=page.locator('.bottom-tabs [data-tab="skills"]'),read=async()=> (await readRunEndingSave(page)).state;
 await expect(shortcut).toHaveAccessibleName('Skills — 1 unspent skill point');
 await expect(shortcut.locator('.skill-point-count')).toHaveText('1 SP');
 await shortcut.tap();
 await expect(page.locator('.bag-layout')).toHaveAttribute('data-section','skills');
 await expect(page.locator('.skill-root')).toContainText('1 SP available');
 const foundation=page.locator('[data-path="Foundations"]');
 if(!await foundation.evaluate(el=>el.open))await foundation.locator('summary').tap();
 const before=(await read()).power;
 await foundation.locator('[data-up="power"]').tap();
 await expect(page.locator('.skill-root')).toContainText('0 SP available');
 expect((await read()).power).toBe(before+2);
 await page.locator('#modalClose').tap();
 await expect(shortcut).toHaveAccessibleName('Skills');
 await expect(shortcut.locator('.skill-point-count')).toBeHidden();
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(shortcut).toHaveAccessibleName('Skills');
 await page.locator('#mobileStatus').tap();
 await page.locator('.status-panels [data-tab="skills"]').tap();
 await expect(page.locator('.bag-layout')).toHaveAttribute('data-section','skills');
 await page.locator('#modalClose').tap();
 await expect(page.locator('body')).not.toHaveClass(/status-open/);
});

test('status-origin backpack exits to field after nested inspection and long scrolling',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,inventory:[{id:'torch',name:'Torch',qty:2}],equipment:{}}});
 const status=page.locator('#mobileStatus'),modal=page.locator('#modal'),arrow=page.locator('#modalClose');
 await status.tap();await expect(page.locator('body')).toHaveClass(/status-open/);
 await page.locator('.status-panels button[data-tab="inventory"]').tap();await expect(modal).toBeVisible();
 await page.locator('.bag-slot[title="Torch"]').tap();
 await expect(page.locator('#inspectScreen')).toBeVisible();
 await page.locator('#inspectBack').tap();await expect(page.locator('#inspectScreen')).toBeHidden();
 await expect(page.locator('.bag-layout')).toBeVisible();
 await page.locator('.modal-card').evaluate(el=>{const spacer=document.createElement('div');spacer.style.height='1600px';el.querySelector('#modalBody').append(spacer);el.scrollTop=el.scrollHeight});
 const rect=await arrow.boundingBox();expect(rect.y).toBeGreaterThanOrEqual(0);expect(rect.y+rect.height).toBeLessThanOrEqual(page.viewportSize().height);
 await arrow.tap();await expect(modal).toBeHidden();await expect(page.locator('body')).not.toHaveClass(/status-open/);
 const coords=page.locator('#coords'),before=await coords.innerText(),joy=await page.locator('#joystick').boundingBox();
 await page.touchscreen.tap(joy.x+joy.width*.8,joy.y+joy.height*.5);await expect(coords).not.toHaveText(before);
 expect((await readRunEndingSave(page)).state.inventory.find(i=>i.id==='torch').qty).toBe(2);
});
test('level gains aggregate into a nonblocking announcement and persistent skill point reminder',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,level:1,xp:0,nextXp:100,skillPoints:0,power:20,armor:8,equipment:{},inventory:[],kills:5,achievements:['Getting stronger','First blood','Local Pest Control']},enemy:{name:'Progression regression sentry',hp:1,max:150,atk:8,cool:0,xp:400}});
 await page.keyboard.press('Space');await page.getByRole('button',{name:'Punch',exact:true}).tap();
 await expect(page.locator('.duel')).toBeHidden();
 const banner=page.locator('#levelNotice'),points=page.locator('.skill-point-reminder');
 await expect(banner).toHaveText('LEVEL UP — LEVEL 3 · +2 SP · 2 SP AVAILABLE');
 await expect(banner).toBeVisible();await expect(points).toHaveText('SKILL POINTS · 2 AVAILABLE');
 expect(await banner.evaluate(el=>getComputedStyle(el).pointerEvents)).toBe('none');
 const state=(await readRunEndingSave(page)).state;expect(state.level).toBe(3);expect(state.skillPoints).toBe(2);
 await page.reload({waitUntil:'domcontentloaded'});await expect(banner).toBeHidden();await expect(points).toHaveText('SKILL POINTS · 2 AVAILABLE');
 await page.locator('#packBtn').tap();await page.locator('[data-bag-section="skills"]').tap();
 await page.locator('[data-up="power"]').tap();await page.locator('[data-up="power"]').tap();
 await expect(page.locator('.skill-root')).toContainText('0 SP available');
 await page.locator('#modalClose').tap();await expect(points).toHaveCount(0);
});

test('resolved attacks earn distinct mastery, rank up and retain progress through reload',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,power:10,armor:8,attackMastery:{punch:4},equipment:{},inventory:[]},enemy:{name:'Mastery regression sentry',hp:150,max:150,atk:8,cool:0,xp:20}});
 await page.keyboard.press('Space');
 const turn=page.locator('.duel small').first(),read=async()=> (await readRunEndingSave(page)).state;
 await expect(turn).toContainText('TURN 1');
 await page.getByRole('button',{name:'Punch',exact:true}).tap();
 await expect(turn).toContainText('TURN 2');expect((await read()).attackMastery).toEqual({punch:5});
 await page.getByRole('button',{name:'Guard',exact:true}).tap();
 await expect(turn).toContainText('TURN 3');expect((await read()).attackMastery).toEqual({punch:5});
 await page.getByRole('button',{name:'Kick',exact:true}).tap();
 await expect(turn).toContainText('TURN 4');expect((await read()).attackMastery).toEqual({punch:5,kick:1});
 await page.reload({waitUntil:'domcontentloaded'});await expect(turn).toContainText('TURN 4');expect((await read()).attackMastery).toEqual({punch:5,kick:1});
 await page.getByRole('button',{name:'Run away',exact:true}).tap();
 await page.locator('#packBtn').tap();await page.locator('[data-bag-section="skills"]').tap();
 const mastery=page.locator('[data-path="Attack mastery"]');await mastery.locator('summary').tap();
 await expect(mastery).toContainText('Punch · Mastery 2/5');await expect(mastery).toContainText('5/15 resolved hits · +5% damage');
 await expect(mastery).toContainText('Kick · Mastery 1/5');
});

test('first victory queues two achievement banners and persists one Bronze reward', async ({page}) => {
 await page.emulateMedia({reducedMotion: 'reduce'});
 await startRunEndingFixture(page, {floor: 2, player: {collapseLeft: 850, rowanIntroduced: true,
  identityLocked: true, retreatGrace: 120, crawlAwardsStarted: true, kills: 0, xp: 0, power: 12,
  achievements: [], achievementPrizes: {}, inventory: [], equipment: {}},
  enemy: {name: 'First victory sentry', hp: 1, max: 1, atk: 1, xp: 1}});
 // Keep the separate random victory drop and wandering award out of this scenario.
 await page.evaluate(() => { Math.random = () => 0.5; });
 const award = page.locator('#awardScreen');
 const title = award.locator('#awardName');
 const reward = award.locator('#awardReward');
 const skip = award.getByRole('button', {name: 'Skip announcement'});
 const coords = page.locator('#coords');
 const savedAward = async () => {
  const {state} = await readRunEndingSave(page);
  return {kills: state.kills, prize: state.achievementPrizes['Local Pest Control'],
   awards: state.achievements.filter(name => ['First blood', 'Local Pest Control'].includes(name)),
   bronze: state.inventory.filter(item => item.id === 'box-Bronze').map(item => item.qty)};
 };
 await page.keyboard.press('Space');
 await page.getByRole('button', {name: 'Punch', exact: true}).tap();
 await expect(title).toHaveText('First blood');
 await expect(award.locator('#awardDescription')).toContainText('first fight');
 await expect(reward).toBeHidden();
 await page.keyboard.press('ArrowDown');
 await expect(coords).toContainText('Y: 05');
 await skip.tap();
 await expect(title).toHaveText('Local Pest Control');
 await expect(reward).toContainText('Bronze loot box ×1');
 await page.keyboard.press('ArrowDown');
 await expect(coords).toContainText('Y: 05');
 await skip.tap();
 await expect(award).toBeHidden();
 await page.keyboard.press('ArrowDown');
 await expect(coords).toContainText('Y: 06');
 const earned = {kills: 1, prize: 'Bronze', awards: ['First blood', 'Local Pest Control'], bronze: [1]};
 expect(await savedAward()).toEqual(earned);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(coords).toContainText('Y: 06');
 await expect(award).toBeHidden();
 expect(await savedAward()).toEqual(earned);
});

test('regular combat resolves a punch, reloads the turn and retreats from a strong enemy',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,power:10,armor:8,equipment:{},inventory:[]},enemy:{name:'Retreat regression sentry',hp:150,max:150,atk:8,cool:0}});
 await page.keyboard.press('Space');
 const turn=page.locator('.duel small').first(),punch=page.getByRole('button',{name:'Punch',exact:true});
 await expect(turn).toContainText('TURN 1');await expect(punch).toBeEnabled();
 const before=(await readRunEndingSave(page)).entities[0].hp;
 await punch.tap();await expect(turn).toContainText('TURN 2');
 await expect.poll(async()=> (await readRunEndingSave(page)).entities[0].hp).toBeLessThan(before);
 const damaged=(await readRunEndingSave(page)).entities[0].hp;
 await page.reload({waitUntil:'domcontentloaded'});await expect(turn).toContainText('TURN 2');await expect(punch).toBeEnabled();
 expect((await readRunEndingSave(page)).entities[0].hp).toBe(damaged);
 await page.getByRole('button',{name:'Run away',exact:true}).tap();await expect(page.locator('.duel')).toBeHidden();
 const escaped=await readRunEndingSave(page);expect(escaped.encounter).toBeNull();expect(escaped.entities[0].alive).toBe(true);expect(escaped.entities[0].pursuit).toBeGreaterThan(0);
 expect(escaped.state.retreatGrace).toBeGreaterThan(0);
 await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('.duel')).toBeHidden();
 const coords=page.locator('#coords'),position=await coords.innerText(),joy=await page.locator('#joystick').boundingBox();
 await page.touchscreen.tap(joy.x+joy.width*.2,joy.y+joy.height*.5);await expect(coords).not.toHaveText(position);
});

test('combat commands recover from failed audio and animation frames without duplicate turns',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,power:10,armor:8,equipment:{},inventory:[]},enemy:{name:'Presentation fault sentry',hp:150,max:150,atk:8,cool:0}});
 await page.keyboard.press('Space');
 const turn=page.locator('.duel small').first(),punch=page.getByRole('button',{name:'Punch',exact:true}),guard=page.getByRole('button',{name:'Guard',exact:true});
 await expect(turn).toContainText('TURN 1');
 await page.evaluate(()=>{
  const original=window.dungeonActionEffect;
  window.dungeonActionEffect=function(...args){window.dungeonActionEffect=original;window.dckAudioFault=true;throw Error('Injected combat audio failure')};
 });
 await punch.tap();
 await expect(turn).toContainText('TURN 2');
 const afterPunch=await readRunEndingSave(page);
 expect(afterPunch.entities[0].hp).toBeLessThan(150);
 expect(await page.evaluate(()=>window.dckAudioFault)).toBe(true);
 await expect(guard).toBeEnabled();
 await page.evaluate(()=>{
  const original=CanvasRenderingContext2D.prototype.clearRect;
  let frames=0;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){
   if(this.canvas.width===240&&this.canvas.height===120&&this.canvas.getAttribute('aria-hidden')==='true'&&++frames===2){
    CanvasRenderingContext2D.prototype.clearRect=original;
    window.dckFrameFault=true;throw Error('Injected asynchronous combat frame failure');
   }
   return original.apply(this,args);
  };
 });
 await guard.tap();
 await expect(turn).toContainText('TURN 3');
 expect(await page.evaluate(()=>window.dckFrameFault)).toBe(true);
 const afterGuard=await readRunEndingSave(page);
 expect(afterGuard.entities[0].hp).toBe(afterPunch.entities[0].hp);
 await expect(punch).toBeEnabled();
 await page.getByRole('button',{name:'Run away',exact:true}).tap();
 await expect(page.locator('.duel')).toBeHidden();
 const escaped=await readRunEndingSave(page);
 expect(escaped.encounter).toBeNull();
 expect(escaped.entities[0].alive).toBe(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.duel')).toBeHidden();
 const coords=page.locator('#coords'),position=await coords.innerText(),joy=await page.locator('#joystick').boundingBox();
 await page.touchscreen.tap(joy.x+joy.width*.2,joy.y+joy.height*.5);
 await expect(coords).not.toHaveText(position);
});

test('host combat resumes when a waiting ally walks out of range',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,power:10,armor:8,equipment:{},inventory:[]},enemy:{name:'Party wait sentry',hp:150,max:150,atk:8,cool:0}});
 await page.evaluate(()=>{
  window.DCKNet={...window.DCKNet,inRoom:true,isHost:true,recovering:false,sendWorld(){},sendState(){}};
  window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'players',players:{ally:{name:'Waiting ally',floor:2,x:5,y:5,hp:100}}}}));
 });
 await page.keyboard.press('Space');
 const turn=page.locator('.duel small').first(),punch=page.getByRole('button',{name:'Punch',exact:true});
 await expect(turn).toContainText('TURN 1');
 await punch.tap();
 await expect(page.getByText('Your action is locked. Waiting for nearby crawlers.',{exact:true})).toBeVisible();
 await expect(punch).toBeDisabled();
 expect((await readRunEndingSave(page)).entities[0].hp).toBe(150);
 await page.evaluate(()=>{
  // Still connected; only the position changes, with no player_left event.
  window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'player_state',id:'ally',player:{name:'Waiting ally',floor:2,x:13,y:13,hp:100}}}));
 });
 await expect(turn).toContainText('TURN 2');
 await expect(punch).toBeEnabled();
 const after=await readRunEndingSave(page);
 expect(after.entities[0].hp).toBeLessThan(150);
 await expect(page.getByText('Your action is locked. Waiting for nearby crawlers.',{exact:true})).toBeHidden();
 await page.getByRole('button',{name:'Run away',exact:true}).tap();
 await expect(page.locator('.duel')).toBeHidden();
 expect((await readRunEndingSave(page)).encounter).toBeNull();
});

test('pre-collapse phone survey applies bounded stats once and resumes after reload',async({page})=>{
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmNext').tap();
 await expect(page.locator('#introSurvey')).toBeVisible();
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#introSurvey')).toBeVisible();
 for(let i=0;i<5;i++)await page.locator('[name="survey'+i+'"]').selectOption('0');
 await page.locator('[name="survey3"]').selectOption('3');
 await page.locator('[name="survey5"]').selectOption('1');
 await page.getByRole('button',{name:'Submit survey'}).tap();
 await expect(page.getByRole('heading',{name:'THE COLLAPSE'})).toBeVisible();
 let run=(await readRunEndingSave(page)).state;
 expect(run.introSurvey).toMatchObject({trait:'endurance',affinity:'kick',hp:8,power:0,armor:0});
 expect(run).toMatchObject({maxHp:108,hp:108,power:8,armor:0,gold:0,inventory:[]});
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'THE COLLAPSE'})).toBeVisible();
 await page.locator('#filmSkip').tap();
 run=(await readRunEndingSave(page)).state;expect(run.maxHp).toBe(108);expect(run.introComplete).toBe(true);
});
test('skipping phone survey retains default human starting stats',async({page})=>{
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmNext').tap();await page.locator('#skipSurvey').tap();
 await page.locator('#filmSkip').tap();
 expect((await readRunEndingSave(page)).state).toMatchObject({introSurvey:{skipped:true},maxHp:100,hp:100,power:8,armor:0});
});

test('scenery ground shadows respect field sight and solid prop collision',async({page})=>{
 await page.addInitScript(()=>{
  const original=CanvasRenderingContext2D.prototype.fillRect;
  const probe=document.createElement('canvas').getContext('2d');probe.fillStyle='#080b12a0';
  const core=probe.fillStyle;
  window.dckSceneryShadows={visible:0,hidden:0};
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
   if(this.canvas.id==='game'&&this.fillStyle===core&&w===15&&h===4){
    if(x===201&&y===184)window.dckSceneryShadows.visible++;
    if(x===169&&y===248)window.dckSceneryShadows.hidden++;
   }
   return original.call(this,x,y,w,h);
  };
 });
 await startRunEndingFixture(page,{floor:1,player:{rowanIntroduced:true,collapseLeft:850,retreatGrace:120,wallglassSteps:0,scenery:[{x:6,y:5,art:0},{x:5,y:7,art:0}]},walls:[[5,6]]});
 await expect.poll(()=>page.evaluate(()=>window.dckSceneryShadows.visible)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>window.dckSceneryShadows.hidden)).toBe(0);
 const coords=page.locator('#coords'),before=await coords.innerText();
 await page.keyboard.press('ArrowRight');await expect(coords).toHaveText(before);
 await page.keyboard.press('ArrowLeft');await expect(coords).not.toHaveText(before);
 expect((await readRunEndingSave(page)).state.scenery).toEqual([{x:6,y:5,art:0},{x:5,y:7,art:0}]);
});

test('floor-one wall relief renders discovered masonry without changing collision',async({page})=>{
 await page.addInitScript(()=>{
  const original=CanvasRenderingContext2D.prototype.fillRect;
  window.dckReliefPaints=0;
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(this.canvas.id==='game'&&this.fillStyle==='#77736b'&&w===32&&h===5)window.dckReliefPaints++;return original.call(this,x,y,w,h)};
 });
 await startRunEndingFixture(page,{floor:1,player:{rowanIntroduced:true,collapseLeft:850,retreatGrace:120},walls:[[6,5]]});
 await expect.poll(()=>page.evaluate(()=>window.dckReliefPaints)).toBeGreaterThan(0);
 const coords=page.locator('#coords'),before=await coords.innerText();
 await page.keyboard.press('ArrowRight');await expect(coords).toHaveText(before);
 await page.keyboard.press('ArrowDown');await expect(coords).not.toHaveText(before);
 const run=await readRunEndingSave(page);expect(run.tiles[5][6]).toBe(2);
});

for(const [floor,cap] of [[2,'#516e73'],[3,'#71665b']]){
 test('themed wall relief is visible and collision-safe on floor '+floor,async({page})=>{
  await page.addInitScript(color=>{
   const original=CanvasRenderingContext2D.prototype.fillRect;
   window.dckThemedRelief=0;
   CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
    if(this.canvas.id==='game'&&this.fillStyle===color&&w===32&&h===5)window.dckThemedRelief++;
    return original.call(this,x,y,w,h);
   };
  },cap);
  await startRunEndingFixture(page,{floor,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120},walls:[[6,5]]});
  await expect.poll(()=>page.evaluate(()=>window.dckThemedRelief)).toBeGreaterThan(0);
  const coords=page.locator('#coords'),before=await coords.innerText();
  await page.keyboard.press('ArrowRight');await expect(coords).toHaveText(before);
  await page.keyboard.press('ArrowDown');await expect(coords).not.toHaveText(before);
  expect((await readRunEndingSave(page)).tiles[5][6]).toBe(2);
 });
}


for(const [floor,color] of [[1,'#82765f'],[2,'#729a99'],[3,'#a28a6c']]){
 test('early-floor curb trim paints the known north edge on floor '+floor,async({page})=>{
  await page.addInitScript(color=>{
   const original=CanvasRenderingContext2D.prototype.fillRect;
   window.dckCurbPaints=0;
   CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(this.canvas.id==='game'&&this.fillStyle===color&&x===160&&y===161&&w===32&&h===1)window.dckCurbPaints++;return original.call(this,x,y,w,h)};
  },color);
  await startRunEndingFixture(page,{floor,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120},walls:[[5,4]]});
  await expect.poll(()=>page.evaluate(()=>window.dckCurbPaints)).toBeGreaterThan(0);
  const before=await page.locator('#coords').innerText();
  await page.keyboard.press('ArrowUp');await expect(page.locator('#coords')).toHaveText(before);
  await page.keyboard.press('ArrowDown');await expect(page.locator('#coords')).not.toHaveText(before);
 });
}

for (const landscape of [false,true]) {
 test('menu back arrow returns one screen at a time in '+(landscape?'landscape':'portrait'),async({page})=>{
  if(landscape)await page.setViewportSize({width:844,height:390});
  await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,
   inventory:[{id:'torch',name:'Torch',qty:2},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',qty:1}],equipment:{}}});
  const read=async()=> (await readRunEndingSave(page)).state;
  const before=await read();
  const modal=page.locator('#modal'),arrow=page.locator('#modalClose');
  await page.locator('#packBtn').tap();
  await expect(arrow).toHaveAccessibleName('Back');
  await expect(arrow.locator('svg path')).toBeVisible();
  const hitBox=await arrow.boundingBox();
  expect(hitBox.width).toBeGreaterThanOrEqual(44);
  expect(hitBox.height).toBeGreaterThanOrEqual(44);
  await page.locator('.bag-slot[title="Torch"]').tap();
  const inspect=page.locator('#inspectScreen');
  for(const back of [arrow,page.locator('#inspectBack')]){
   await expect(back).toHaveCSS('background-color','rgb(8, 11, 16)');
   await expect(back).toHaveCSS('color','rgb(255, 242, 206)');
   const bounds=await back.boundingBox();
   expect(Math.min(bounds.width,bounds.height)).toBeGreaterThanOrEqual(44);
  }
  await expect(inspect.getByRole('button',{name:'Back'}).locator('svg path')).toBeVisible();
  await inspect.getByRole('button',{name:'Back'}).tap();
  await expect(inspect).toBeHidden();
  await expect(page.locator('.bag-layout')).toBeVisible();

  await page.locator('#bagHot').tap();
  await expect(modal.getByRole('heading',{name:'X · Hot list'})).toBeVisible();
  await arrow.tap();
  await expect(page.locator('.bag-layout')).toBeVisible();
  await page.locator('[data-bag-section="equipped"]').tap();
  await page.locator('[data-gear="weapon"]').tap();
  await expect(modal.getByRole('heading',{name:'Equip weapon'})).toBeVisible();
  await arrow.tap();
  await expect(page.locator('.bag-layout[data-section="equipped"]')).toBeVisible();
  await arrow.tap();
  await expect(modal).toBeHidden();
  const clock=page.locator('#collapseClock'),time=await clock.innerText();
  await expect(clock).not.toHaveText(time);

  const joy=page.locator('#joystick'),coords=page.locator('#coords');
  const origin=await coords.innerText();
  const bounds=await joy.boundingBox();
  await page.touchscreen.tap(bounds.x+bounds.width*.8,bounds.y+bounds.height*.5);
  await expect(coords).not.toHaveText(origin);
  const after=await read();
  expect(after.inventory).toEqual(before.inventory);
  expect(after.equipment).toEqual(before.equipment);
  expect(after.floor).toBe(before.floor);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#creator')).toHaveCount(0);
  expect((await read()).inventory).toEqual(before.inventory);
 });
}

test('inventory compares selected gear directly and skips comparisons for consumables',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,
 inventory:[{id:'torch',name:'Torch',qty:2},{id:'food',name:'Trail ration',qty:1},
 {id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,mods:{power:2},qty:1},
 {id:'rail-hammer-2',name:'Rail hammer',slot:'weapon',rank:2,mods:{power:6,armor:-2},qty:1}],
 equipment:{weapon:'dock-knife-1'}}});
 await page.locator('#packBtn').tap();
 await page.locator('.bag-slot[title="Rail hammer"]').tap();
 const inspect=page.locator('#inspectScreen'),compare=inspect.locator('#itemCompare');
 const table=compare.getByRole('table',{name:'Equipped versus selected item'});
 await expect(table).toBeVisible();
 await expect(table).toContainText('Dock knife · Rank 1');
 await expect(table).toContainText('Rail hammer · Rank 2');
 await expect(table).toContainText('+4');
 const cards=compare.locator('.reward-compare-card');
 await expect(cards).toHaveCount(2);
 await expect(cards.nth(0)).toContainText('CURRENTLY EQUIPPED');
 await expect(cards.nth(0).locator('img')).toHaveAttribute('src','item-art.svg#dock-knife');
 await expect(cards.nth(1)).toContainText('SELECTED ITEM');
 await expect(cards.nth(1).locator('img')).toHaveAttribute('src','item-art.svg#rail-hammer');
 await expect(compare.locator('img')).toHaveCount(2);
 for (const image of await compare.locator('img').all()) {
  await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
 }
 await expect(compare.locator('select')).toHaveCount(0);
 await inspect.getByRole('button',{name:'Back'}).tap();
 await page.locator('.bag-slot[title="Torch"]').tap();
 await expect(inspect).toBeVisible();
 await expect(compare).toBeEmpty();
 await inspect.getByRole('button',{name:'Back'}).tap();
 expect((await readRunEndingSave(page)).state.equipment.weapon).toBe('dock-knife-1');
});

test('inventory quantity picker confirms partial and all moves without moving equipped copy',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,
 inventory:[{id:'torch',name:'Torch',qty:5},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,mods:{power:3},qty:3}],tradeInventory:[],equipment:{weapon:'dock-knife-1'}}});
 const inspect=page.locator('#inspectScreen'),qty=inspect.getByRole('spinbutton',{name:'Transfer quantity'}),read=async()=> (await readRunEndingSave(page)).state;
 const move=async(name)=>{await page.locator('.bag-slot[title="'+name+'"]').tap();await inspect.getByRole('button',{name:/Move .* to For sale/}).tap()};
 await page.locator('#packBtn').tap();
 await move('Torch');await expect(qty).toHaveValue('1');
 await qty.fill('6');await expect(inspect.getByRole('button',{name:'Move to For sale',exact:true})).toBeDisabled();
 await qty.fill('2');await inspect.getByRole('button',{name:'Cancel',exact:true}).tap();
 expect((await read()).inventory.find(i=>i.id==='torch').qty).toBe(5);
 await move('Torch');await qty.fill('2');await inspect.getByRole('button',{name:'Move to For sale',exact:true}).tap();
 expect((await read()).inventory.find(i=>i.id==='torch').qty).toBe(3);
 expect((await read()).tradeInventory.find(i=>i.id==='torch').qty).toBe(2);
 await move('Dock knife');await expect(qty).toHaveAttribute('max','2');
 await inspect.getByRole('button',{name:'All',exact:true}).tap();await expect(qty).toHaveValue('2');
 await inspect.getByRole('button',{name:'Move to For sale',exact:true}).tap();
 expect((await read()).inventory.find(i=>i.id==='dock-knife-1').qty).toBe(1);
 expect((await read()).equipment.weapon).toBe('dock-knife-1');
 await page.locator('[data-bag-section="trade"]').tap();
 await page.locator('.bag-slot[title="Torch"]').tap();
 await qty.fill('1');await inspect.getByRole('button',{name:'Return to backpack',exact:true}).tap();
 expect((await read()).inventory.find(i=>i.id==='torch').qty).toBe(4);
 expect((await read()).tradeInventory.find(i=>i.id==='torch').qty).toBe(1);
 await page.reload({waitUntil:'domcontentloaded'});
 expect((await read()).inventory.find(i=>i.id==='torch').qty).toBe(4);
 expect((await read()).tradeInventory.find(i=>i.id==='dock-knife-1').qty).toBe(2);
});

test('hunger meter follows stamina and rations replenish fullness at maximum health',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,hunger:40,hp:100,maxHp:100,inventory:[{id:'food',name:'Trail ration',qty:2}],equipment:{},hotItem:'food'}});
 const meter=page.getByRole('meter',{name:'Hunger fullness'}),read=async()=> (await readRunEndingSave(page)).state;
 await expect(meter).toHaveAttribute('aria-valuenow','40');
 expect(await page.locator('.stamina-stat').evaluate(el=>el.nextElementSibling.classList.contains('hunger-stat'))).toBe(true);
 await page.locator('[data-action="hot"]').tap();
 await expect(meter).toHaveAttribute('aria-valuenow','65');
 expect((await read()).hp).toBe(100);
 expect((await read()).inventory.find(i=>i.id==='food').qty).toBe(1);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(meter).toHaveAttribute('aria-valuenow','65');
 await page.locator('[data-action="hot"]').tap();
 await expect(meter).toHaveAttribute('aria-valuenow','90');
 expect((await read()).inventory.find(i=>i.id==='food').qty).toBe(0);
});
test('legacy hunger saves start full and active play drains slowly',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,hunger:null,inventory:[],equipment:{}}});
 const meter=page.getByRole('meter',{name:'Hunger fullness'});
 await expect(meter).toHaveAttribute('aria-valuenow','100');
 await expect(page.locator('.hunger-stat')).toBeVisible();
});

test('foundation rank upgrades remain distinct from character level and persist after reload',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,level:4,skillPoints:2,foundationRanks:null,foundationRanksLegacy:false,power:20,armor:8,hp:100,maxHp:140,inventory:[],equipment:{}}});
 const read=async()=> (await readRunEndingSave(page)).state;
 const open=async()=>{await page.locator('#packBtn').tap();await page.locator('[data-bag-section="skills"]').tap();const foundation=page.locator('[data-path="Foundations"]');if(!await foundation.evaluate(el=>el.open))await foundation.locator('summary').tap();return foundation};
 let foundation=await open();
 await expect(foundation).toContainText('Legacy training bonuses are preserved');
 await expect(foundation).toContainText('Weapon mastery · Tracked rank 0');
 await foundation.locator('[data-up="power"]').tap();
 await expect(foundation).toContainText('Weapon mastery · Tracked rank 1');
 await expect(page.locator('.skill-root')).toContainText('1 SP available');
 await foundation.locator('[data-up="armor"]').tap();
 await expect(foundation).toContainText('Iron constitution · Tracked rank 1');
 await expect(page.locator('.skill-root')).toContainText('0 SP available');
 await expect(foundation.locator('[data-up="power"]')).toBeDisabled();
 const check=async()=>{const p=await read();expect(p.level).toBe(4);expect(p.skillPoints).toBe(0);expect(p.foundationRanks).toEqual({power:1,armor:1});expect(p.power).toBe(22);expect(p.armor).toBe(9);expect(p.maxHp).toBe(155)};
 await check();await page.locator('#modalClose').tap();await page.reload({waitUntil:'domcontentloaded'});await check();
 foundation=await open();await expect(foundation).toContainText('Weapon mastery · Tracked rank 1');await expect(foundation).toContainText('Iron constitution · Tracked rank 1');
});

test('universal minor heal restores only minor injuries and retains cooldown on reload',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,hp:70,maxHp:100,mp:0,maxMp:0,wounds:{bleed:true,poison:true,sick:true,fracture:true},inventory:[],equipment:{}}});
 const heal=page.locator('#minorHealField'),read=async()=> (await readRunEndingSave(page)).state;
 await expect(heal).toBeEnabled();await heal.tap();
 await expect(heal).toBeDisabled();await expect(heal).toHaveText(/^Minor heal · [0-9]:[0-9]{2}$/);
 const after=await read();expect(after.hp).toBe(80);expect(after.mp).toBe(0);expect(after.wounds).toEqual({poison:true,sick:true,fracture:true});
 expect(after.minorHealUntil-Date.now()).toBeGreaterThan(170000);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(heal).toBeDisabled();
 expect((await read()).minorHealUntil).toBe(after.minorHealUntil);
 expect((await read()).hp).toBe(80);
});

test('minor heal spends one combat turn, reports healing, and stays unavailable after reload',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,hp:60,maxHp:100,mp:0,maxMp:0,wounds:{bleed:true,sick:true},inventory:[],equipment:{}},enemy:{name:'Drain rat',sprite:'sewer-rat',small:true,hp:30,max:30,atk:1}});
 await page.keyboard.press('j');
 const heal=page.locator('[data-boss="minorheal"]'),duel=page.locator('.duel');
 await expect(heal).toBeEnabled();
 await heal.evaluate(el=>{el.click();el.click()});
 await expect.poll(async()=> (await readRunEndingSave(page)).encounter?.turn).toBe(2);
 await expect(duel).toContainText('Minor heal · +10 HP · Bleeding cleared');
 await expect(heal).toBeDisabled();
 const after=await readRunEndingSave(page);
 expect(after.state.hp).toBeGreaterThan(60);
 expect(after.state.hp).toBeLessThan(70);
 expect(after.state.mp).toBe(0);
 expect(after.state.wounds).toEqual({sick:true});
 expect(after.entities[0].hp).toBe(30);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(heal).toBeDisabled();
 const reloaded=await readRunEndingSave(page);
 expect(reloaded.encounter.turn).toBe(2);
 expect(reloaded.state.minorHealUntil).toBe(after.state.minorHealUntil);
 expect(reloaded.state.hp).toBe(after.state.hp);
});

test('inventory assigns and swaps Hot List items without consuming stock and persists across reload',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,hp:40,maxHp:100,inventory:[{id:'torch',name:'Torch',qty:2},{id:'food',name:'Trail ration',qty:1},{id:'wallglass',name:'Cracked Wallglass Lens',qty:1},{id:'scrap',name:'Metal scrap',qty:2},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',qty:1,mods:{power:3}}],equipment:{},hotItem:'torch'}});
 const read=async()=> (await readRunEndingSave(page)).state;
 const pack=page.locator('#packBtn'),inspect=page.locator('#inspectScreen'),assign=inspect.getByRole('button',{name:'Assign to Hot List (X)',exact:true});
 const select=async name=>{
  await page.locator('[data-bag-section="general"]').tap();
  await page.locator('.bag-slot[data-slot]').filter({hasText:name}).tap();
 };
 await pack.tap();await page.locator('[data-bag-section="materials"]').tap();await page.locator('.bag-slot[data-slot]').filter({hasText:'Metal scrap'}).tap();await expect(assign).toHaveCount(0);await page.locator('#inspectBack').tap();
 await select('Dock knife');await expect(assign).toHaveCount(0);await page.locator('#inspectBack').tap();
 const before=(await read()).inventory;
 await select('Trail ration');await assign.tap();
 await expect(page.locator('#bagHot')).toHaveText('X · Food');
 expect((await read()).hotItem).toBe('food');expect((await read()).inventory).toEqual(before);
 await select('Trail ration');await expect(inspect).toContainText('Assigned to Hot List (X)');await page.locator('#inspectBack').tap();
 await select('Cracked Wallglass Lens');await assign.tap();
 await expect(page.locator('#bagHot')).toHaveText('X · Wallglass');
 expect((await read()).inventory).toEqual(before);
 await select('Trail ration');await assign.tap();
 await page.locator('#modalClose').tap();
 await page.reload({waitUntil:'domcontentloaded'});
 const hot=page.locator('[data-action="hot"]');
 await expect(hot).toHaveAccessibleName('Use Food');
 await hot.tap();await expect.poll(async()=> (await read()).inventory.find(i=>i.id==='food').qty).toBe(0);
 expect((await read()).hp).toBe(55);
 await hot.tap();await expect(page.getByRole('heading',{name:'X · Hot list'})).toBeVisible();
 await expect(page.locator('[data-hot]').filter({hasText:'Trail ration'})).toHaveCount(0);
 await expect(page.locator('[data-hot]').filter({hasText:'Metal scrap'})).toHaveCount(0);
 await page.locator('[data-hot]').filter({hasText:'Torch'}).tap();
 expect((await read()).hotItem).toBe('torch');
 expect((await read()).inventory.find(i=>i.id==='torch').qty).toBe(2);
});

test('crafting materials have a dedicated pocket without changing ownership',async({page})=>{
 const inventory=[{id:'wire',name:'Copper wire',qty:3},{id:'scrap',name:'Metal scrap',qty:7},{id:'silk-fiber',name:'Silk fiber',qty:2},{id:'gem-ruby',name:'Ruby',qty:1},{id:'tonic',name:'Health potion',qty:2},{id:'food',name:'Trail ration',qty:1},{id:'specimen-fang',name:'Creature fang',qty:1},{id:'box-Bronze',name:'Bronze loot box',qty:1},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',qty:1,mods:{power:3}}];
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,inventory,equipment:{}}});
 const saved=async()=> (await readRunEndingSave(page)).state.inventory;
 const before=await saved(),slots=page.locator('.bag-slot[data-slot]');
 await page.locator('#packBtn').tap();
 await page.locator('[data-bag-section="general"]').tap();
 for(const name of ['Copper wire','Metal scrap','Silk fiber','Ruby'])await expect(slots.filter({hasText:name})).toHaveCount(0);
 for(const name of ['Health potion','Trail ration','Creature fang','Dock knife'])await expect(slots.filter({hasText:name})).toBeVisible();
 await page.locator('[data-bag-section="materials"]').tap();
 await expect(slots).toHaveCount(4);
 for(const name of ['Copper wire','Metal scrap','Silk fiber','Ruby'])await expect(slots.filter({hasText:name})).toBeVisible();
 await expect(page.locator('#bagHot')).toHaveCount(0);
 if(await page.locator('#bagOrganize').getAttribute('aria-pressed')!=='true')await page.locator('#bagOrganize').tap();
 expect(await slots.evaluateAll(els=>els.map(el=>el.title))).toEqual(['Copper wire','Metal scrap','Ruby','Silk fiber']);
 await slots.filter({hasText:'Metal scrap'}).tap();
 await expect(page.locator('#inspectTitle')).toHaveText('Metal scrap');
 await page.locator('#inspectBack').tap();
 await expect(page.locator('.bag-layout')).toHaveAttribute('data-section','materials');
 await page.locator('[data-bag-section="boxes"]').tap();
 await expect(slots).toHaveCount(1);
 expect(await saved()).toEqual(before);
 await page.locator('#modalClose').tap();
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#packBtn').tap();
 await page.locator('[data-bag-section="materials"]').tap();
 await expect(slots).toHaveCount(4);
 expect(await saved()).toEqual(before);
});

test('one-tap backpack organization preserves inventory, equipment and separate pockets', async ({page}) => {
 const inventory=[
  {id:'torch',name:'Torch',qty:2},
  {id:'odd-button',name:'Unremarkable Button',icon:'◉',slot:'pin',mods:{},desc:'Pin it to your outfit. Its future purpose is unknown.',qty:1},
  {id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,qty:2,mods:{power:3}},
  {id:'dock-knife-2',name:'Dock knife',slot:'weapon',rank:2,qty:1,mods:{power:5}},
  {id:'tonic',name:'Health tonic',qty:3},
  {id:'box-Gold',name:'Gold loot box',qty:1},
  {id:'box-Bronze',name:'Bronze loot box',qty:1}
 ];
 const tradeInventory=[{id:'torch',name:'Torch',qty:1},{id:'tonic',name:'Health tonic',qty:1}];
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,inventory,tradeInventory,equipment:{weapon:'dock-knife-1'}}});
 const saved=async()=>{const {inventory,equipment,tradeInventory}= (await readRunEndingSave(page)).state;return {inventory,equipment,tradeInventory}};
 const before=await saved();
 const names=()=>page.locator('.bag-slot[data-slot] span');
 const organize=page.getByRole('button',{name:'Organize A–Z'});
 const general=page.locator('[data-bag-section="general"]');
 await page.locator('#packBtn').tap();
 await general.tap();
 await expect(organize).toHaveAttribute('aria-pressed','false');
 await expect(names()).toHaveText(['Torch','Unremarkable Button','Dock knife','Dock knife','Health tonic']);
 await organize.tap();
 await expect(organize).toHaveAttribute('aria-pressed','true');
 await expect(names()).toHaveText(['Dock knife','Dock knife','Health tonic','Torch','Unremarkable Button']);
 await expect(page.locator('.bag-slot[data-slot]').first()).toHaveClass(/rank-2/);
 await expect(page.locator('.bag-slot[data-slot]').nth(1).locator('small')).toHaveText('×1');
 await page.locator('[data-bag-section="boxes"]').tap();
 await expect(names()).toHaveText(['Bronze loot box','Gold loot box']);
 await page.locator('[data-bag-section="trade"]').tap();
 await expect(names()).toHaveText(['Health tonic','Torch']);
 expect(await saved()).toEqual(before);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#packBtn').tap();
 await general.tap();
 await expect(organize).toHaveAttribute('aria-pressed','true');
 await expect(names()).toHaveText(['Dock knife','Dock knife','Health tonic','Torch','Unremarkable Button']);
 await organize.tap();
 await expect(organize).toHaveAttribute('aria-pressed','false');
 await expect(names()).toHaveText(['Torch','Unremarkable Button','Dock knife','Dock knife','Health tonic']);
 expect(await saved()).toEqual(before);
});

test('organize sorts all backpack pockets before pagination and preserves item identity',async({page})=>{
 const names=Array.from({length:15},(_,i)=>'Supply '+String(i+1).padStart(2,'0'));
 const inventory=names.slice().reverse().map((name,i)=>({id:'test-supply-'+i,name,qty:i+1,desc:'Inventory fixture '+name}));
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,inventory,equipment:{},tradeInventory:[]}});
 const original=(await readRunEndingSave(page)).state.inventory;
 await page.locator('#packBtn').tap();await page.locator('[data-bag-section="general"]').tap();
 const visible=()=>page.locator('.bag-slot[data-slot] span'),next=page.getByRole('button',{name:'Next pocket'}),prev=page.getByRole('button',{name:'Previous pocket'}),organize=page.getByRole('button',{name:'Organize A–Z'});
 await expect(visible()).toHaveText(names.slice().reverse().slice(0,12));await next.tap();
 await expect(visible()).toHaveText(names.slice().reverse().slice(12));await expect(next).toBeDisabled();
 await organize.tap();await expect(visible()).toHaveText(names.slice(0,12));await expect(prev).toBeDisabled();
 await expect(page.locator('.bag-nav [role="status"]')).toHaveText('Pocket 1 / 2 · 15 stacks');
 await next.tap();await expect(visible()).toHaveText(names.slice(12));await expect(next).toBeDisabled();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Supply 15'}).tap();
 await expect(page.locator('#inspectScreen')).toBeVisible();
 await expect(page.locator('#inspectTitle')).toHaveText('Supply 15');
 await expect(page.locator('#inspectText')).toHaveText('Inventory fixture Supply 15');
 await page.locator('#inspectBack').tap();await expect(page.locator('#inspectScreen')).toBeHidden();await expect(visible()).toHaveText(names.slice(12));
 expect((await readRunEndingSave(page)).state.inventory).toEqual(original);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('#packBtn').tap();
 await expect(organize).toHaveAttribute('aria-pressed','true');await expect(visible()).toHaveText(names.slice(0,12));
 await next.tap();await organize.tap();await expect(visible()).toHaveText(names.slice().reverse().slice(0,12));
 expect((await readRunEndingSave(page)).state.inventory).toEqual(original);
});

for (const weapon of [
 {id: 'dock-knife-1', name: 'Dock knife', look: 'knife', moves: ['stab', 'cut'], otherMoves: ['quickshot', 'aimedshot']},
 {id: 'practice-bow-1', name: 'Practice bow', look: 'bow', moves: ['quickshot', 'aimedshot'], otherMoves: ['stab', 'cut']}
]) {
test(`equipping and removing ${weapon.name} updates combat moves and survives reload`, async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 2,
  player: {
   collapseLeft: 850, retreatGrace: 120, power: 10, equipment: {},
   inventory: [{id: weapon.id, name: weapon.name, slot: 'weapon', look: weapon.look, rank: 1, mods: {power: 3}, qty: 1}]
  },
  enemy: {name: 'Weapon practice sentry', x: 7, y: 5, hp: 150, max: 150, atk: 1, cool: 0}
 });
 const weaponSlot = page.locator('[data-gear="weapon"]');
 const action = page.locator('#inspectAction');
 const equippedWeapon = async () => (await readRunEndingSave(page)).state.equipment.weapon ?? null;
 const showEquipped = () => page.locator('[data-bag-section="equipped"]').click();
 const equipWeapon = async () => {
  await weaponSlot.click();
  await page.getByRole('button', {name: weapon.name, exact: true}).click();
  await expect(action).toHaveText('Equip');
  await action.click();
  await expect.poll(equippedWeapon).toBe(weapon.id);
 };

 await page.locator('#packBtn').click();
 await showEquipped();
 await expect(weaponSlot).toContainText('Unarmed');
 await equipWeapon();
 await showEquipped();
 await expect(weaponSlot).toContainText(weapon.name);
 await weaponSlot.click();
 await expect(action).toHaveText('Unequip');
 await action.click();
 await expect.poll(equippedWeapon).toBeNull();
 await showEquipped();
 await expect(weaponSlot).toContainText('Unarmed');
 await equipWeapon();

 await page.reload({waitUntil: 'domcontentloaded'});
 await expect.poll(equippedWeapon).toBe(weapon.id);
 await page.keyboard.press('Space');
 const turn = page.locator('.duel small').first();
 await expect(turn).toContainText('TURN 1');
 const moveButton = move => page.locator(`[data-boss="${move}"]`);
 for (const move of weapon.moves) await expect(moveButton(move)).toBeEnabled();
 for (const move of ['punch', 'kick', 'stomp', ...weapon.otherMoves]) await expect(moveButton(move)).toHaveCount(0);
 const enemyHp = async () => (await readRunEndingSave(page)).entities[0].hp;
 const before = await enemyHp();
 await moveButton(weapon.moves[0]).click();
 await expect(turn).toContainText('TURN 2');
 await expect.poll(enemyHp).toBeLessThan(before);
 const after = await enemyHp();
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(turn).toContainText('TURN 2');
 await expect(moveButton(weapon.moves[0])).toBeEnabled();
 await expect(moveButton('kick')).toHaveCount(0);
 expect(await enemyHp()).toBe(after);
});
}

for (const sprint of [false,true]) {
 test('jump starts without releasing '+(sprint?'sprint and joystick':'walking joystick')+' touches',async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,rowanIntroduced:true,achievements:['Suspiciously Competent Wandering']}});
  const coords=page.locator('#coords'),run=page.locator('#runButton');
  const x=async()=>Number((await coords.textContent()).match(/X:\s*(\d+)/)[1]);
  await page.evaluate(()=>{
   const isTuckedCrawlerDraw=(image,args)=>args.length===8&&image.width>0&&image.height>0&&
    args[0]===0&&args[1]===image.height*40/64&&args[2]===image.width&&args[3]===image.height*24/64&&
    args[4]===-12&&args[5]===-12&&args[6]===24&&args[7]===9;
   const ctx=document.querySelector('#game').getContext('2d'),draw=ctx.drawImage;
   ctx.drawImage=function(image,...args){
    if(isTuckedCrawlerDraw(image,args))window.dckMovingJump=true;
    return draw.call(this,image,...args);
   };
   const stick=document.querySelector('#joystick'),run=document.querySelector('#runButton'),jump=document.querySelector('[data-action="jump"]');
   const rect=stick.getBoundingClientRect();
   const points={stick:{identifier:17,target:stick,clientX:rect.right-3,clientY:rect.top+rect.height/2},run:{identifier:23,target:run},jump:{identifier:41,target:jump}};
   window.dckControlTouch=(name,type,active)=>{
    const event=new Event(type,{bubbles:true,cancelable:true});
    Object.defineProperties(event,{touches:{value:active.map(n=>points[n])},changedTouches:{value:[points[name]]}});
    points[name].target.dispatchEvent(event);
   };
  });
  const touch=(name,type,active)=>page.evaluate(({name,type,active})=>window.dckControlTouch(name,type,active),{name,type,active});
  const held=sprint?['run','stick']:['stick'];
  if(sprint)await touch('run','touchstart',['run']);
  await touch('stick','touchstart',held);
  try {
   await expect.poll(x).toBeGreaterThan(5);
   const before=await x();
   await touch('jump','touchstart',[...held,'jump']);
   await expect.poll(()=>page.evaluate(()=>window.dckMovingJump===true)).toBe(true);
   await touch('jump','touchend',held);
   await expect.poll(x).toBeGreaterThan(before);
   if(sprint)await expect(run).toHaveAttribute('aria-pressed','true');
  } finally {
   await touch('stick','touchend',sprint?['run']:[]);
   if(sprint)await touch('run','touchend',[]);
  }
  await expect(run).toHaveAttribute('aria-pressed','false');
 });
}

for (const landscape of [false,true]) {
 test('cancelled touch releases only its owner and fresh controls recover in '+(landscape?'landscape':'portrait'),async({page})=>{
  if(landscape)await page.setViewportSize({width:844,height:390});
  await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,rowanIntroduced:true,achievements:['Suspiciously Competent Wandering']}});
  const stick=page.locator('#joystick'),knob=page.locator('#joyKnob'),run=page.locator('#runButton'),coords=page.locator('#coords');
  await expect(stick).toBeVisible();
  await expect(run).toBeVisible();
  await expect(run).toHaveAttribute('aria-pressed','false');
  const x=async()=>Number((await coords.textContent()).match(/X:\s*(\d+)/)[1]);
  const touch=(name,type,active,sequence=0)=>page.evaluate(({name,type,active,sequence})=>{
   const stick=document.querySelector('#joystick'),run=document.querySelector('#runButton'),jump=document.querySelector('[data-action="jump"]');
   const box=stick.getBoundingClientRect();
   const points={stick:{identifier:17+sequence,target:stick,clientX:box.right-3,clientY:box.top+box.height/2},
    run:{identifier:23+sequence,target:run},jump:{identifier:41+sequence,target:jump}};
   const event=new Event(type,{bubbles:true,cancelable:true});
   Object.defineProperties(event,{touches:{value:active.map(n=>points[n])},changedTouches:{value:[points[name]]}});
   points[name].target.dispatchEvent(event);
  },{name,type,active,sequence});
  const knobTransform=()=>knob.evaluate(el=>el.style.transform);
  const before=await x();
  try {
   await touch('run','touchstart',['run']);
   await touch('stick','touchstart',['run','stick']);
   await expect(run).toHaveAttribute('aria-pressed','true');
   await expect.poll(knobTransform).not.toBe('');
   await touch('jump','touchstart',['run','stick','jump']);
   await touch('jump','touchcancel',['run','stick']);
   await expect(run).toHaveAttribute('aria-pressed','true');
   await expect.poll(knobTransform).not.toBe('');
   await touch('run','touchcancel',['stick']);
   await expect(run).toHaveAttribute('aria-pressed','false');
   await expect.poll(knobTransform).not.toBe('');
   await touch('stick','touchcancel',[]);
   await expect.poll(knobTransform).toBe('');
   // Fresh IDs after cancellation: cancel the joystick first this time.
   await touch('run','touchstart',['run'],100);
   await touch('stick','touchstart',['run','stick'],100);
   await expect(run).toHaveAttribute('aria-pressed','true');
   await expect.poll(knobTransform).not.toBe('');
   await expect.poll(x).toBeGreaterThan(before);
   await touch('stick','touchcancel',['run'],100);
   await expect.poll(knobTransform).toBe('');
   await expect(run).toHaveAttribute('aria-pressed','true');
   await touch('run','touchcancel',[],100);
   await expect(run).toHaveAttribute('aria-pressed','false');
   // Allow any already accepted step to finish before checking idle stability.
   await page.waitForTimeout(400);
   const stopped=await coords.textContent();
   await page.waitForTimeout(450);
   await expect(coords).toHaveText(stopped);
  }finally{
   await touch('stick','touchcancel',[],100);
   await touch('run','touchcancel',[],100);
  }
 });
}

test('touch sprint and jump respect masonry, stamina and sanctuary pursuit', async ({page}) => {
 await page.emulateMedia({reducedMotion: 'no-preference'});
 const rat = {sprite: 'sewer-rat', hp: 23, max: 23, atk: 8, small: true, cool: 0};
 await startRunEndingFixture(page, {
  floor: 1,
  player: {collapseLeft: 900, rowanIntroduced: true,
   sanctuaries: [{x: 8, y: 3, door: {x: 8, y: 4}, room: {x: 7, y: 1, w: 3, h: 3},
    residents: [], visitedGuild: true}]},
  walls: [[5, 4], [9, 5], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6],
   [10, 2], [12, 2], [11, 1], [11, 3]],
  enemy: {...rat, name: 'Open-path rat', x: 6, y: 8},
  extraEntities: [{...rat, type: 'enemy', name: 'Sealed rat', x: 11, y: 2, alive: true, rosterVersion: 2}]
 });
 const run = page.getByRole('button', {name: 'Hold to run'});
 const stamina = page.locator('.stamina-stat');
 const coords = page.locator('#coords');
 const setTouches = (control, type, active, direction = 'right') => page.evaluate(({control, type, active, direction}) => {
  const stick = document.querySelector('#joystick');
  const run = document.querySelector('#runButton');
  const box = stick.getBoundingClientRect();
  const touches = {
   stick: {identifier: 17, target: stick, clientX: box.left + box.width * (direction === 'right' ? .92 : .5),
    clientY: box.top + box.height * (direction === 'up' ? .08 : .5)},
   run: {identifier: 23, target: run}
  };
  const event = new Event(type, {bubbles: true, cancelable: true});
  Object.defineProperties(event, {
   touches: {value: active.map(name => touches[name])},
   changedTouches: {value: [touches[control]]}
  });
  touches[control].target.dispatchEvent(event);
 }, {control, type, active, direction});
 await expect(coords).toHaveText('X: 05 / Y: 05');
 await expect(stamina).toHaveText('STA 100/100');
 await expect(run).toBeVisible();
 await page.evaluate(() => {
  const isTuckedCrawlerDraw=(image,args)=>args.length===8&&image.width>0&&image.height>0&&
    args[0]===0&&args[1]===image.height*40/64&&args[2]===image.width&&args[3]===image.height*24/64&&
    args[4]===-12&&args[5]===-12&&args[6]===24&&args[7]===9;
   const canvas = document.querySelector('#game').getContext('2d');
  const drawImage = canvas.drawImage;
  canvas.drawImage = function (image, ...coordinates) {
   // The tucked jump pose uses a nine-pixel lower-body crop. Restore the renderer once seen.
   if (isTuckedCrawlerDraw(image,coordinates)) {
    window.dckJumpPoseDrawn = true;
    this.drawImage = drawImage;
   }
   return drawImage.call(this, image, ...coordinates);
  };
  const hud = document.querySelector('#fieldHud');
  const observer = new MutationObserver(() => {
   const stamina = hud.querySelector('.stamina-stat');
   if (!stamina || stamina.textContent === 'STA 100/100') return;
   window.dckStaminaDrained = true;
   observer.disconnect();
  });
  observer.observe(hud, {childList: true});
 });
 await page.getByRole('button', {name: 'Jump', exact: true}).tap();
 await setTouches('stick', 'touchstart', ['stick'], 'up');
 try {
  await expect.poll(() => page.evaluate(() => window.dckJumpPoseDrawn)).toBe(true);
  // Hold the stick through a normal walking interval while the crawler jumps against the wall.
  await page.waitForTimeout(320);
  expect(await coords.textContent()).toBe('X: 05 / Y: 05');
 } finally {
  await setTouches('stick', 'touchend', []);
 }

 await setTouches('run', 'touchstart', ['run']);
 await expect(run).toHaveAttribute('aria-pressed', 'true');
 await expect(stamina).toHaveText('STA 100/100');
 await setTouches('stick', 'touchstart', ['run', 'stick']);
 try {
  await expect(coords).toHaveText('X: 08 / Y: 05');
  expect(await page.evaluate(() => window.dckStaminaDrained)).toBe(true);
 } finally {
  await setTouches('stick', 'touchend', ['run']);
  await setTouches('run', 'touchend', []);
 }
 await expect(run).toHaveAttribute('aria-pressed', 'false');
 // The page's normal navigation save captures pursuit before crossing the sanctuary threshold.
 await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
 const pursuing = await readRunEndingSave(page);
 expect(pursuing.entities[0].pursuit).toBeGreaterThan(0);
 expect(pursuing.entities[0].lastSeen).toMatchObject({y: 5});
 expect(pursuing.entities[1]).toMatchObject({x: 11, y: 2});
 expect(pursuing.entities[1].lastSeen).toBeUndefined();
 await expect(stamina).toHaveText('STA 100/100');

 await setTouches('stick', 'touchstart', ['stick'], 'up');
 try {
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 } finally {
  await setTouches('stick', 'touchend', []);
 }
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 const sheltered = await readRunEndingSave(page);
 expect(sheltered.state.hp).toBe(100);
 expect(sheltered.entities[0].pursuit).toBe(0);
 expect(sheltered.entities[0].lastSeen).toBeUndefined();
});

test('an unequipped Floor 1 crawler earns recovery gear through combat and looting', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 1,
  player: {collapseLeft: 900, achievements: ['First blood', 'Local Pest Control', 'Scavenger']},
  enemy: {name: 'Drain rat', sprite: 'sewer-rat', small: true, hp: 23, max: 23, atk: 8},
  extraEntities: [{type: 'loot', name: 'Nearby tonic cache', x: 7, y: 5, alive: true,
   contents: [{id: 'tonic', qty: 1}]}]
 });
 const initial = await readRunEndingSave(page);
 expect(initial.state.inventory).toEqual([]);
 expect(Object.values(initial.state.equipment ?? {}).filter(Boolean)).toEqual([]);
 await page.keyboard.press('j');
 const kick = page.locator('[data-boss="kick"]:enabled');
 await kick.click();
 await expect.poll(async () => (await readRunEndingSave(page)).encounter?.turn).toBe(2);
 const afterFirstTurn = await readRunEndingSave(page);
 expect(afterFirstTurn.state.hp).toBeLessThan(initial.state.hp);
 expect(afterFirstTurn.entities[0].hp).toBeGreaterThan(0);

 const duel = page.locator('.duel');
 for (let i = 0; i < 3; i++) {
  const save = await readRunEndingSave(page);
  if (!save.encounter) break;
  await kick.click();
  await expect.poll(async () => (await readRunEndingSave(page)).encounter?.turn ?? 0).not.toBe(save.encounter.turn);
 }
 await expect(duel).toBeHidden();
 const corpse = await readRunEndingSave(page);
 expect(corpse.state.dead).toBeFalsy();
 expect(corpse.state.firstFloorRecoveryAwarded).toBe(true);
 expect(corpse.state.inventory.some(item => item.id === 'dock-knife-1')).toBe(false);
 expect(corpse.entities[0]).toMatchObject({alive: false, contents: expect.arrayContaining([
  {id: 'dock-knife-1', qty: 1}, {id: 'tonic', qty: 1}
 ])});
 await page.locator('[data-action="loot"]').click();
 // Take all gathers the corpse and the nearby cache, plus any cache spawned by victory.
 const opened = await readRunEndingSave(page);
 const count = (items, id) => items.filter(item => item.id === id).reduce((n, item) => n + item.qty, 0);
 const contents = opened.entities.flatMap(source => source.contents ?? []);
 const expected = Object.fromEntries(['dock-knife-1', 'tonic'].map(id => [
  id, count(opened.state.inventory, id) + count(contents, id)
 ]));
 expect(expected['dock-knife-1']).toBe(1);
 expect(expected.tonic).toBeGreaterThanOrEqual(2);
 await page.locator('#takeAll').click();
 const inventory = (await readRunEndingSave(page)).state.inventory;
 expect(inventory).toEqual(expect.arrayContaining([
  expect.objectContaining({id: 'dock-knife-1', qty: 1, slot: 'weapon'})
 ]));
 for (const [id, qty] of Object.entries(expected)) expect(count(inventory, id)).toBe(qty);
 await page.reload({waitUntil: 'domcontentloaded'});
 const restored = await readRunEndingSave(page);
 expect(restored.state.inventory).toEqual(inventory);
 expect(restored.entities[0].looted).toBe(true);
});

test('loot action sound schedules once, respects mute and is not replayed on reload',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('dck-music','off');});
 await startRunEndingFixture(page,{floor:1,player:{rowanIntroduced:true,collapseLeft:900,inventory:[{id:'box-Bronze',name:'Bronze loot box',qty:2}]}});
 const installObserver=()=>page.evaluate(()=>{
  window.dckActionCues=[];
  const effect=window.dungeonActionEffect;
  window.dungeonActionEffect=kind=>{const played=effect(kind);window.dckActionCues.push({kind,played});return played};
 });
 const events=()=>page.evaluate(()=>window.dckActionCues);
 await installObserver();
 await page.locator('#packBtn').tap();await page.locator('[data-bag-section="boxes"]').tap();
 const box=page.locator('.bag-slot[data-slot]').filter({hasText:'Bronze loot box'});
 await box.tap();await page.getByRole('button',{name:'Open',exact:true}).tap();
 await expect(page.locator('.box-reveal')).toBeVisible();
 expect(await events()).toEqual([{kind:'box-open',played:true}]);
 await page.getByRole('button',{name:'Add to bag',exact:true}).tap();
 await page.locator('#modalClose').tap();
 await page.locator('#soundBtn').tap();await page.locator('#effectsOn').uncheck();
 await page.locator('#audioPanel').getByRole('button',{name:'Done'}).tap();
 await page.locator('#packBtn').tap();await page.locator('[data-bag-section="boxes"]').tap();
 await box.tap();await page.getByRole('button',{name:'Open',exact:true}).tap();
 await expect(page.locator('.box-reveal')).toBeVisible();
 expect(await events()).toEqual([{kind:'box-open',played:true},{kind:'box-open',played:false}]);
 await page.reload({waitUntil:'domcontentloaded'});
 await installObserver();await page.locator('#packBtn').tap();
 expect(await events()).toEqual([]);
 await page.locator('#modalClose').tap();await page.locator('#soundBtn').tap();
 await expect(page.locator('#effectsOn')).not.toBeChecked();
 expect((await readRunEndingSave(page)).state.inventory.some(i=>i.id==='box-Bronze'&&i.qty>0)).toBe(false);
});

test('bronze loot box ordinary roll does not force an unowned odd accessory',async({page})=>{
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,inventory:[{id:'box-Bronze',name:'Bronze loot box',qty:1}],equipment:{}}});
 await page.locator('#packBtn').tap();
 await page.locator('[data-bag-section="boxes"]').tap();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Bronze loot box'}).tap();
 await page.getByRole('button',{name:'Open',exact:true}).evaluate(button=>{
  const original=Math.random;Math.random=()=>.99;
  try{button.click()}finally{Math.random=original}
 });
 await expect(page.locator('.box-reveal')).toBeVisible();
 await expect(page.locator('.box-reveal h3')).toHaveText('Health potion ×2');
 await page.getByRole('button',{name:'Add to bag'}).tap();
 const read=async()=> (await readRunEndingSave(page)).state;
 const check=async()=>{const p=await read();expect(p.inventory.find(i=>i.id==='tonic')?.qty).toBe(2);expect(p.inventory.some(i=>i.qty>0&&['odd-toe-ring','odd-button','box-Bronze'].includes(i.id))).toBe(false)};
 await check();await page.reload({waitUntil:'domcontentloaded'});await check();
});

test('bronze loot boxes reveal different odd rewards and preserve them after reload', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 1,
  player: {collapseLeft: 900, inventory: [{id: 'box-Bronze', name: 'Bronze loot box', qty: 3}]}
 });
 const pack = page.locator('#packBtn');
 await pack.click();
 await page.locator('[data-bag-section="boxes"]').click();
 const bronze = page.locator('.bag-slot[data-slot]').filter({hasText: 'Bronze loot box'});
 const open = page.getByRole('button', {name: 'Open', exact: true});
 const rewards = [
  ['Underwear of Questionable Protection', 'odd-underwear'],
  ['Toe Ring of Brutality', 'odd-toe-ring'],
  ['Unremarkable Button', 'odd-button']
 ];
 for (const [name, id] of rewards) {
  await bronze.click();
  await expect(open).toBeVisible();
  await open.evaluate(button => {
   // Limit the deterministic roll to this click handler.
   const random = Math.random;
   Math.random = () => 0.1;
   try {
    button.click();
   } finally {
    Math.random = random;
   }
  });
  const reveal = page.locator('.box-reveal');
  await expect(reveal.getByRole('heading', {name: name+' ×1', exact: true})).toBeVisible();
  await expect(reveal.locator('img')).toHaveAttribute('src', 'item-art.svg#'+id);
  await reveal.getByRole('button', {name: 'Add to bag'}).click();
  await page.locator('[data-bag-section="boxes"]').click();
 }
 await expect(bronze).toHaveCount(0);
 await page.reload({waitUntil: 'domcontentloaded'});
 const {state} = await readRunEndingSave(page);
 expect(state.inventory.filter(item => item.id.startsWith('odd-')).map(item => [item.id, item.qty]))
  .toEqual(rewards.map(([, id]) => [id, 1]));
 expect(state.inventory.some(item => item.id === 'box-Bronze' && item.qty > 0)).toBe(false);
});

test('legacy odd accessories require explicit equip and persist in independent slots',async ({page})=>{
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,character:{name:'Accessory Crawler',race:'Human',skin:2,gender:'Nonbinary',hair:'Crop',shirt:'T-shirt',pants:'Trousers',shoes:'Barefoot'},inventory:[{id:'odd-toe-ring',qty:2},{id:'odd-button',qty:1}],equipment:{}}});
 const pack=page.locator('#packBtn'),action=page.locator('#inspectAction');
 const state=async()=> (await readRunEndingSave(page)).state;
 await pack.tap();
 await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
 const equip=async name=>{
  await page.locator('[data-bag-section="general"]').tap();
  await page.locator('.bag-slot[data-slot]').filter({hasText:name}).tap();
  await expect(action).toHaveText('Equip');await action.tap();
 };
 await equip('Toe Ring of Brutality');
 await equip('Unremarkable Button');
 await expect.poll(async()=> (await state()).equipment).toMatchObject({toe:'odd-toe-ring',pin:'odd-button'});
 await expect(page.locator('.bag-layout')).toContainText('unarmed kicks +3 damage');
 await page.reload({waitUntil:'domcontentloaded'});
 await pack.tap();
 await page.locator('[data-bag-section="equipped"]').tap();
 await expect(page.locator('[data-gear="toe"]')).toContainText('Toe Ring of Brutality');
 await expect(page.locator('[data-gear="pin"]')).toContainText('Unremarkable Button');
 await page.locator('[data-gear="toe"]').tap();
 await expect(action).toHaveText('Unequip');await action.tap();
 await expect.poll(async()=> (await state()).equipment.toe??null).toBeNull();
 expect((await state()).equipment.pin).toBe('odd-button');
 expect((await state()).inventory.find(i=>i.id==='odd-toe-ring').qty).toBe(2);
 expect((await state()).inventory.find(i=>i.id==='odd-button')).toMatchObject({id:'odd-button',slot:'pin',qty:1,mods:{}});
 expect((await state()).inventory.find(i=>i.id==='odd-toe-ring')).toMatchObject({id:'odd-toe-ring',slot:'toe',qty:2,mods:{}});
 await expect(page.locator('.bag-layout')).toContainText('equip toe ring first');
});

for(const [kind,label,short,landscape] of [['basic','Enter basic refuge','Refuge',false],['guild','Enter guild sanctuary','Guild',true]]){
 test('Interact identifies and opens the '+kind+' door without acting through settings',async({page})=>{
  if(landscape)await page.setViewportSize({width:844,height:390});
  const room={x:8,y:5,door:{x:6,y:5},room:{x:7,y:4,w:4,h:4},residents:[],visitedGuild:true,
   ...(kind==='basic'?{refugeKind:'basic'}:{})};
  await startRunEndingFixture(page,{floor:2,player:{collapseLeft:850,rowanIntroduced:true,identityLocked:true,sanctuaries:[room]}});
  const read=async()=>(await readRunEndingSave(page)).state;
  const enter=page.getByRole('button',{name:'Interact: '+label,exact:true});
  await expect(enter).toBeVisible();
  await expect(enter).toHaveAttribute('title',label);
  await expect(enter.locator('small')).toHaveText(short);
  await page.locator('#soundBtn').tap();
  const settings=page.locator('#audioPanel');
  await expect(settings).toBeVisible();
  await page.evaluate(()=>{
   document.querySelector('.pad-interact').click();
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true}));
  });
  expect((await read()).hall).toBeNull();
  await settings.getByRole('button',{name:'Done'}).click();
  await enter.tap();
  await expect.poll(async()=>(await read()).hall?.index).toBe(0);
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  if(kind==='basic')await expect(page.locator('#roomName')).toHaveText('Basic refuge');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async()=>(await read()).hall).toBeNull();
  await expect(enter).toBeVisible();
 });
}

test('an added sanctuary door can be entered, reloaded and exited', async ({page}) => {
 const world=require('../test/engine')();
 world.setup(1);world.generate();
 const {state,tiles,seen}=world.snapshot(),index=12,shelter=state.sanctuaries[index];
 expect(state.layoutVersion).toBe(5);
 const {door,room}=shelter;
 const dx=door.x<room.x?-1:door.x>=room.x+room.w?1:0;
 const dy=door.y<room.y?-1:door.y>=room.y+room.h?1:0;
 const entrance={x:door.x+dx,y:door.y+dy};
 Object.assign(state,entrance,{guildTrained:true,rowanIntroduced:true,identityLocked:true,rivals:[],
  achievements:['Even Cowards Need a Break','Suspiciously Competent Wandering']});
 const fixture=JSON.stringify({state,tiles,seen,entities:[],encounter:null});
 await page.addInitScript(({key,fixture})=>{
  if(sessionStorage.getItem('dck-extra-refuge'))return;
  localStorage.setItem(key,fixture);sessionStorage.setItem('dck-extra-refuge','1');
 },{key:runEndingSaveKey,fixture});
 await page.goto('http://127.0.0.1:8000/');
 const read=async()=> (await readRunEndingSave(page)).state;
 await page.keyboard.press(dx<0?'ArrowRight':dx>0?'ArrowLeft':dy<0?'ArrowDown':'ArrowUp');
 await expect.poll(async()=>(await read()).hall?.index).toBe(index);
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await page.reload();
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await page.keyboard.press('ArrowDown');
 await expect.poll(async()=>(await read()).hall).toBe(null);
 expect(await read()).toMatchObject(entrance);
 expect((await read()).sanctuaries[index].visitedGuild).toBe(true);
});

test('safe-room clothing requires entering a sanctuary and persists after leaving', async ({page}) => {
 const character = {name: 'Wardrobe Crawler', race: 'Human', skin: 2,
  gender: 'Nonbinary', hair: 'Crop', shirt: 'T-shirt', pants: 'Trousers', shoes: 'Boots'};
 await startRunEndingFixture(page, {
  floor: 1,
  player: {
   character, collapseLeft: 900, rowanIntroduced: true, steps: 0,
   sanctuaries: [{x: 8, y: 5, door: {x: 6, y: 5}, room: {x: 7, y: 4, w: 4, h: 4}, residents: [], visitedGuild: true}],
   inventory: [{id: 'odd-underwear', qty: 1}, {id: 'odd-toe-ring', qty: 1}], equipment: {toe:'odd-toe-ring'},
   achievements: ['Underwear Is Not Armor', 'No Shoes, No Service, No Survival Instinct', 'Suspiciously Competent Wandering']
  }
 });
 const pack = page.locator('#packBtn');
 const wardrobe = page.locator('#bagWardrobe');
 const closePack = page.locator('#modalClose');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
 await pack.click();
 await expect(page.locator('.bag-layout')).toBeVisible();
 await expect(wardrobe).toHaveCount(0);
 await closePack.click();

 await page.keyboard.press('ArrowRight');
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(async () => (await readRunEndingSave(page)).state.hall?.index).toBe(0);
 await pack.click();
 await wardrobe.click();
 await expect(page.getByRole('heading', {name: 'Safe-room wardrobe'})).toBeVisible();
 await expect(page.locator('[name="crawlerName"]')).toBeDisabled();
 await expect(page.locator('#wardrobeEffects')).toContainText('Inactive');
 await page.locator('[name="shirt"]').selectOption({label: 'None'});
 await page.locator('[name="pants"]').selectOption({label: 'Underwear'});
 await page.locator('[name="shoes"]').selectOption({label: 'Barefoot'});
 await expect(page.locator('#wardrobeEffects')).toContainText('unarmed kicks +3 damage');
 await expect(page.locator('#wardrobeEffects')).toContainText('Underwear shield: ACTIVE');
 await page.getByRole('button', {name: 'Save clothing'}).click();
 const expected = {...character, shirt: 'None', pants: 'Underwear', shoes: 'Barefoot'};
 expect((await readRunEndingSave(page)).state.character).toMatchObject(expected);
 await page.reload({waitUntil: 'domcontentloaded'});
 await pack.click();
 await expect(wardrobe).toBeVisible();
 await expect(page.locator('.bag-layout')).toContainText('unarmed kicks +3 damage');
 expect((await readRunEndingSave(page)).state.character).toMatchObject(expected);
 await closePack.click();
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
 await expect.poll(async () => (await readRunEndingSave(page)).state.hall).toBeNull();
 await page.reload({waitUntil: 'domcontentloaded'});
 await pack.click();
 await expect(page.locator('.bag-layout')).toContainText('unarmed kicks +3 damage');
 await expect(page.locator('.bag-layout')).toContainText('Underwear shield: ACTIVE');
 await expect(wardrobe).toHaveCount(0);
 expect((await readRunEndingSave(page)).state.character).toMatchObject(expected);

 await closePack.click();
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await pack.click();
 await wardrobe.click();
 await page.locator('[name="shirt"]').selectOption({label: character.shirt});
 await page.locator('[name="pants"]').selectOption({label: character.pants});
 await page.locator('[name="shoes"]').selectOption({label: character.shoes});
 await page.getByRole('button', {name: 'Save clothing'}).click();
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
 await expect.poll(async () => (await readRunEndingSave(page)).state.hall).toBeNull();
 await page.reload({waitUntil: 'domcontentloaded'});
 await pack.click();
 await expect(page.locator('.bag-layout')).toContainText('Toe ring: Inactive');
 await expect(page.locator('.bag-layout')).toContainText('Underwear shield: Inactive');
 const restored = (await readRunEndingSave(page)).state;
 expect(restored.character).toMatchObject(character);
 expect(restored.inventory).toEqual(expect.arrayContaining([
  expect.objectContaining({id: 'odd-underwear', qty: 1}),
  expect.objectContaining({id: 'odd-toe-ring', qty: 1})
 ]));
});


test('sanctuary locker quantity picker preserves stacks and equipped copy across reload', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 1,
  player: {identityLocked: true, rowanIntroduced: true, collapseLeft: 900,
   hall: {index: 0, x: 4, y: 3, returnX: 5, returnY: 5, wing: 'storage'},
   sanctuaries: [{x: 8, y: 5, door: {x: 6, y: 5}, room: {x: 7, y: 4, w: 4, h: 4},
    residents: [], visitedGuild: true, interiorLayout: 0}],
   inventory: [{id:'torch',name:'Torch',qty:5},{id:'dock-knife-1',name:'Dock knife',slot:'weapon',rank:1,mods:{power:3},qty:3}],
   equipment: {weapon:'dock-knife-1'}, storage: []
  }
 });
 const inspect=page.locator('#inspectScreen');
 const qty=inspect.getByRole('spinbutton',{name:'Transfer quantity'});
 const read=async()=> (await readRunEndingSave(page)).state;
 const count=(items,id)=>items.find(i=>i.id===id)?.qty||0;
 const assertStock=async(packTorch,storedTorch,packKnife,storedKnife)=>{
  const s=await read();
  expect(count(s.inventory,'torch')).toBe(packTorch);
  expect(count(s.storage,'torch')).toBe(storedTorch);
  expect(count(s.inventory,'dock-knife-1')).toBe(packKnife);
  expect(count(s.storage,'dock-knife-1')).toBe(storedKnife);
  expect(s.equipment.weapon).toBe('dock-knife-1');
 };
 const openLocker=async()=>{
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  await page.getByRole('button',{name:'Interact: Locker',exact:true}).tap();
  await page.getByRole('button',{name:'Store or retrieve items',exact:true}).tap();
  await expect(page.getByRole('heading',{name:'CRAWLER LOCKER'})).toBeVisible();
 };
 const deposit=name=>page.locator('[data-deposit]').filter({hasText:name}).tap();
 const withdraw=name=>page.locator('[data-withdraw]').filter({hasText:name}).tap();
 await openLocker();
 await deposit('Torch');
 await expect(qty).toHaveValue('1');
 await qty.fill('6');
 await expect(inspect.getByRole('button',{name:'Deposit',exact:true})).toBeDisabled();
 await qty.fill('2');
 await inspect.getByRole('button',{name:'Cancel',exact:true}).tap();
 await assertStock(5,0,3,0);
 await deposit('Torch');
 await qty.fill('3');
 await inspect.getByRole('button',{name:'Deposit',exact:true}).tap();
 await assertStock(2,3,3,0);
 await deposit('Dock knife');
 await expect(qty).toHaveAttribute('max','2');
 await inspect.getByRole('button',{name:'All',exact:true}).tap();
 await inspect.getByRole('button',{name:'Deposit',exact:true}).tap();
 await assertStock(2,3,1,2);
 await expect(page.locator('[data-deposit]').filter({hasText:'Dock knife'})).toHaveCount(0);
 await withdraw('Torch');
 await qty.fill('1');
 await inspect.getByRole('button',{name:'Withdraw',exact:true}).tap();
 await assertStock(3,2,1,2);
 await page.reload({waitUntil:'domcontentloaded'});
 await openLocker();
 await assertStock(3,2,1,2);
 await withdraw('Dock knife');
 await inspect.getByRole('button',{name:'All',exact:true}).tap();
 await inspect.getByRole('button',{name:'Withdraw',exact:true}).tap();
 await assertStock(3,2,3,0);
 await expect(page.locator('[data-withdraw]').filter({hasText:'Dock knife'})).toHaveCount(0);
});

test('sanctuary locker clothing changes redraw the portrait and survive reload', async ({page}) => {
 const character = {name: 'Locker Crawler', race: 'Human', skin: 2,
  gender: 'Nonbinary', hair: 'Crop', shirt: 'T-shirt', shirtColor: '#667565',
  pants: 'Trousers', shoes: 'Boots'};
 await startRunEndingFixture(page, {
  floor: 1,
  player: {character, identityLocked: true, rowanIntroduced: true, collapseLeft: 900,
   hall: {index: 0, x: 4, y: 3, returnX: 5, returnY: 5, wing: 'storage'},
   sanctuaries: [{x: 8, y: 5, door: {x: 6, y: 5}, room: {x: 7, y: 4, w: 4, h: 4},
    residents: [], visitedGuild: true, interiorLayout: 0}]
  }
 });
 const portrait = () => page.locator('#portrait').evaluate(canvas => canvas.toDataURL());
 const openLockerWardrobe = async () => {
  await expect(page.locator('.pad-interact small')).toHaveText('Interact');
  await page.getByRole('button', {name: 'Interact: Locker', exact: true}).tap();
  await expect(page.getByRole('heading', {name: 'Safe-room locker'})).toBeVisible();
  await page.getByRole('button', {name: 'Change clothing', exact: true}).tap();
  await expect(page.getByRole('heading', {name: 'Safe-room wardrobe'})).toBeVisible();
 };
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 const before = await portrait();
 await openLockerWardrobe();
 await page.locator('[name="shirtcolor"]').selectOption({label: 'Red'});
 await page.getByRole('button', {name: 'Save clothing'}).tap();
 await expect(page.locator('#modal')).toBeHidden();
 await expect.poll(portrait).not.toEqual(before);
 const changed = await portrait();
 const expected = {...character, shirtColor: '#a64b49'};
 expect((await readRunEndingSave(page)).state.character).toMatchObject(expected);

 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(portrait).toEqual(changed);
 await openLockerWardrobe();
 await expect(page.locator('[name="shirtcolor"] option:checked')).toHaveText('Red');
 await expect(page.locator('[name="crawlerName"]')).toBeDisabled();
 expect((await readRunEndingSave(page)).state.character).toMatchObject(expected);
});

for (const variant of [0, 1]) {
 test(`sanctuary partition geometry survives reload (layout ${variant})`, async ({page}) => {
  const room = {x: 9, y: 9, door: {x: 8, y: 9}, room: {x: 9, y: 8, w: 4, h: 4},
   residents: [], visitedGuild: true, ...(variant ? {interiorLayout: variant} : {})};
  await startRunEndingFixture(page, {
   floor: 1,
   player: {collapseLeft: 900, rowanIntroduced: true, identityLocked: true,
    hall: {index: 0, x: 6, y: 4, returnX: 7, returnY: 9, wing: 'lounge'}, sanctuaries: [room]}
  });
  const hall = async () => (await readRunEndingSave(page)).state.hall;
  const pixel = () => page.locator('#minimap').evaluate(canvas => {
   const w = canvas.width, h = canvas.height;
   const s = Math.min((w - 12) / 13, (h - 22) / 9);
   const ox = (w - 13 * s) / 2, oy = 17 + (h - 22 - 9 * s) / 2;
   return Array.from(canvas.getContext('2d').getImageData(Math.floor(ox + 5.25 * s), Math.floor(oy + 4.25 * s), 1, 1).data);
  });
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  await expect(page.locator('#roomName')).toHaveText('Broadcast lounge');
  const color = variant ? [48, 52, 58, 255] : [98, 89, 78, 255];
  await expect.poll(pixel).toEqual(color);
  await page.keyboard.press('ArrowLeft');
  if (variant) {
   // Allow an ordinary walking step to finish if a regression lets it begin.
   await page.waitForTimeout(450);
   expect(await hall()).toMatchObject({x: 6, y: 4});
   await page.keyboard.press('ArrowDown');
   await expect.poll(hall).toMatchObject({x: 6, y: 5});
   await page.keyboard.press('ArrowLeft');
   await expect.poll(hall).toMatchObject({x: 5, y: 5});
  } else {
   await expect.poll(hall).toMatchObject({x: 5, y: 4});
   // Return to the unblocked central aisle before sampling the map again.
   await page.keyboard.press('ArrowRight');
   await expect.poll(hall).toMatchObject({x: 6, y: 4});
  }
  const before = await hall();
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('#roomName')).toHaveText('Broadcast lounge');
  await expect.poll(hall).toEqual(before);
  expect((await readRunEndingSave(page)).state.sanctuaries[0].interiorLayout || 0).toBe(variant);
  await expect.poll(pixel).toEqual(color);
  // Reach the exit through the central aisle in either layout.
  if (variant) {
   await page.keyboard.press('ArrowRight');
   await expect.poll(hall).toMatchObject({x: 6, y: 5});
  }
  for (let y = variant ? 6 : 5; y <= 7; y++) {
   await page.keyboard.press('ArrowDown');
   await expect.poll(hall).toMatchObject({x: 6, y});
  }
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await hall()).wing).toBeNull();
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 });
}

test('central sanctuary television is usable without entering a separate lounge',async({page})=>{
 const room={x:9,y:9,door:{x:8,y:9},room:{x:9,y:8,w:4,h:4},residents:[],visitedGuild:true,interiorLayout:6};
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:250,rowanIntroduced:true,identityLocked:true,recapAlertFloor:1,hall:{index:0,x:8,y:3,returnX:7,returnY:9},sanctuaries:[room]}});
 const tv=page.getByRole('button',{name:'Interact: Watch TV'});
 await expect(tv).toBeVisible();await expect(page.locator('#goals')).toContainText('central broadcast TV');
 await captureVisualEvidence(page,'06-central-broadcast-tv');
 await tv.tap();await expect(page.locator('#rivalScene')).toBeVisible();
 if(process.env.DCK_VISUAL_DIR){for(const [title,name] of [['BOSS ENCOUNTER','07-recap-boss'],['SIGNAL LOST','08-recap-lost-signal'],['LAST SECOND ESCAPE','09-recap-escape'],['HIDDEN CHAMBER','10-recap-discovery'],['AUDIENCE FAVORITE','11-recap-achievement']]){await expect(page.locator('#recapMontageCaption')).toContainText(title,{timeout:10000});await page.waitForTimeout(1000);await captureVisualEvidence(page,name)}}
 await page.getByRole('button',{name:'Return to your crawl'}).click();
 await page.reload({waitUntil:'domcontentloaded'});await expect(tv).toBeVisible();
 const h=(await readRunEndingSave(page)).state.hall;expect(h.x).toBe(8);expect(h.y).toBe(3);expect(h.wing??null).toBeNull();
 await tv.tap();await expect(page.locator('#rivalScene')).toBeVisible();
});

test('sanctuary supplies cannot be looted from the corridor; the storage chest still works',async({page})=>{
 const q={x:9,y:6,door:{x:6,y:5},room:{x:7,y:4,w:5,h:4},residents:[],visitedGuild:true,contents:[{id:'tonic',qty:1}]};
 const player={x:10,y:3,collapseLeft:850,rowanIntroduced:true,guildTrained:true,identityLocked:true,sanctuaries:[q],inventory:[]};
 await startRunEndingFixture(page,{floor:2,player,walls:[[10,4]]});
 await page.locator('[data-action="loot"]').tap();
 await expect(page.locator('#toast')).toContainText('No remains or cache nearby.');
 await expect(page.getByRole('heading',{name:'Nearby loot'})).toHaveCount(0);
 expect((await readRunEndingSave(page)).state.sanctuaries[0].cache).toBeFalsy();
 await page.evaluate(key=>{
  const save=JSON.parse(localStorage.getItem(key));
  Object.assign(save.state,{x:9,y:6,hall:{index:0,wing:'storage',x:8,y:3,returnX:5,returnY:5}});
  sessionStorage.setItem('dck-run-ending-fixture',JSON.stringify(save));
 },runEndingSaveKey);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Interact: Supplies',exact:true}).tap();
 await page.getByRole('button',{name:'OPEN SUPPLY CHEST',exact:true}).tap();
 await expect(page.getByRole('heading',{name:'Nearby loot'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Sanctuary supply chest'})).toBeVisible();
 await page.getByRole('button',{name:'Take all',exact:true}).tap();
 await page.reload({waitUntil:'domcontentloaded'});
 const after=(await readRunEndingSave(page)).state;
 expect(after.inventory.find(i=>i.id==='tonic')?.qty).toBe(1);
 expect(after.sanctuaries[0].cache).toBe(true);
 await page.getByRole('button',{name:'Interact: Supplies',exact:true}).tap();
 await expect(page.getByRole('button',{name:'STORAGE — EMPTY',exact:true})).toBeVisible();
});

test('basic refuge provides only food and washing and keeps services used after reload',async({page})=>{
 const room={x:9,y:9,door:{x:8,y:9},room:{x:9,y:8,w:4,h:4},visitedGuild:true,refugeKind:'basic'};
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:850,rowanIntroduced:true,guildTrained:true,identityLocked:true,hunger:40,hp:50,maxHp:100,inventory:[],equipment:{},hall:{index:0,x:3,y:3,returnX:7,returnY:9},sanctuaries:[room]}});
 const read=async()=> (await readRunEndingSave(page)).state;
 await expect(page.locator('#roomName')).toHaveText('Basic refuge');
 await captureVisualEvidence(page,'12-basic-refuge');
 await page.getByRole('button',{name:'Interact: Hot meal'}).tap();
 await expect(page.getByRole('heading',{name:'Kitchen service'})).toBeVisible();
 await expect(page.locator('#kitchenFree')).toHaveCount(0);
 await expect(page.locator('#modal')).toContainText('up to 50 fullness, even at full health');
 await page.locator('#wingService').tap();
 expect((await read()).hp).toBe(70);
 expect(Math.ceil((await read()).hunger)).toBe(90);
 expect((await read()).sanctuaries[0].mealUsed).toBe(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#roomName')).toHaveText('Basic refuge');
 await page.getByRole('button',{name:'Interact: Hot meal'}).tap();
 await expect(page.locator('#wingService')).toBeDisabled();
 await page.locator('#wingBack').tap();
 for(let x=4;x<=9;x++){await page.keyboard.press('ArrowRight');await expect.poll(async()=> (await read()).hall.x).toBe(x)}
 await page.getByRole('button',{name:'Interact: Wash up'}).tap();
 await expect(page.getByRole('heading',{name:'Washroom'})).toBeVisible();
 await page.locator('#wingBack').tap();
});

test('sanctuary kitchen feeds a full-health crawler and saves the one-serving limit',async({page})=>{
 const room={x:9,y:9,door:{x:8,y:9},room:{x:9,y:8,w:4,h:4},residents:[],visitedGuild:true};
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:850,rowanIntroduced:true,guildTrained:true,identityLocked:true,hunger:19,hp:100,maxHp:100,inventory:[{id:'food',name:'Trail ration',qty:2}],equipment:{},hall:{index:0,wing:'kitchen',x:3,y:3,returnX:7,returnY:9},sanctuaries:[room]}});
 const read=async()=> (await readRunEndingSave(page)).state;
 const station=page.getByRole('button',{name:'Interact: Hot meal'});
 const meal=page.locator('#kitchenFree');
 await station.tap();
 await expect(meal).toBeEnabled();
 await expect(meal).toContainText('50 fullness');
 // Simulate a double tap delivered to the same button as the panel repaints.
 await meal.evaluate(el=>{el.click();el.click()});
 await expect(meal).toBeDisabled();
 const served=await read();
 expect(served.hp).toBe(100);
 expect(Math.ceil(served.hunger)).toBe(69);
 expect(served.inventory.find(it=>it.id==='food').qty).toBe(2);
 expect(served.sanctuaries[0].mealUsed).toBe(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await station.tap();
 await expect(meal).toBeDisabled();
 await expect(meal).toHaveText('Hot meal already served');
 const cook=page.locator('#cook-stew');
 await expect(cook).toBeEnabled();
 await cook.tap();
 await expect(cook).toBeDisabled();
 const cooked=await read();
 expect(cooked.hunger).toBe(100);
 expect(cooked.inventory.find(it=>it.id==='food')?.qty??0).toBe(0);
 expect(cooked.mealBuff).toMatchObject({name:'Hearty stew',stat:'armor',bonus:2});
 await page.reload({waitUntil:'domcontentloaded'});
 await station.tap();
 await expect(meal).toBeDisabled();
 await expect(cook).toBeDisabled();
 await expect(page.locator('#modal')).toContainText('Active meal: Hearty stew');
});

test('secondary sanctuary wing arrangement is physical and persists on reload',async({page})=>{
 const room={x:9,y:9,door:{x:8,y:9},room:{x:9,y:8,w:4,h:4},residents:[],visitedGuild:true,interiorLayout:1,hallLayout:1};
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,rowanIntroduced:true,identityLocked:true,hall:{index:0,x:1,y:6,returnX:7,returnY:9},sanctuaries:[room]}});
 const read=async()=> (await readRunEndingSave(page)).state;
 await page.keyboard.press('ArrowLeft');
 await expect.poll(async()=> (await read()).hall.wing).toBe('kitchen');
 await expect(page.locator('#roomName')).toHaveText('Kitchen and dining hall');
 await page.reload({waitUntil:'domcontentloaded'});
 expect((await read()).sanctuaries[0].hallLayout).toBe(1);
 await page.keyboard.press('ArrowDown');
 await expect.poll(async()=> (await read()).hall).toMatchObject({x:1,y:6,wing:null});
 await page.keyboard.press('ArrowLeft');
 await expect.poll(async()=> (await read()).hall.wing).toBe('kitchen');
});

test('new sanctuary twin-aisle layout survives reload and retains exit access',async({page})=>{
 const room={x:9,y:9,door:{x:8,y:9},room:{x:9,y:8,w:4,h:4},residents:[],visitedGuild:true,interiorLayout:6};
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,rowanIntroduced:true,identityLocked:true,hall:{index:0,x:6,y:5,returnX:7,returnY:9,wing:'lounge'},sanctuaries:[room]}});
 const hall=async()=> (await readRunEndingSave(page)).state.hall;
 await expect(page.locator('#roomName')).toHaveText('Broadcast lounge');
 await page.keyboard.press('ArrowLeft');await page.waitForTimeout(450);expect(await hall()).toMatchObject({x:6,y:5});
 await page.keyboard.press('ArrowRight');await page.waitForTimeout(450);expect(await hall()).toMatchObject({x:6,y:5});
 await page.reload({waitUntil:'domcontentloaded'});await expect.poll(hall).toMatchObject({x:6,y:5});
 expect((await readRunEndingSave(page)).state.sanctuaries[0].interiorLayout).toBe(6);
 for(const y of [6,7]){await page.keyboard.press('ArrowDown');await expect.poll(hall).toMatchObject({x:6,y})}
 await page.keyboard.press('ArrowDown');await expect.poll(async()=> (await hall()).wing).toBeNull();
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
});

test('a physical safe room keeps a pursuit outside and survives reload', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 1,
  player: {
   collapseLeft: 900, rowanIntroduced: true,
   sanctuaries: [{x: 8, y: 5, door: {x: 6, y: 5}, room: {x: 7, y: 4, w: 4, h: 4},
    residents: [], visitedGuild: true}]
  },
  enemy: {name: 'Pursuing rat', sprite: 'sewer-rat', x: 3, y: 5, hp: 23, max: 23,
   atk: 8, small: true, pursuit: 8, pursuitDelay: 2}
 });
 await page.keyboard.press('ArrowRight');
 await expect.poll(async () => (await readRunEndingSave(page)).state.hall?.index).toBe(0);
 const sheltered = await readRunEndingSave(page);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await page.locator('#packBtn').click();
 await expect(page.locator('.bag-layout')).toBeVisible();
 await expect(page.locator('.bag-layout')).not.toContainText('Enemies can attack');
 await page.locator('#modalClose').click();
 const restored = await readRunEndingSave(page);
 expect(restored.state.hall).toEqual(sheltered.state.hall);
 expect(restored.state.hp).toBe(sheltered.state.hp);
 expect(restored.entities[0]).toMatchObject({x: 3, y: 5, pursuit: 0});
 await page.keyboard.press('ArrowDown');
 await expect.poll(async () => (await readRunEndingSave(page)).state.hall).toBeNull();
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
 await page.keyboard.press('j');
 await expect(page.locator('.duel')).toBeVisible();
});


test('wallglass reveals live markers without bypassing masonry and expires after 24 steps', async ({page}) => {
 test.setTimeout(90000);
 const walls = Array.from({length: 14}, (_, i) => [6, i + 1]);
 // Enclose the test enemy so its minimap coordinate cannot change during the probe.
 walls.push([7, 4], [8, 5], [7, 6]);
 await startRunEndingFixture(page, {
  floor: 1, walls,
  player: {collapseLeft: 900, layoutVersion: 4, wallglassSteps: 0, steps: 0,
   // Isolate charge accounting from random achievement overlays. The ordinary
   // walking milestone cannot be reached in this 24-step scenario.
   achievements: ['Suspiciously Competent Wandering'],
   torchTurns: 40, inventory: [{id: 'wallglass', name: 'Cracked Wallglass Lens', qty: 2}]},
  enemy: {name: 'Walled rat', sprite: 'sewer-rat', x: 7, y: 5, hp: 20, max: 20, atk: 1, small: true},
  extraEntities: [{type: 'loot', name: 'Walled cache', x: 7, y: 7, alive: true,
   contents: [{id: 'gold', qty: 17}]}]
 });
 await expect(page.locator('#game')).toBeVisible();
 const marker = () => page.locator('#minimap').evaluate(canvas => {
  const scale = Math.min(canvas.width / 16, canvas.height / 16);
  const x = Math.floor((canvas.width - 16 * scale) / 2 + 7.5 * scale);
  const y = Math.floor((canvas.height - 16 * scale) / 2 + 5.5 * scale);
  return Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data);
 });
 const red = [227, 78, 75, 255];
 const hud = page.locator('#fieldHud');
 const saved = () => readRunEndingSave(page);
 const useLens = async () => {
  await page.locator('#packBtn').click();
  await page.locator('[data-bag-section="general"]').click();
  await page.locator('.bag-slot[data-slot]').filter({hasText: 'Cracked Wallglass Lens'}).click();
  await page.getByRole('button', {name: 'Use', exact: true}).click();
 };
 // The terrain is already discovered: a live enemy marker must still respect sight,
 // even with a torch lit.
 await expect.poll(marker).not.toEqual(red);
 await page.locator('#fieldMini').click();
 await expect(page.locator('#expandedMapDialog')).toBeVisible();
 await expect(page.locator('#expandedMapTitle')).toHaveText('FLOOR 1 MAP');
 const expandedMarker=()=>page.locator('#expandedMap').evaluate(canvas=>{
  const x=Math.floor(((240-16*11.25)/2+7.5*11.25)*3);
  const y=Math.floor(5.5*11.25*3);
  return Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data);
 });
 await expect.poll(expandedMarker).not.toEqual(red);
 await page.locator('#expandedMapClose').click();
 await expect(page.locator('#expandedMapDialog')).toBeHidden();
 await useLens();
 await expect(hud).toContainText('WALLGLASS · 24 steps remaining');
 await expect.poll(marker).toEqual(red);
 expect((await saved()).state.inventory.find(item => item.id === 'wallglass').qty).toBe(1);

 // A blocked move must neither cross masonry nor spend a charge.
 await page.keyboard.press('ArrowRight');
 await expect(hud).toContainText('WALLGLASS · 24 steps remaining');
 await page.keyboard.press('j');
 await expect(page.locator('.duel')).toHaveCount(0);
 await page.keyboard.press('f');
 await expect(page.locator('#toast')).toContainText('No remains or cache nearby.');
 expect((await saved()).entities[0]).toMatchObject({alive: true, hp: 20});
 expect((await saved()).entities[1]).toMatchObject({alive: true, contents: [{id: 'gold', qty: 17}]});

 // Spend one walking step, reload, and verify the remaining duration and marker.
 await page.keyboard.press('ArrowLeft');
 await expect(hud).toContainText('WALLGLASS · 23 steps remaining');
 // Field movement saves periodically; actual reload checkpoints via pagehide.
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(hud).toContainText('WALLGLASS · 23 steps remaining');
 await expect.poll(async () => (await saved()).state).toMatchObject({x: 4, y: 5, wallglassSteps: 23});
 await expect.poll(marker).toEqual(red);
 expect((await saved()).state.inventory.find(item => item.id === 'wallglass').qty).toBe(1);

 // Walk back and forth in the same corridor until the effect expires.
 for (let remaining = 22; remaining >= 0; remaining--) {
  // A blocked input must be diagnosed, not silently retried or skipped.
  await expect(page.locator('#awardScreen')).not.toBeVisible();
  await expect(page.locator('#modal')).toBeHidden();
  // Deliver each tap in one browser task so a slow driver keyup cannot start a held step.
  await page.evaluate(key => {
   document.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
   document.dispatchEvent(new KeyboardEvent('keyup', {key, bubbles: true}));
  }, remaining % 2 === 0 ? 'ArrowRight' : 'ArrowLeft');
  if (remaining > 0) await expect(hud).toContainText('WALLGLASS · ' + remaining + ' steps remaining');
  else await expect(hud).not.toContainText('WALLGLASS');
 }
 await expect.poll(marker).not.toEqual(red);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect(hud).not.toContainText('WALLGLASS');
 await expect.poll(marker).not.toEqual(red);
 await expect.poll(async () => (await saved()).state.wallglassSteps).toBe(0);
 expect((await saved()).seen[5][7]).toBe(true);
 expect((await saved()).state.inventory.find(item => item.id === 'wallglass').qty).toBe(1);
});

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

test('safe-room checkpoint rolls back later rewards, inventory and death after reload',async ({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,hp:60,maxHp:100,hunger:54,gold:17,inventory:[{id:'torch',name:'Torch',qty:2}],sanctuaries:[{x:8,y:5,door:{x:6,y:5},room:{x:7,y:4,w:4,h:4},residents:[],visitedGuild:true}]}});
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(async()=> (await readRunEndingSave(page)).safeCheckpoint?.state.hall.index).toBe(0);
 const checkpoint=(await readRunEndingSave(page)).safeCheckpoint;
 expect(checkpoint.state.inventory).toMatchObject([{id:'torch',qty:2}]);
 expect(checkpoint.state.gold).toBe(17);
 expect(checkpoint.safeCheckpoint).toBeUndefined();
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 const heal=page.locator('#minorHealField');
 await expect(heal).toBeEnabled();
 await heal.tap();
 const usedHeal=await readRunEndingSave(page),deadline=usedHeal.state.minorHealUntil;
 expect(usedHeal.state.hp).toBe(70);
 expect(deadline).toBeGreaterThan(Date.now());
 await page.evaluate(key=>{
  const run=JSON.parse(localStorage.getItem(key));run.state.dead=true;run.state.hp=0;run.state.gold+=100;run.state.inventory.push({id:'tonic',name:'Health tonic',qty:3});run.state.kills+=4;
  sessionStorage.setItem('dck-run-ending-fixture',JSON.stringify(run));
 },runEndingSaveKey);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'The dungeon claims you'})).toBeVisible();
 await page.getByRole('button',{name:'Restart from last safe room'}).tap();
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(async()=> (await readRunEndingSave(page)).state.dead).toBe(false);
 const restored=await readRunEndingSave(page);
 for(const key of ['floor','hp','gold','kills','inventory','equipment','hall'])expect(restored.state[key]).toEqual(checkpoint.state[key]);
 expect(restored.entities).toEqual(checkpoint.entities);
 expect(restored.state.minorHealUntil).toBe(deadline);
 expect(restored.state.hunger).toBeCloseTo(checkpoint.state.hunger,1);
 expect(restored.safeCheckpoint.state.gold).toBe(17);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 expect((await readRunEndingSave(page)).state.gold).toBe(17);
 expect((await readRunEndingSave(page)).state.minorHealUntil).toBe(deadline);
});

test('checkpoint restore storage failure preserves dead run and permits retry',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,gold:17,inventory:[{id:'torch',name:'Torch',qty:2}],sanctuaries:[{x:8,y:5,door:{x:6,y:5},room:{x:7,y:4,w:4,h:4},residents:[],visitedGuild:true}]}});
 await page.keyboard.press('ArrowRight');await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(async()=> (await readRunEndingSave(page)).safeCheckpoint?.state.hall.index).toBe(0);
 await page.keyboard.press('ArrowDown');await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
 await page.evaluate(key=>{const run=JSON.parse(localStorage.getItem(key));run.state.dead=true;run.state.hp=0;run.state.gold=117;sessionStorage.setItem('dck-run-ending-fixture',JSON.stringify(run))},runEndingSaveKey);
 await page.reload({waitUntil:'domcontentloaded'});
 const restore=page.getByRole('button',{name:'Restart from last safe room'});await expect(restore).toBeVisible();
 await page.evaluate(key=>{window.dckOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Test quota failure','QuotaExceededError');return window.dckOriginalSetItem.call(this,k,v)}},runEndingSaveKey);
 const before=await readRunEndingSave(page);
 await restore.tap();await expect(page.locator('#toast')).toHaveText('Checkpoint restore failed. Your current save was retained.');
 await expect(restore).toBeVisible();expect(await readRunEndingSave(page)).toEqual(before);
 await page.evaluate(()=>{Storage.prototype.setItem=window.dckOriginalSetItem;delete window.dckOriginalSetItem});
 await restore.tap();await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
 await expect.poll(async()=> (await readRunEndingSave(page)).state.dead).toBe(false);
 expect((await readRunEndingSave(page)).state.gold).toBe(17);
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
   // Keep random movement awards from interrupting the victory flow under test.
   achievements: ['Management Has Been Terminated', 'Getting stronger', 'Scavenger', 'Suspiciously Competent Wandering']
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

async function withLocalParty({browser, request, browserName}, run) {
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
  await run(host, guest, 'ws://127.0.0.1:' + port);
 } finally {
  await Promise.allSettled(contexts.map(context => context.close()));
  relay.kill();
 }
}

async function connectLocalParty(host, guest, endpoint) {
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
 return {room, guestId};
}

test('09.15 private party reward seals follow the host’s earned access',async({browser,request,browserName})=>{
 test.setTimeout(90000);
 const seal={kind:'reward',id:'party-reward',x:6,y:5,cx:8,cy:5,dx:1,dy:0,approachX:5,approachY:5,
  opened:false,claimed:false,gear:'storm-glass-3',species:'rabbit'};
 const guardianRecord=[{floor:3,name:'Pip, Keeper of the Cage',turns:3,guards:1}];
 const walls=[];
 for(let y=3;y<=7;y++)for(let x=6;x<=10;x++)walls.push([x,y]);
 for(const hostWon of [false,true]){
  await withLocalParty({browser,request,browserName},async(host,guest,endpoint)=>{
   const player={collapseLeft:820,identityLocked:true,layoutVersion:5,achievements:['Suspiciously Competent Wandering']};
   await Promise.all([
    startRunEndingFixture(host,{floor:4,walls,player:{...player,secrets:[seal],guardianRecord:hostWon?guardianRecord:[]}}),
    startRunEndingFixture(guest,{floor:4,walls,player:{...player,secrets:[],guardianRecord:hostWon?[]:guardianRecord}})
   ]);
   const observeWorld=()=>guest.evaluate(()=>window.addEventListener('dcknet',({detail})=>{
    if(detail.type==='world')window.dckRewardTestWorld=detail.world;
   }));
   const world=()=>guest.evaluate(()=>window.dckRewardTestWorld);
   const hasSeal=async()=> (await world())?.secrets?.some(room=>room.id===seal.id);
   const guestInteract=guest.locator('.pad-interact');
   await observeWorld();
   const {room,guestId}=await connectLocalParty(host,guest,endpoint);
   await expect.poll(world).toMatchObject({floor:4,secrets:expect.any(Array)});
   await expect.poll(hasSeal).toBe(hostWon);
   if(!hostWon){
    await expect(guestInteract).not.toHaveAttribute('aria-label',/gold seal/);
    return;
   }
   await expect(guestInteract).toHaveAttribute('aria-label','Interact: Inspect gold seal');
   await guest.reload({waitUntil:'domcontentloaded'});
   await observeWorld();
   const reconnect=await guest.evaluate(async()=>{
    await window.DCKNet.resumeSavedParty();
    return {room:window.DCKNet.roomCode,guestId:window.DCKNet.playerId};
   });
   expect(reconnect).toEqual({room,guestId});
   await expect.poll(hasSeal).toBe(true);
   await expect(guestInteract).toHaveAttribute('aria-label','Interact: Inspect gold seal');
   await guestInteract.tap();
   await expect(guest.locator('#toast')).toContainText('The host opens secret chambers.');
   expect((await world()).secrets.find(room=>room.id===seal.id)).toMatchObject({opened:false,claimed:false});
   expect((await readRunEndingSave(guest)).state.guardianRecord).toEqual([]);
   await host.locator('.pad-interact').tap();
   await expect.poll(async()=> (await world())?.secrets?.find(room=>room.id===seal.id)?.opened).toBe(true);
  });
 }
});

test('private party reload preserves identity, loot and combat receipts through the relay', async ({browser, request, browserName}) => {
 test.setTimeout(90000);
 await withLocalParty({browser, request, browserName}, async (host, guest, endpoint) => {
  for (const page of [host, guest]) {
   await page.goto('http://127.0.0.1:8000/');
   await page.getByRole('button', {name: 'Begin on the surface'}).click();
   await page.locator('#filmSkip').click();
  }

  const {room, guestId} = await connectLocalParty(host, guest, endpoint);

  const readGuest = () => guest.evaluate(() => JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
  const before = await readGuest();
  // Simulate a page unload after the local save, before acknowledgements reach the relay.
  await guest.evaluate(() => {
   window.DCKNet.ackLoot = () => {};
   window.DCKNet.ackRound = () => {};
  });
  const lootId = 'a'.repeat(32), roundId = 'b'.repeat(32);
  const deliver = () => host.evaluate(({guestId, lootId, roundId}) => {
   window.DCKNet.sendLoot(guestId, {gold: 27, 'dock-knife-2': 1}, lootId);
   window.DCKNet.sendRoundResult(guestId, roundId, 1, 6, 0);
  }, {guestId, lootId, roundId});
  await deliver();
  const expected = {gold: before.gold + 27, hp: before.hp - 6,
   partyLootReceipts: {[room + '/' + lootId]: true}, partyRoundReceipts: [roundId + '/1']};
  await expect.poll(readGuest).toMatchObject(expected);
  const countKnife = async () => (await readGuest()).inventory.filter(i => i.id === 'dock-knife-2').reduce((n,i) => n+i.qty,0);
  expect(await countKnife()).toBe(1);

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
  expect(await countKnife()).toBe(1);
 });
});

test('guest compares a host chest, leaves it intact and collects the gear once through the relay', async ({browser, request, browserName}) => {
 test.setTimeout(90000);
 await withLocalParty({browser, request, browserName}, async (host, guest, endpoint) => {
  const chest = {
   type: 'loot', name: 'Dock supply chest', x: 7, y: 5, alive: true,
   rareMaterialRolled: true, specimenRolled: true, wholeCreatureRolled: true,
   contents: [{id: 'dock-knife-2', qty: 1}]
  };
  await Promise.all([
   startRunEndingFixture(host, {floor: 1, player: {collapseLeft: 900}, extraEntities: [chest]}),
   startRunEndingFixture(guest, {floor: 1, player: {collapseLeft: 900,
    equipment: {weapon: 'dock-knife-1'},
    inventory: [{id: 'dock-knife-1', name: 'Dock knife', slot: 'weapon', rank: 1, mods: {power: 3}, qty: 1}]
   }})
  ]);
  await Promise.all([
   host.evaluate(() => window.addEventListener('dcknet', ({detail}) => {
    if (detail.type === 'player_state') window.dckGuestPosition = detail.player;
   })),
   guest.evaluate(() => window.addEventListener('dcknet', ({detail}) => {
    if (detail.type === 'world') window.dckHostWorld = detail.world;
   }))
  ]);
  const {room, guestId} = await connectLocalParty(host, guest, endpoint);
  await expect.poll(() => host.evaluate(() => window.dckGuestPosition)).toMatchObject({floor: 1, x: 5, y: 5});
  await expect.poll(() => guest.evaluate(() => window.dckHostWorld?.enemies?.[0])).toMatchObject({name: chest.name, alive: true});
  const hostChest = async () => (await readRunEndingSave(host)).entities[0];
  const guestState = async () => (await readRunEndingSave(guest)).state;
  const knives = async () => (await guestState()).inventory.filter(i => i.id === 'dock-knife-2').map(i => i.qty);
  const inspect = guest.locator('#inspectScreen');
  const loot = guest.locator('[data-action="loot"]');
  const row = guest.locator('[data-take]').filter({hasText: 'Dock knife'});
  const openChest = async () => {
   await loot.tap();
   await expect(guest.getByRole('heading', {name: chest.name})).toBeVisible();
   await row.tap();
  };

  await guest.setViewportSize({width: 320, height: 568});
  await openChest();
  const comparison = inspect.getByRole('table', {name: 'Equipped versus incoming loot'});
  await expect(comparison).toContainText('Rank 1');
  await expect(comparison).toContainText('Rank 2');
  const power = comparison.getByRole('row', {name: /^Power/});
  await expect(power.getByRole('cell')).toHaveText(['3', '5', '+2']);
  await expect(comparison.getByRole('rowheader', {name: 'Ability'})).toBeVisible();
  const comparedArt = inspect.locator('.reward-compare-card img');
  await expect(comparedArt).toHaveCount(2);
  for (const image of await comparedArt.all()) {
   await expect(image).toHaveAttribute('src', 'item-art.svg#dock-knife');
   await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  const art = inspect.locator('#inspectArt img');
  await expect(art).toHaveAttribute('src', 'item-art.svg#dock-knife');
  await expect.poll(() => art.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const fits = () => comparison.evaluate(table => {
   const dialog = table.closest('dialog');
   const box = table.getBoundingClientRect();
   const bounds = dialog.getBoundingClientRect();
   return bounds.left >= 0 && bounds.right <= innerWidth &&
    box.left >= bounds.left && box.right <= bounds.right && table.scrollWidth <= table.clientWidth;
  });
  await expect.poll(fits).toBe(true);
  await expect(inspect.locator('select')).toHaveCount(0);
  await inspect.getByRole('button', {name: 'Leave your shit in the dungeon'}).tap();
  await expect(inspect).toBeHidden();
  await guest.locator('#leaveLoot').tap();
  await expect(row).toBeHidden();
  expect(await hostChest()).toMatchObject({alive: true, contents: chest.contents});
  expect(await knives()).toEqual([]);

  await guest.keyboard.press('ArrowLeft');
  await expect.poll(() => host.evaluate(() => window.dckGuestPosition?.x)).toBe(4);
  await guest.keyboard.press('ArrowRight');
  await expect.poll(() => host.evaluate(() => window.dckGuestPosition?.x)).toBe(5);
  await openChest();
  await inspect.getByRole('button', {name: 'Add to bag ×1'}).tap();
  await expect.poll(hostChest).toMatchObject({alive: false, looted: true, contents: []});
  await expect.poll(knives).toEqual([1]);
  const receipts = (await guestState()).partyLootReceipts;
  const receipt = Object.keys(receipts).find(key => key.startsWith(room + '/'));
  expect(receipt).toBeTruthy();
  expect(receipts[receipt]).toBe(true);
  expect((await guestState()).equipment.weapon).toBe('dock-knife-1');

  await guest.reload({waitUntil: 'domcontentloaded'});
  await guest.evaluate(() => window.DCKNet.resumeSavedParty());
  expect(await guest.evaluate(() => window.DCKNet.playerId)).toBe(guestId);
  expect(await knives()).toEqual([1]);
  expect((await guestState()).partyLootReceipts[receipt]).toBe(true);
  expect((await guestState()).equipment.weapon).toBe('dock-knife-1');
  expect(await hostChest()).toMatchObject({alive: false, looted: true, contents: []});
 });
});

test('guest collects sanctuary supplies once through the local relay and keeps them after reconnect',async({browser,request,browserName})=>{
 test.setTimeout(90000);
 await withLocalParty({browser,request,browserName},async(host,guest,endpoint)=>{
  const index=13;
  const rooms=Array.from({length:index},()=>({x:13,y:13,door:{x:11,y:13},room:{x:12,y:12,w:3,h:3},residents:[],visitedGuild:true,refugeKind:'basic'}));
  rooms.push({x:9,y:6,door:{x:6,y:5},room:{x:7,y:4,w:5,h:4},residents:[],visitedGuild:true,contents:[{id:'tonic',qty:1}]});
  const player={collapseLeft:850,rowanIntroduced:true,guildTrained:true,identityLocked:true,layoutVersion:5,sanctuaries:rooms,inventory:[]};
  await Promise.all([
   startRunEndingFixture(host,{floor:2,player}),
   startRunEndingFixture(guest,{floor:2,player:{...player,x:9,y:6,hall:{index,wing:'storage',x:8,y:3,returnX:5,returnY:5}}})
  ]);
  await host.evaluate(()=>window.addEventListener('dcknet',({detail})=>{
   if(detail.type==='player_state')window.dckGuestPosition=detail.player;
  }));
  const {room,guestId}=await connectLocalParty(host,guest,endpoint);
  const stateOf=async page=>(await readRunEndingSave(page)).state;
  const supply=guest.getByRole('button',{name:'Interact: Supplies',exact:true});
  await expect.poll(()=>host.evaluate(()=>window.dckGuestPosition?.hall)).toMatchObject({index,wing:'storage'});
  await supply.tap();
  await guest.getByRole('button',{name:'OPEN SUPPLY CHEST',exact:true}).tap();
  await expect(guest.getByRole('heading',{name:'Sanctuary supply chest'})).toBeVisible();
  await guest.getByRole('button',{name:'Take all',exact:true}).tap();
  const tonic=async page=>(await stateOf(page)).inventory.find(i=>i.id==='tonic')?.qty??0;
  const hostCache=async()=>(await stateOf(host)).sanctuaries[index].cache===true;
  await expect.poll(hostCache).toBe(true);
  await expect.poll(()=>tonic(guest)).toBe(1);
  expect(await tonic(host)).toBe(0);
  const receipt=Object.keys((await stateOf(guest)).partyLootReceipts??{}).find(k=>k.startsWith(room+'/'));
  expect(receipt).toBeTruthy();

  await guest.reload({waitUntil:'domcontentloaded'});
  await guest.evaluate(()=>window.DCKNet.resumeSavedParty());
  expect(await guest.evaluate(()=>window.DCKNet.playerId)).toBe(guestId);
  expect(await tonic(guest)).toBe(1);
  expect((await stateOf(guest)).partyLootReceipts[receipt]).toBe(true);
  await supply.tap();
  await expect(guest.getByRole('button',{name:'STORAGE — EMPTY',exact:true})).toBeVisible();
  expect(await hostCache()).toBe(true);
 });
});

test('both minimaps expand remembered terrain without revealing fog or hidden enemies', async ({page}) => {
 const errors = [];
 page.on('pageerror', e => errors.push(e.message));
 const walls = Array.from({length: 14}, (_, i) => [8, i + 1]);
 walls.push([2, 4], [2, 6], [1, 5], [3, 5]);
 await startRunEndingFixture(page, {
  floor: 2, walls, player: {collapseLeft: 870, rowanIntroduced: true, identityLocked: true, layoutVersion: 4},
  enemy: {name: 'Pinned rat', x: 2, y: 5, sprite: 'sewer-rat', small: true, hp: 20, max: 20, atk: 1}
 });
 // This is a previously visited tile, an undiscovered tile behind the dividing wall,
 // a live enemy behind a separate wall, and a visible crawler marker on a darker floor.
 await page.evaluate(key => {
  const fixture = JSON.parse(localStorage.getItem(key));
  fixture.seen[5][12] = false;
  sessionStorage.setItem('dck-run-ending-fixture', JSON.stringify(fixture));
 }, runEndingSaveKey);
 await page.reload({waitUntil: 'domcontentloaded'});
 const expanded = page.locator('#expandedMapDialog');
 const pixel = (id, x, y) => page.locator(id).evaluate((canvas, {x,y}) => {
  const s = Math.min(canvas.width / 16, canvas.height / 16);
  const atX = Math.floor((canvas.width - 16 * s) / 2 + (x + .5) * s);
  const atY = Math.floor((canvas.height - 16 * s) / 2 + (y + .5) * s);
  return Array.from(canvas.getContext('2d').getImageData(atX, atY, 1, 1).data);
 }, {x,y});
 const terrain = [101,94,80,255], fog = [7,11,15,255], player = [242,211,110,255];
 await page.locator('.field-map').tap();
 await expect(expanded).toBeVisible();
 await expect(expanded.getByRole('heading')).toHaveText('FLOOR 2 MAP');
 const box = await expanded.boundingBox();
 expect(box.width / page.viewportSize().width).toBeGreaterThan(.9);
 await expect.poll(() => pixel('#expandedMap',12,5)).toEqual(fog);
 await expect.poll(() => pixel('#expandedMap',2,5)).toEqual(terrain);
 await expect.poll(() => pixel('#expandedMap',5,5)).toEqual(player);
 await expect.poll(() => pixel('#expandedMap',1,11)).toEqual(terrain);
 await expanded.getByRole('button', {name: 'Close expanded map'}).tap();
 await expect(expanded).toBeHidden();
 await page.keyboard.press('ArrowDown');
 await expect(page.locator('#coords')).toContainText('Y: 06');
 await page.reload({waitUntil: 'domcontentloaded'});
 await page.locator('#mobileStatus').tap();
 await page.locator('.minimap-frame').tap();
 await expect(expanded).toBeVisible();
 await expect.poll(() => pixel('#expandedMap',5,6)).toEqual(player);
 await expect.poll(() => pixel('#expandedMap',1,11)).toEqual(terrain);
 await expect.poll(() => pixel('#expandedMap',12,5)).toEqual(fog);
 await expanded.getByRole('button', {name: 'Close expanded map'}).tap();
 await expect(expanded).toBeHidden();
 expect(errors).toEqual([]);
});

test('guest city landmark records personal visit without opening or trading at the shop',async({page})=>{
 await startRunEndingFixture(page,{floor:6,player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,gold:17,inventory:[],cityServiceFloor:6,cityServiceVersion:3,cityServices:[{id:'market',x:6,y:5},{id:'forge',x:12,y:12}],mapCityVisits:{}}});
 await page.evaluate(()=>{window.DCKNet={...window.DCKNet,inRoom:true,isHost:false,sendState(){},sendIntent(){window.dckCityIntent=true}}});
 await page.keyboard.press('e');
 await expect.poll(async()=> (await readRunEndingSave(page)).state.mapCityVisits?.[6]).toEqual({market:true});
 await expect(page.locator('#modal')).toBeHidden();
 const state=(await readRunEndingSave(page)).state;expect(state.gold).toBe(17);expect(state.inventory).toEqual([]);expect(state.cityInterior??null).toBeNull();
 expect(await page.evaluate(()=>window.dckCityIntent===true)).toBe(false);
 await page.evaluate(()=>{const c=document.querySelector('#expandedMap').getContext('2d'),fill=c.fillText;window.dckGuestMapLabels=[];c.fillText=function(label,...args){window.dckGuestMapLabels.push(String(label));return fill.call(this,label,...args)}});
 await page.locator('.field-map').tap();await expect.poll(()=>page.evaluate(()=>window.dckGuestMapLabels.includes('C'))).toBe(true);
 await page.getByRole('button',{name:'Close expanded map'}).tap();
 await page.reload({waitUntil:'domcontentloaded'});expect((await readRunEndingSave(page)).state.mapCityVisits[6]).toEqual({market:true});
});

test('expanded map paints remembered visited landmarks and only visible unlooted bodies',async ({page})=>{
 await startRunEndingFixture(page,{floor:2,walls:Array.from({length:14},(_,i)=>[8,i+1]),
 player:{rowanIntroduced:true,identityLocked:true,collapseLeft:850,retreatGrace:120,
  sanctuaries:[{x:10,y:10,door:{x:10,y:9},room:{x:9,y:10,w:3,h:3},visitedGuild:true,residents:[]}],
  cityServiceFloor:2,cityServiceVersion:3,cityServices:[{id:'market',x:12,y:9},{id:'forge',x:12,y:11}],mapCityVisits:{2:{market:true}}},
 extraEntities:[
  {type:'enemy',x:4,y:5,alive:false,looted:false,sprite:'sewer-rat',hp:0,max:10},
  {type:'enemy',x:5,y:4,alive:false,hostileCrawler:true,looted:false,sprite:'goblin',hp:0,max:10},
  {type:'enemy',x:12,y:5,alive:false,looted:false,sprite:'sewer-rat',hp:0,max:10},
  {type:'enemy',x:4,y:6,alive:false,looted:true,sprite:'sewer-rat',hp:0,max:10}
 ]});
 await page.evaluate(()=>{
  const c=document.querySelector('#expandedMap').getContext('2d'),fill=c.fillText,clear=c.clearRect;
  window.dckMapLabels=[];
  c.clearRect=function(...args){window.dckMapLabels=[];return clear.apply(this,args)};
  c.fillText=function(label,...args){window.dckMapLabels.push(String(label));return fill.call(this,label,...args)};
 });
 await page.locator('.field-map').tap();
 const expanded=page.locator('#expandedMapDialog');
 await expect(expanded).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.dckMapLabels.slice().sort())).toEqual(['C','S','×','†'].sort());
 await expanded.getByRole('button',{name:'Close expanded map'}).tap();
 await expect(expanded).toBeHidden();
});

test('an empty sanctuary stages new resident arrivals and preserves them after reload', async ({page}) => {
 const errors = [];
 page.on('pageerror', e => errors.push(e.message));
 const room = {x: 9, y: 9, door: {x: 8, y: 9}, room: {x: 9, y: 8, w: 4, h: 4},
   residents: [], visitedGuild: true, interiorLayout: 2};
 await startRunEndingFixture(page, {floor: 1, player: {collapseLeft: 721.8, rowanIntroduced: true, identityLocked: true,
  hall: {index: 0, x: 6, y: 7, returnX: 7, returnY: 9, wing: 'wash'}, sanctuaries: [room]}});
 const residents = async () => (await readRunEndingSave(page)).state.sanctuaries[0].residents;
 expect(await residents()).toEqual([]);
 await expect(page.locator('#roomName')).toHaveText('Washrooms and showers');
 await expect.poll(residents, {timeout: 10_000}).toMatchObject([{name: 'Niko', wing: 'wash', arrivedAt: expect.any(Number)}]);
 const first = (await residents())[0];
 expect(first.arrivedAt).toBeGreaterThanOrEqual(180);
 expect([first.x,first.y]).not.toEqual([6,7]);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect.poll(async () => (await residents()).map(r => r.name)).toEqual(['Niko']);
 await page.evaluate(key => {
  const fixture = JSON.parse(localStorage.getItem(key));
  fixture.state.collapseLeft = 646.2;
  fixture.state.sanctuaries[0].residents[0].trust = 2;
  sessionStorage.setItem('dck-run-ending-fixture', JSON.stringify(fixture));
 }, runEndingSaveKey);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect.poll(async () => (await residents()).map(r => r.name), {timeout: 10_000}).toEqual(['Niko', 'Sera']);
 expect((await residents())[0]).toMatchObject({name:'Niko', arrivedAt:first.arrivedAt, trust:2});
 expect((await residents())[1].arrivedAt).toBeGreaterThanOrEqual(255);
 await page.reload({waitUntil: 'domcontentloaded'});
 await expect.poll(async () => (await residents()).map(r => r.name), {timeout: 10_000}).toEqual(['Niko', 'Sera']);
 expect(errors).toEqual([]);
});

test('loot boxes compare equipped gear and preserve kept equipped and discarded quantities',async({page})=>{
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,inventory:[
  {id:'rail-hammer-1',name:'Rail hammer',slot:'weapon',rank:1,mods:{power:6,spellBonus:-2},qty:1},
  {id:'box-Celestial',name:'Celestial loot box',qty:3}
 ],equipment:{weapon:'rail-hammer-1'}}});
 const openBox=async()=>{
  await page.locator('[data-bag-section="boxes"]').click();
  await page.locator('.bag-slot[data-slot]').filter({hasText:'Celestial loot box'}).click();
  await page.getByRole('button',{name:'Open',exact:true}).evaluate(button=>{
   const original=Math.random;let i=0;const rolls=[.1,.9,0];
   Math.random=()=>rolls[i++]??.9;try{button.click()}finally{Math.random=original}
  });
 };
 await page.locator('#packBtn').click();
 await openBox();
 const compare=page.locator('#rewardComparison');
 await expect(compare).toBeVisible();
 await expect(compare.locator('select')).toHaveCount(0);
 await expect(compare).toContainText('CURRENTLY EQUIPPED');
 await expect(compare).toContainText('Rail hammer');
 await expect(compare).toContainText('Dock knife');
 await expect(compare.locator('.reward-compare-card img')).toHaveCount(2);
 await expect(compare.locator('tbody tr').filter({hasText:'Power'})).toContainText('-3');
 await page.getByRole('button',{name:'Add to bag',exact:true}).click();
 let saved=await readRunEndingSave(page);
 expect(saved.state.equipment.weapon).toBe('rail-hammer-1');
 expect(saved.state.inventory.find(i=>i.id==='dock-knife-1').qty).toBe(1);
 await openBox();
 await page.getByRole('button',{name:'Equip now',exact:true}).click();
 saved=await readRunEndingSave(page);
 expect(saved.state.equipment.weapon).toBe('dock-knife-1');
 expect(saved.state.inventory.find(i=>i.id==='dock-knife-1').qty).toBe(2);
 await openBox();
 await expect(page.locator('#rewardEquip')).toHaveCount(0);
 await expect(page.locator('.box-reveal')).toContainText('Already equipped');
 await page.getByRole('button',{name:'Leave your shit in the dungeon',exact:true}).click();
 saved=await readRunEndingSave(page);
 expect(saved.state.equipment.weapon).toBe('dock-knife-1');
 expect(saved.state.inventory.find(i=>i.id==='dock-knife-1').qty).toBe(2);
 expect(saved.entities.find(e=>e.droppedBag).contents).toEqual([expect.objectContaining({id:'dock-knife-1',qty:1})]);
 await page.reload({waitUntil:'domcontentloaded'});
 expect((await readRunEndingSave(page)).state.inventory.find(i=>i.id==='dock-knife-1').qty).toBe(2);
});

test('corpse equipment compares against equipped gear and can be left or collected once', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 1,
  player: {collapseLeft: 900, achievements: ['Scavenger'], equipment: {weapon: 'dock-knife-1'},
   inventory: [{id: 'dock-knife-1', name: 'Dock knife', slot: 'weapon', rank: 1, mods: {power: 2}, qty: 1}]},
  enemy: {name: 'Fallen goblin', hp: 0, max: 20, alive: false, rareMaterialRolled: true, specimenRolled: true, wholeCreatureRolled: true,
   contents: [{id: 'dock-knife-2', qty: 1}]}
 });
 await page.locator('[data-action="loot"]').click();
 const row = page.locator('[data-take]').first();
 await row.click();
 const inspect = page.locator('#inspectScreen');
 await expect(inspect.getByRole('table', {name: 'Equipped versus incoming loot'})).toBeVisible();
 await expect(inspect.locator('#itemCompare')).toContainText('Rank 1');
 await expect(inspect.locator('#itemCompare')).toContainText('Rank 2');
 await expect(inspect.locator('#itemCompare select')).toHaveCount(0);
 await inspect.getByRole('button', {name: 'Leave your shit in the dungeon'}).click();
 expect((await readRunEndingSave(page)).entities[0].contents).toEqual([{id: 'dock-knife-2', qty: 1}]);
 await row.click();
 await inspect.getByRole('button', {name: 'Add to bag ×1'}).click();
 const collected = await readRunEndingSave(page);
 expect(collected.state.inventory.filter(i => i.id === 'dock-knife-2').map(i => i.qty)).toEqual([1]);
 expect(collected.state.equipment.weapon).toBe('dock-knife-1');
 expect(collected.entities[0].looted).toBe(true);
 await page.reload({waitUntil: 'domcontentloaded'});
 expect((await readRunEndingSave(page)).state.inventory.filter(i => i.id === 'dock-knife-2').map(i => i.qty)).toEqual([1]);
});

test('equipment box shows the equipped slot directly and confirmation does not duplicate the reward', async ({page}) => {
 await startRunEndingFixture(page, {
  floor: 4,
  player: {collapseLeft: 900, identityLocked: true,
   equipment: {weapon:'dock-knife-1', armor:'raincoat-1', charm:'bell-ring-1'},
   inventory: [
    {id:'dock-knife-1',name:'Dock knife',rank:1,slot:'weapon',mods:{power:3},qty:1},
    {id:'raincoat-1',name:'Riveted raincoat',rank:1,slot:'armor',mods:{armor:3},qty:1},
    {id:'bell-ring-1',name:'Brass bell charm',rank:1,slot:'charm',mods:{armor:2},qty:1},
    {id:'box-Legendary',name:'Legendary loot box',qty:1}
   ]}
 });
 await page.locator('#packBtn').click();
 await page.locator('[data-bag-section="boxes"]').click();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Legendary loot box'}).click();
 await page.getByRole('button',{name:'Open',exact:true}).evaluate(button => {
  const random=Math.random; Math.random=()=>.07;
  try {button.click()} finally {Math.random=random}
 });
 const reveal=page.locator('.box-reveal');
 const comparison=reveal.getByRole('table',{name:'Equipped versus incoming loot'});
 await expect(comparison).toBeVisible();
 await expect(comparison).toContainText('Rank 1');
 await expect(comparison).toContainText('Rank 2');
 await expect(comparison).toContainText('+2');
 await expect(reveal.locator('select')).toHaveCount(0);
 await reveal.getByRole('button',{name:'Inspect reward'}).click();
 await expect(page.locator('#inspectScreen').getByRole('table',{name:'Equipped versus incoming loot'})).toBeVisible();
 await page.locator('#inspectScreen').getByRole('button',{name:'Add to bag',exact:true}).click();
 const check=async()=> {
  const {state}=await readRunEndingSave(page);
  expect(state.inventory.filter(i=>i.id==='dock-knife-2').map(i=>i.qty)).toEqual([1]);
  expect(state.equipment.weapon).toBe('dock-knife-1');
  expect(state.inventory.some(i=>i.id==='box-Legendary'&&i.qty>0)).toBe(false);
 };
 await check();
 await page.reload({waitUntil:'domcontentloaded'});
 await check();
});

test('guest compares field loot using local equipment and stale inspection closes on host update', async ({page}) => {
 await startRunEndingFixture(page,{
  floor:1,player:{collapseLeft:900,equipment:{weapon:'dock-knife-1'},
   inventory:[{id:'dock-knife-1',name:'Dock knife',rank:1,slot:'weapon',mods:{power:3},qty:1}]}
 });
 await page.evaluate(()=>{
  window.DCKNet={...window.DCKNet,inRoom:true,isHost:false,playerId:'guest',sendState:()=>{},sendIntent:action=>{window.dckLootIntent=action}};
  const layoutVersion=JSON.parse(localStorage.getItem('dck-final-save-v1')).state.layoutVersion||3;
  window.dckTestLootWorld={floor:1,layoutVersion,loot:{owner:'guest',sessionId:'session1',name:'Nearby loot',rows:[{index:0,key:'0',name:'Fallen goblin',id:'dock-knife-2',qty:1}]}};
  window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'world',world:window.dckTestLootWorld}}));
 });
 await page.locator('[data-take]').first().click();
 const inspect=page.locator('#inspectScreen');
 await expect(inspect.getByRole('table',{name:'Equipped versus incoming loot'})).toContainText('Rank 1');
 await expect(inspect.getByRole('table',{name:'Equipped versus incoming loot'})).toContainText('Rank 2');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'world',world:{...window.dckTestLootWorld,loot:null}}})));
 await expect(inspect).toBeHidden();
 expect(await page.evaluate(()=>window.dckLootIntent)).toBeUndefined();
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('dcknet',{detail:{type:'world',world:{...window.dckTestLootWorld,loot:{...window.dckTestLootWorld.loot,sessionId:'session2'}}}})));
 await page.locator('[data-take]').first().click();
 await inspect.getByRole('button',{name:'Add to bag ×1'}).click();
 expect(await page.evaluate(()=>window.dckLootIntent)).toBe('take_session2_0');
 expect((await readRunEndingSave(page)).state.inventory.some(i=>i.id==='dock-knife-2')).toBe(false);
});

test('corpse loot and owned gear show paired artwork without opening a dropdown', async ({page}) => {
 await startRunEndingFixture(page,{floor:1,player:{collapseLeft:900,achievements:['Scavenger'],equipment:{weapon:'rail-hammer-1'},
  inventory:[{id:'rail-hammer-1',name:'Rail hammer',slot:'weapon',rank:1,mods:{power:6,spellBonus:-2},qty:1}]},
  extraEntities:[{type:'enemy',x:7,y:5,name:'Fallen goblin',sprite:'goblin',alive:false,hp:0,looted:false,
   rareMaterialRolled:true,specimenRolled:true,wholeCreatureRolled:true,contents:[{id:'dock-knife-2',qty:1}]}]});
 await page.setViewportSize({width:320,height:568});
 const inspect=page.locator('#inspectScreen');
 async function checkCards() {
  const cards=inspect.locator('.reward-compare-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Rail hammer');
  await expect(cards.nth(1)).toContainText('Dock knife');
  await expect(cards.nth(0).locator('img')).toHaveAttribute('src','item-art.svg#rail-hammer');
  await expect(cards.nth(1).locator('img')).toHaveAttribute('src','item-art.svg#dock-knife');
  await expect(inspect.locator('select')).toHaveCount(0);
  await expect.poll(() => inspect.evaluate(dialog => ({
   dialogOverflow: dialog.scrollWidth - dialog.clientWidth,
   toolbarOverflow: dialog.querySelector('.inspect-buttons').scrollWidth - dialog.querySelector('.inspect-buttons').clientWidth
  }))).toEqual({dialogOverflow:0,toolbarOverflow:0});
 }
 await page.locator('[data-action="loot"]').tap();
 await page.locator('[data-take]').filter({hasText:'Dock knife'}).tap();
 await checkCards();
 await inspect.getByRole('button',{name:'Leave your shit in the dungeon'}).tap();
 expect((await readRunEndingSave(page)).entities[0].contents).toEqual([{id:'dock-knife-2',qty:1}]);
 await page.locator('[data-take]').filter({hasText:'Dock knife'}).tap();
 await inspect.getByRole('button',{name:'Add to bag ×1'}).tap();
 await page.locator('#packBtn').tap();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Dock knife'}).tap();
 await checkCards();
 for (const label of ['Equip','Move 1 to For sale','Leave your shit in the dungeon (×1)']) {
  const button=inspect.getByRole('button',{name:label,exact:true});
  await expect(button).toBeVisible();
  expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
 }
 await page.setViewportSize({width:568,height:320});
 await checkCards();
 await page.reload({waitUntil:'domcontentloaded'});
 expect((await readRunEndingSave(page)).state.inventory.filter(i=>i.id==='dock-knife-2').map(i=>i.qty)).toEqual([1]);
 expect((await readRunEndingSave(page)).state.equipment.weapon).toBe('rail-hammer-1');
});
test('combat damage indicators match both HP readouts and clear after reload', async ({page}) => {
 await page.emulateMedia({reducedMotion: 'reduce'});
 await startRunEndingFixture(page, {
  floor: 2,
  player: {rowanIntroduced: true, identityLocked: true, collapseLeft: 850, retreatGrace: 120,
   power: 10, armor: 0, equipment: {}, inventory: []},
  enemy: {name: 'Damage feedback sentry', hp: 150, max: 150, atk: 12, cool: 0}
 });
 await page.keyboard.press('Space');
 const duel = page.locator('.duel');
 const health = duel.locator('.duel-health span');
 const turn = duel.locator('small').first();
 await expect(turn).toContainText('TURN 1');
 await expect(health).toHaveText(['You 100/100 HP', '150/150 HP']);
 await page.evaluate(() => {
  const hits = window.dckDamageFeedback = [];
  const observer = new MutationObserver(records => {
   for (const {addedNodes} of records) for (const node of addedNodes) {
    if (!(node instanceof HTMLElement) || !node.matches('.resolved-hit')) continue;
    const box = node.getBoundingClientRect();
    hits.push({
     target: node.classList.contains('hero-hit') ? 'hero' : 'enemy',
     amount: Number(node.textContent.slice(1)),
     drawn: box.width > 0 && box.height > 0 && getComputedStyle(node).visibility === 'visible'
    });
   }
  });
  observer.observe(document.querySelector('#modalBody'), {childList: true, subtree: true});
  window.disconnectDckDamageProbe = () => observer.disconnect();
 });
 try {
  await duel.getByRole('button', {name: 'Punch', exact: true}).tap();
  await expect(turn).toContainText('TURN 2');
  const {state, entities: [enemy]} = await readRunEndingSave(page);
  expect(state.hp).toBeLessThan(100);
  expect(enemy.hp).toBeLessThan(150);
  const expectedHp = [`You ${state.hp}/100 HP`, `${enemy.hp}/150 HP`];
  await expect(health).toHaveText(expectedHp);
  await expect.poll(() => page.evaluate(() => window.dckDamageFeedback)).toEqual([
   {target: 'enemy', amount: 150 - enemy.hp, drawn: true},
   {target: 'hero', amount: 100 - state.hp, drawn: true}
  ]);
  await expect(duel.locator('.resolved-hit')).toHaveCount(0);
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(turn).toContainText('TURN 2');
  await expect(health).toHaveText(expectedHp);
  await expect(duel.locator('.resolved-hit')).toHaveCount(0);
 } finally {
  await page.evaluate(() => window.disconnectDckDamageProbe?.());
 }
});

for (const reduced of [false, true]) {
 test(`bow shots resolve once with ${reduced ? 'reduced' : 'full'} motion`, async ({page}) => {
  await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
  await startRunEndingFixture(page, {
   floor: 2,
   player: {
    collapseLeft: 850, retreatGrace: 120, power: 10,
    achievements: ['Suspiciously Competent Wandering'],
    equipment: {weapon: 'practice-bow-1'},
    inventory: [{id: 'practice-bow-1', name: 'Practice bow', slot: 'weapon', look: 'bow', rank: 1, mods: {power: 3}, qty: 1}]
   },
   enemy: {name: 'Bow practice sentry', hp: 150, max: 150, atk: 1, cool: 0}
  });
  await page.keyboard.press('Space');
  const turn = page.locator('.duel small').first();
  await expect(turn).toContainText('TURN 1');
  await page.evaluate(() => {
   window.bowShaftFrames = [];
   const fillRect = CanvasRenderingContext2D.prototype.fillRect;
   CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
    const {canvas} = this;
    if (width === 21 && height === 2 && canvas.width === 240 && canvas.height === 120 && canvas.closest('.duel-stage')) {
     const matrix = this.getTransform();
     window.bowShaftFrames.push(matrix.a * x + matrix.e);
    }
    return fillRect.call(this, x, y, width, height);
   };
  });
  const enemyHp = async () => (await readRunEndingSave(page)).entities[0].hp;
  for (const [move, nextTurn] of [['quickshot', 2], ['aimedshot', 3]]) {
   const before = await enemyHp();
   await page.evaluate(() => { window.bowShaftFrames.length = 0; });
   await page.locator(`[data-boss="${move}"]`).tap();
   await expect(turn).toContainText(`TURN ${nextTurn}`);
   await expect.poll(enemyHp).toBeLessThan(before);
   const frames = await page.evaluate(() => window.bowShaftFrames);
   if (reduced) expect(frames).toEqual([]);
   else {
    expect(frames.length).toBeGreaterThan(1);
    expect(frames.at(-1)).toBeGreaterThan(frames[0]);
   }
  }
  const hp = await enemyHp();
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(turn).toContainText('TURN 3');
  expect(await enemyHp()).toBe(hp);
 });
}

test('field health bar tracks a wounded enemy without revealing a healthy or occluded enemy', async ({page}) => {
 await page.emulateMedia({reducedMotion: 'reduce'});
 const sentry = {type: 'enemy', sprite: 'goblin', alive: true, max: 80, atk: 1, xp: 1,
  cool: 100, avoid: 100, armor: 0, balanceVersion: 1, rosterVersion: 2};
 await startRunEndingFixture(page, {
  floor: 2, player: {collapseLeft: 850, retreatGrace: 120, torchTurns: 40},
  enemy: {...sentry, name: 'Wounded sentry', x: 7, y: 5, hp: 20},
  walls: [[5, 7]],
  extraEntities: [
   {...sentry, name: 'Healthy sentry', x: 4, y: 5, hp: 80},
   {...sentry, name: 'Occluded sentry', x: 5, y: 8, hp: 40}
  ]
 });
 const readBars = () => page.evaluate(() => new Promise(resolve => {
  const fillRect = CanvasRenderingContext2D.prototype.fillRect;
  const paints = new Map();
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
   const color = this.fillStyle;
   if (this.canvas.id === 'game' && height === 3 && ['#552728', '#d45a55'].includes(color)) {
    paints.set(`${x},${y},${color}`, {x, y, width, color});
   }
   return fillRect.call(this, x, y, width, height);
  };
  let frames = 0;
  function sample() {
   if (++frames < 8) requestAnimationFrame(sample);
   else {
    CanvasRenderingContext2D.prototype.fillRect = fillRect;
    resolve([...paints.values()]);
   }
  }
  requestAnimationFrame(sample);
 }));
 for (const afterReload of [false, true]) {
  if (afterReload) await page.reload({waitUntil: 'domcontentloaded'});
  const bars = await readBars();
  expect(bars).toHaveLength(2);
  const track = bars.find(bar => bar.color === '#552728');
  const health = bars.find(bar => bar.color === '#d45a55');
  expect(track).toBeDefined();
  expect(health).toBeDefined();
  expect(track.x + track.width / 2).toBe(7 * 32 + 16);
  expect(health).toMatchObject({x: track.x, y: track.y, width: track.width / 4});
 }
});

for (const reduced of [false, true]) {
 test(`Minor Heal paints a crawler-centered seal with ${reduced ? 'reduced' : 'full'} motion`, async ({page}) => {
  await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
  await startRunEndingFixture(page, {
   floor: 2, player: {collapseLeft: 850, hp: 50, maxHp: 100, retreatGrace: 120,
    achievements: ['Suspiciously Competent Wandering']},
   enemy: {name: 'Healing practice sentry', hp: 150, max: 150, atk: 1, cool: 0}
  });
  await page.keyboard.press('Space');
  const turn = page.locator('.duel small').first();
  await expect(turn).toContainText('TURN 1');
  await page.evaluate(() => {
   const ellipse = CanvasRenderingContext2D.prototype.ellipse;
   window.healingSealSamples = [];
   CanvasRenderingContext2D.prototype.ellipse = function (x, y, radius, ...rest) {
    const stage = this.canvas.closest('.duel-stage');
    if (stage && this.canvas.width === 240 && y === 17 && this.strokeStyle === '#83e2a9') {
     const hero = stage.querySelector('.crawler');
     const heroCenter = 240 * (hero.offsetLeft + hero.offsetWidth / 2) / stage.clientWidth;
     window.healingSealSamples.push({radius, center: this.getTransform().e + x, heroCenter});
    }
    return ellipse.call(this, x, y, radius, ...rest);
   };
  });
  await page.locator('[data-boss="minorheal"]').tap();
  await expect(turn).toContainText('TURN 2');
  const seals = await page.evaluate(() => window.healingSealSamples);
  expect(seals.length).toBeGreaterThan(0);
  for (const seal of seals) expect(seal.center).toBeCloseTo(seal.heroCenter, 3);
  const radii = new Set(seals.map(seal => seal.radius));
  if (reduced) expect(radii.size).toBe(1);
  else expect(radii.size).toBeGreaterThan(1);
  const run = await readRunEndingSave(page);
  expect(run.state.hp).toBeGreaterThan(50);
  expect(run.entities[0].hp).toBe(150);
 });
}

for (const reduced of [false, true]) {
 test(`a punch paints a targeted impact with ${reduced ? 'reduced' : 'full'} motion`, async ({page}) => {
  await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
  await startRunEndingFixture(page, {
   floor: 2, player: {collapseLeft: 850, retreatGrace: 120, achievements: ['Suspiciously Competent Wandering']},
   enemy: {name: 'Impact practice sentry', hp: 150, max: 150, atk: 1, cool: 0}
  });
  await page.keyboard.press('Space');
  const turn = page.locator('.duel small').first();
  await expect(turn).toContainText('TURN 1');
  await page.evaluate(() => {
   const {arc, fillRect} = CanvasRenderingContext2D.prototype;
   window.punchImpact = {rings: [], brightCores: 0};
   const impactStage = context => context.canvas.width === 240 && context.canvas.closest('.duel-stage');
   CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...angles) {
    const stage = impactStage(this);
    if (stage && this.strokeStyle === '#e1b994' && x === 0 && y === 0) {
     const target = stage.querySelector('.opponent');
     const {e, f} = this.getTransform();
     window.punchImpact.rings.push({radius, x: e, y: f,
      targetX: 240 * (target.offsetLeft + target.offsetWidth / 2) / stage.clientWidth,
      targetY: 120 * (target.offsetTop + target.offsetHeight * .65) / stage.clientHeight});
    }
    return arc.call(this, x, y, radius, ...angles);
   };
   CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
    if (impactStage(this) && this.fillStyle === '#fff0cf' && x === -2 && y === -2 && width === 4 && height === 4) {
     window.punchImpact.brightCores++;
    }
    return fillRect.call(this, x, y, width, height);
   };
  });
  await page.locator('[data-boss="punch"]').tap();
  await expect(turn).toContainText('TURN 2');
  const {rings, brightCores} = await page.evaluate(() => window.punchImpact);
  expect(rings.length).toBeGreaterThan(0);
  for (const ring of rings) {
   expect(ring.x).toBeCloseTo(ring.targetX, 3);
   expect(ring.y).toBeCloseTo(ring.targetY, 3);
  }
  const radii = new Set(rings.map(ring => ring.radius));
  if (reduced) {
   expect(radii.size).toBe(1);
   expect(brightCores).toBe(0);
  } else {
   expect(radii.size).toBeGreaterThan(1);
   expect(brightCores).toBeGreaterThan(0);
  }
  const damagedHp = (await readRunEndingSave(page)).entities[0].hp;
  expect(damagedHp).toBeLessThan(150);
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(turn).toContainText('TURN 2');
  expect((await readRunEndingSave(page)).entities[0].hp).toBe(damagedHp);
 });
}

for (const reduced of [false, true]) {
 test(`field sprint and idle artwork honor ${reduced ? 'reduced' : 'full'} motion`, async ({page}) => {
  await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
  await startRunEndingFixture(page, {
   floor: 2, player: {collapseLeft: 850, retreatGrace: 120, achievements: ['Suspiciously Competent Wandering']}
  });
  const coords = page.locator('#coords');
  await expect(coords).toHaveText('X: 05 / Y: 05');
  await page.evaluate(() => {
   const canvas = document.querySelector('#game').getContext('2d');
   const {drawImage, fillRect} = canvas;
   const samples = window.crawlerMotion = {idleTorsos: 0, idleLegs: 0, lean: 0, dust: 0, upright: 0};
   canvas.drawImage = function (image, ...args) {
    if (args.length === 4 && args[0] === -12 && args[1] === -32 && args[2] === 24 && args[3] === 32) {
     if (Math.abs(this.getTransform().c) > .1) samples.lean++;
     else samples.upright++;
    }
    if (args.length === 8 && args[4] === -12 && args[6] === 24) {
     if (args[1] === 0 && args[3] === image.height * 40 / 64 && args[5] !== -32) samples.idleTorsos++;
     if (args[1] === image.height * 40 / 64 && args[5] === -12 && args[7] === 12) samples.idleLegs++;
    }
    return drawImage.call(this, image, ...args);
   };
   canvas.fillRect = function (x, y, w, h) {
    if (this.fillStyle === '#b5a68a' && h === 1 && (w === 2 || w === 3)) samples.dust++;
    return fillRect.call(this, x, y, w, h);
   };
  });
  const samples = () => page.evaluate(() => window.crawlerMotion);
  if (reduced) await expect.poll(async () => (await samples()).upright).toBeGreaterThan(2);
  else {
   await expect.poll(async () => (await samples()).idleTorsos).toBeGreaterThan(0);
   expect((await samples()).idleLegs).toBeGreaterThan(0);
  }

  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowRight');
  try {
   await expect.poll(async () => Number((await coords.textContent()).match(/X:\s*(\d+)/)[1])).toBeGreaterThan(6);
   if (reduced) {
    expect(await samples()).toMatchObject({idleTorsos: 0, idleLegs: 0, lean: 0, dust: 0});
   } else {
    await expect.poll(async () => (await samples()).lean).toBeGreaterThan(0);
    await expect.poll(async () => (await samples()).dust).toBeGreaterThan(0);
   }
  } finally {
   await page.keyboard.up('ArrowRight');
   await page.keyboard.up('Shift');
  }
  const afterRelease = await samples();
  if (reduced) {
   await expect.poll(async () => (await samples()).upright).toBeGreaterThan(afterRelease.upright + 2);
   expect(await samples()).toMatchObject({idleTorsos: 0, idleLegs: 0, lean: 0, dust: 0});
  } else {
   await expect.poll(async () => (await samples()).idleTorsos).toBeGreaterThan(afterRelease.idleTorsos);
   expect((await samples()).idleLegs).toBeGreaterThan(afterRelease.idleLegs);
  }
 });
}

for (const reducedMotion of ['no-preference', 'reduce']) {
 test(`Pip's duel uses the dedicated arena and sprite with ${reducedMotion} motion`, async ({page}) => {
  await page.emulateMedia({reducedMotion});
  await openGuardianArenaFixture(page);
  await page.keyboard.press('ArrowRight');
  const stage = page.locator('.duel-stage');
  const opponent = stage.locator('.opponent img');
  const turn = page.locator('.duel small').first();
  await expect(turn).toContainText('TURN 1');
  await expect(stage).toHaveAttribute('aria-label', 'Iron cage tracks and brass locks');
  const backdrop = await stage.evaluate(element => element.style.backgroundImage);
  expect(backdrop).toContain('data:image/png;base64,');
  await expect.poll(() => opponent.evaluate(image => [image.naturalWidth, image.naturalHeight])).toEqual([112, 112]);
  const idle = await opponent.getAttribute('src');
  expect(idle).toMatch(/^data:image\/png;base64,/);
  await page.evaluate(idleSource => {
   const poses = new Set();
   const observer = new MutationObserver(records => {
    for (const {target} of records) {
     if (!target.matches('.duel-stage .opponent img')) continue;
     const source = target.getAttribute('src');
     if (source?.startsWith('data:image/png;base64,') && source !== idleSource) poses.add(source);
    }
   });
   observer.observe(document.body, {subtree: true, attributes: true, attributeFilter: ['src']});
   window.pipPoseCount = () => poses.size;
  }, idle);
  await page.locator('[data-boss="guard"]').tap();
  await expect(turn).toContainText('TURN 2');
  if (reducedMotion === 'no-preference') {
   await expect.poll(() => page.evaluate(() => window.pipPoseCount())).toBeGreaterThanOrEqual(2);
  }
  await expect(stage.locator(':scope > canvas[width="240"][height="120"]')).toHaveCount(0);
  await expect(opponent).toHaveAttribute('src', idle);
  if (reducedMotion === 'reduce') expect(await page.evaluate(() => window.pipPoseCount())).toBe(0);
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(turn).toContainText('TURN 2');
  await expect(opponent).toHaveAttribute('src', idle);
  expect(await stage.evaluate(element => element.style.backgroundImage)).toBe(backdrop);
 });
}

test('all 18 floor species retain three distinct markings across field, duel and restored poses', async ({page}) => {
 // Expose the production painters in this intercepted response only.
 await page.route('**/game.js*', async route => {
  const response = await route.fetch();
  const source = await response.text();
  const boundary = "if('serviceWorker' in navigator";
  expect(source).toContain(boundary);
  await route.fulfill({response, body: source.replace(boundary,
   'window.poseTest={newSpecies,customEnemy,counterSpriteRenderers,customEnemyArt};\n'+boundary)});
 });
 await page.goto('http://127.0.0.1:8000/');
 const result = await page.evaluate(() => {
  const {newSpecies,customEnemy,counterSpriteRenderers,customEnemyArt} = window.poseTest;
  const errors = [];
  for (const [,sprite] of newSpecies) {
   const idle = new Set(), attacks = new Set();
   for (let v=0; v<3; v++) {
    const enemy = {sprite,appearanceSeed:v<<23,x:4,y:7};
    const field = customEnemy(enemy,0);
    const still = field.toDataURL();
    idle.add(still);
    const duel = counterSpriteRenderers[sprite];
    if (field !== duel(enemy,0,false)) errors.push(sprite+' changed entering combat');
    const strike = duel(enemy,0,true).toDataURL();
    attacks.add(strike);
    if (strike === still) errors.push(sprite+' missing attack');
    enemy.x++;
    for (let frame=1; frame<12; frame++) {
     if (customEnemy(enemy,frame) !== duel(enemy,frame,false)) errors.push(sprite+' frame '+frame);
    }
    customEnemyArt.clear();
    const copy = JSON.parse(JSON.stringify(enemy));
    if (customEnemy(copy,12).toDataURL() !== still) errors.push(sprite+' lost markings');
   }
   if (idle.size !== 3 || attacks.size !== 3) errors.push(sprite+' repeated variant');
  }
  return {species:newSpecies.length,errors};
 });
 expect(result).toEqual({species:18,errors:[]});
});

for(const checkpoint of [true,false]){
 const outcome=checkpoint?'checkpoint rolls back':'entrance revival preserves';
 test(outcome+' equipment swap, repair and item stacks after a fatal trap', async ({page}) => {
  const weapon='dock-knife-1', spare='rail-hammer-1';
  await startRunEndingFixture(page,{floor:2,player:{
   rowanIntroduced:true,identityLocked:true,collapseLeft:850,hp:1,power:11,armor:2,
   achievements:['Suspiciously Competent Wandering'],
   sanctuaries:[{x:8,y:5,door:{x:6,y:5},room:{x:7,y:4,w:4,h:4},residents:[],visitedGuild:true}],
   hazards:{[5*16+4]:{x:4,y:5,kind:'plate'}},
   equipment:{weapon,armor:'raincoat-1'},gearCondition:{[weapon]:{id:weapon,value:42}},
   inventory:[
    {id:weapon,name:'Dock knife',slot:'weapon',rank:1,mods:{power:3},qty:2},
    {id:spare,name:'Rail hammer',slot:'weapon',rank:1,mods:{power:6},qty:1},
    {id:'raincoat-1',name:'Raincoat',slot:'armor',rank:1,mods:{armor:2},qty:1},
    {id:'field-kit',name:'Field repair kit',qty:2}
   ]
  }});
  const read=async()=> (await readRunEndingSave(page)).state;
  const saves=page.locator('#campaignPanel');
  const manualSlot=number=>saves.locator('#saveSlots section').filter({
   has:page.getByText('Slot '+number,{exact:true})
  });
  const storedSlots=()=>page.evaluate(key=>[1,2,3].map(number=>
   localStorage.getItem(key+'-slot-'+number)),runEndingSaveKey);
  const writeSlot=async number=>{
   await page.locator('#saveBtn').tap();
   await manualSlot(number).getByRole('button',{name:'Save',exact:true}).tap();
   await expect(saves.getByRole('status')).toHaveText('Campaign saved to slot '+number+'.');
   await saves.evaluate(dialog=>{
    window.dckCampaignDialogClosed=new Promise(resolve=>dialog.addEventListener('close',()=>resolve(true),{once:true}));
   });
   await saves.getByRole('button',{name:'Back',exact:true}).tap();
   await page.evaluate(()=>window.dckCampaignDialogClosed);
  };
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#floorTag')).toHaveText('SANCTUARY');
  const original=(await readRunEndingSave(page)).safeCheckpoint.state;
  expect(original.equipment.weapon).toBe(weapon);
  await writeSlot(1);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 02');
  const inspect=async name=>{
   await page.locator('#packBtn').tap();
   await page.locator('[data-bag-section="general"]').tap();
   await page.locator('.bag-slot[data-slot]').filter({hasText:name}).tap();
   await page.locator('#inspectAction').tap();
  };
  await inspect('Field repair kit');
  await page.locator('#fieldRepairweapon').tap();
  await inspect('Rail hammer');
  await page.locator('#modalClose').tap();
  const changed=await read();
  expect(changed.equipment.weapon).toBe(spare);
  expect(changed.power).toBe(14);
  expect(changed.gearCondition[weapon].value).toBe(72);
  expect(changed.inventory.find(i=>i.id==='field-kit').qty).toBe(1);
  await writeSlot(2);
  const manualBefore=await storedSlots();
  expect(JSON.parse(manualBefore[0]).state.equipment.weapon).toBe(weapon);
  expect(JSON.parse(manualBefore[1]).state.equipment.weapon).toBe(spare);
  expect(manualBefore[2]).toBeNull();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('heading',{name:'The dungeon claims you'})).toBeVisible();
  await page.reload({waitUntil:'domcontentloaded'});
  const choice=checkpoint?'Restart from last safe room':'Revive at entrance';
  await page.getByRole('button',{name:choice}).tap();
  const expected=checkpoint?original:changed;
  const checkRecovery=async()=>{
   await expect(page.locator('#floorTag')).toHaveText(checkpoint?'SANCTUARY':'FLOOR 02');
   expect(await storedSlots()).toEqual(manualBefore);
   const restored=await read();
   expect(restored.dead).toBe(false);
   expect(restored.hazards[5*16+4].spent??false).toBe(!checkpoint);
   for(const key of ['equipment','inventory','gearCondition','power','armor'])
    expect(restored[key],key).toEqual(expected[key]);
  };
  await checkRecovery();
  await page.reload({waitUntil:'domcontentloaded'});
  await checkRecovery();
  await page.locator('#packBtn').tap();
  await page.locator('[data-bag-section="equipped"]').tap();
  const slot=page.locator('[data-gear="weapon"]');
  await expect(slot).toContainText(checkpoint?'Dock knife':'Rail hammer');
  await slot.tap();
  await expect(page.locator('#inspectAction')).toHaveText('Unequip');
  await page.locator('#inspectAction').tap();
  expect((await read()).power).toBe(8);
  // The manual save with the opposite equipment state remains usable after recovery.
  await page.locator('#modalClose').tap();
  await page.locator('#saveBtn').tap();
  const slotToLoad=checkpoint?2:1;
  await manualSlot(slotToLoad).getByRole('button',{name:'Load',exact:true}).tap();
  await Promise.all([
   page.waitForNavigation({waitUntil:'domcontentloaded'}),
   saves.getByRole('button',{name:'Confirm',exact:true}).tap()
  ]);
  await expect(page.locator('#floorTag')).toHaveText(checkpoint?'FLOOR 02':'SANCTUARY');
  expect((await read()).equipment.weapon).toBe(checkpoint?spare:weapon);
  expect(await storedSlots()).toEqual(manualBefore);
 });
}

test('16.01 charm swaps redraw four distinct silhouettes, rotate and survive reload',async({page})=>{
 const charms=[
  ['bell-ring','Brass bell charm','bell'],
  ['storm-glass','Stormglass pendant','glass'],
  ['cold-iron','Cold iron ward','iron'],
  ['mercy-lantern','Mercy Lantern','bell']
 ];
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:850,equipment:{},
  inventory:charms.map(([id,name,look])=>({id:id+'-1',name,look,slot:'charm',rank:1,qty:1,mods:{}}))
 }});
 const canvas=page.locator('#bagCrawler'),turn=page.locator('#turnOutfit');
 const pixels=()=>canvas.evaluate(c=>c.toDataURL());
 await page.locator('#packBtn').tap();
 await page.locator('[data-bag-section="general"]').tap();
 const bare=await pixels(),fronts=new Set(),profiles=new Set();
 // Compare occupied pixels against the unequipped shirt so recolors alone cannot pass.
 const shirt=await canvas.evaluate(c=>Array.from(c.getContext('2d').getImageData(32,56,32,22).data));
 const silhouettes=new Set();
 let rear,last;
 for(const [id,name] of charms){
  await page.locator('.bag-slot[data-slot]').filter({hasText:name}).tap();
  await page.locator('#inspectAction').tap();
  await expect(page.locator('.bag-outfit dd').filter({hasText:name})).toBeVisible();
  expect((await readRunEndingSave(page)).state.equipment.charm).toBe(id+'-1');
  last=await pixels();
  expect(last).not.toBe(bare);
  fronts.add(last);
  silhouettes.add(await canvas.evaluate((c,base)=>{
   const data=c.getContext('2d').getImageData(32,56,32,22).data;
   let mask='';
   for(let i=0;i<data.length;i+=4)mask+=Number(data[i]!==base[i]||data[i+1]!==base[i+1]||data[i+2]!==base[i+2]);
   return mask;
  },shirt));
  if(process.env.DCK_VISUAL_DIR)await canvas.screenshot({path:path.join(process.env.DCK_VISUAL_DIR,id+'.png')});
  await turn.tap();profiles.add(await pixels());
  await turn.tap();rear??=await pixels();
  expect(await pixels()).toBe(rear);
  await turn.tap();expect(await pixels()).not.toBe(rear);
  await turn.tap();expect(await pixels()).toBe(last);
 }
 expect(fronts.size).toBe(4);
 expect(silhouettes.size).toBe(4);
 expect(profiles.size).toBe(4);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#packBtn').tap();
 expect(await pixels()).toBe(last);
 await page.locator('[data-bag-section="equipped"]').tap();
 await page.locator('[data-gear="charm"]').tap();
 await page.locator('#inspectAction').tap();
 expect(await pixels()).toBe(bare);
});

test('09.15 reaching Floor 2 without a boss victory keeps a legacy gold seal hidden',async({page})=>{
 const room={kind:'reward',x:6,y:5,cx:8,cy:5,dx:1,dy:0,approachX:5,approachY:5,
  opened:false,claimed:false,gear:'storm-glass-3',species:'rabbit'};
 const walls=[];
 for(let y=3;y<=7;y++)for(let x=6;x<=10;x++)walls.push([x,y]);
 await startRunEndingFixture(page,{floor:2,walls,player:{secrets:[room],guardianRecord:[],
  rewardRoomsUnlocked:false,inventory:[],pet:null,collapseLeft:820}});
 await expect(page.locator('.pad-interact')).not.toHaveAttribute('aria-label',/gold seal/);
 await page.keyboard.press('e');
 await page.reload({waitUntil:'domcontentloaded'});
 const {state}=await readRunEndingSave(page);
 expect(state.secrets[0]).toMatchObject({opened:false,claimed:false});
 expect(state.inventory).toEqual([]);
 expect(state.pet).toBeFalsy();
});

test('09.15 a guardian win reveals a legacy gold seal and stays recorded after reload',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const room={kind:'reward',x:6,y:5,cx:8,cy:5,dx:1,dy:0,approachX:5,approachY:5,
  opened:false,claimed:false,gear:'storm-glass-3',species:'rabbit'};
 const walls=[];
 for(let y=3;y<=7;y++)for(let x=6;x<=10;x++)walls.push([x,y]);
 await startRunEndingFixture(page,{floor:3,walls,player:{secrets:[room],guardianRecord:[],
  rewardRoomsUnlocked:false,collapseLeft:820,power:100,identityLocked:true,arena:{x:2,y:3,w:4,h:5,gates:[]},
  achievements:['Management Has Been Terminated','Getting stronger','Scavenger','Suspiciously Competent Wandering']},
  enemy:{name:'Test guardian',boss:true,x:4,y:5,hp:1,max:1,atk:1}});
 const interact=page.locator('.pad-interact'),read=async()=> (await readRunEndingSave(page)).state;
 await expect(interact).not.toHaveAttribute('aria-label',/gold seal/);
 await page.keyboard.press('j');
 await expect(page.locator('.duel h2')).toHaveText('Test guardian');
 await page.locator('[data-boss="punch"]').tap();
 await page.locator('#bossDone').click();
 await expect.poll(async()=> (await read()).guardianRecord).toMatchObject([{floor:3,name:'Test guardian'}]);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(interact).toHaveAttribute('aria-label','Interact: Inspect gold seal');
 await interact.tap();
 await expect.poll(async()=> (await read()).secrets[0].opened).toBe(true);
 expect((await read()).secrets[0].claimed).toBe(false);
});

test('09.15 gold seal opens a walk-in reward room with one saved claim and a trainable pet',async({page})=>{
 const walls=[];
 for(let y=3;y<=7;y++)for(let x=6;x<=10;x++)walls.push([x,y]);
 const room={kind:'reward',x:6,y:5,cx:8,cy:5,dx:1,dy:0,approachX:5,approachY:5,
  opened:false,claimed:false,gear:'storm-glass-3',species:'rabbit'};
 await startRunEndingFixture(page,{floor:2,walls,player:{secrets:[room],inventory:[],pet:null,
  collapseLeft:820,rewardRoomsUnlocked:true,achievements:['Suspiciously Competent Wandering']}});
 const interact=page.locator('.pad-interact'),read=async()=> (await readRunEndingSave(page)).state;
 await expect(interact.locator('small')).toHaveText('Inspect');
 await interact.tap();
 await expect.poll(async()=> (await read()).secrets[0].opened).toBe(true);
 await expect(interact.locator('small')).not.toHaveText('Claim');
 await page.keyboard.down('ArrowRight');
 try{await expect(interact.locator('small')).toHaveText('Claim')}
 finally{await page.keyboard.up('ArrowRight')}
 await interact.tap();
 await expect(page.locator('#modalBody')).toContainText('Stormglass pendant');
 await page.locator('#rewardLater').tap();
 await page.reload({waitUntil:'domcontentloaded'});
 await interact.tap();
 await page.locator('#rewardAdopt').tap();
 const check=async()=>{
  const s=await read();
  expect(s.secrets[0].claimed).toBe(true);
  expect(s.inventory.filter(i=>i.id===room.gear)).toMatchObject([{qty:1,rank:3,slot:'charm'}]);
  expect(s.pet).toMatchObject({level:1,wins:0,species:'rabbit',crawler:true,rewardPet:true});
  await expect(interact.locator('small')).not.toHaveText('Claim');
 };
 await check();
 await page.reload({waitUntil:'domcontentloaded'});
 await check();
 await page.locator('.bottom-tabs [data-tab="companions"]').tap();
 await expect(page.locator('#trainRewardPet')).toBeDisabled();
 await expect(page.locator('#companionBody')).toContainText('0 / 5 victories');
});

test('20.09 training spends five victories once, grows the pet and raises its combat assist',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:820,retreatGrace:120,
  pet:{species:'dog',crawler:true,rewardPet:true,level:1,wins:5,hp:30}},
  enemy:{name:'Training sentry',hp:150,max:150,atk:1,cool:0}});
 const tab=page.locator('.bottom-tabs [data-tab="companions"]'),body=page.locator('#companionBody');
 const size=()=>body.locator('canvas').first().evaluate(c=>{
  const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  return pixels.filter((value,i)=>i%4===3&&value>0).length;
 });
 await tab.tap();
 await expect(body).toContainText('strike assist +2');
 const before=await size();
 await page.locator('#trainRewardPet').tap();
 await expect(body).toContainText('Level 2');
 await expect(body).toContainText('strike assist +3');
 expect(await size()).toBeGreaterThan(before);
 await expect(page.locator('#trainRewardPet')).toBeDisabled();
 await page.reload({waitUntil:'domcontentloaded'});
 expect((await readRunEndingSave(page)).state.pet).toMatchObject({level:2,wins:5,hp:36});
 await page.keyboard.press('Space');
 await expect(page.locator('.duel-companion')).toBeVisible();
 await expect(page.locator('.duel')).toContainText('36/36 HP · Attack 3');
 await page.locator('[data-boss="punch"]').tap();
 await expect(page.locator('#modalBody')).toContainText('Lost terrier strikes for 3.',{timeout:10000});
});

for(const reducedMotion of ['no-preference','reduce']){
 test('20.05 companion trail renders through a corridor reversal with '+reducedMotion+' motion',async({page})=>{
  await page.emulateMedia({reducedMotion});
  await page.clock.install();
  await page.addInitScript(()=>{
   const prototype=CanvasRenderingContext2D.prototype;
   const translate=prototype.translate;
   const fillRect=prototype.fillRect;
   const offsets=new WeakMap();
   window.dckRabbitFrames=[];
   prototype.translate=function(x,y){
    if(this.canvas.id==='game')offsets.set(this,{x,y});
    return translate.call(this,x,y);
   };
   prototype.fillRect=function(x,y,width,height){
    if(this.canvas.id==='game'&&x<0&&y===-2&&width===3&&height===3&&this.fillStyle==='#e4cfaa'){
     window.dckRabbitFrames.push({...offsets.get(this),paw:x});
    }
    return fillRect.call(this,x,y,width,height);
   };
  });
  const walls=[];
  for(let x=3;x<=12;x++)walls.push([x,4],[x,6]);
  await startRunEndingFixture(page,{floor:2,walls,player:{collapseLeft:820,retreatGrace:120,facing:'right',
   pet:{species:'rabbit',crawler:true,rewardPet:true,level:1,wins:0,hp:30,
    trail:{x:4,y:5,floor:2,hall:null,scene:'2/mine/field/main'}}}});
  const frames=()=>page.evaluate(()=>window.dckRabbitFrames);
  await expect.poll(async()=> (await frames()).at(-1)).toMatchObject({x:144,y:184,paw:-5});
  await page.evaluate(()=>{window.dckRabbitFrames=[]});
  const drive=async key=>{
   // The rabbit crosses the crawler's old tile first when reversing.
   // Complete three single steps so the net motion follows the new direction.
   for(let i=0;i<3;i++){
    await page.keyboard.press(key);
    await page.clock.runFor(350);
   }
  };
  await drive('ArrowRight');
  const forward=await frames();
  expect(new Set(forward.map(frame=>frame.x)).size).toBeGreaterThan(4);
  expect(forward.at(-1).x).toBeGreaterThan(forward[0].x);
  await page.evaluate(()=>{window.dckRabbitFrames=[]});
  await drive('ArrowLeft');
  const reverse=await frames();
  expect(new Set(reverse.map(frame=>frame.x)).size).toBeGreaterThan(4);
  expect(reverse.at(-1).x).toBeLessThan(reverse[0].x);
  expect([...forward,...reverse].every(frame=>frame.y>=181&&frame.y<=184)).toBe(true);
  const paws=new Set([...forward,...reverse].map(frame=>frame.paw));
  if(reducedMotion==='reduce')expect([...paws]).toEqual([-5]);
  else expect(paws.size).toBeGreaterThan(2);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const trail=(await readRunEndingSave(page)).state.pet.trail;
  expect(trail).toMatchObject({floor:2,y:5,scene:'2/mine/field/main'});
  await page.reload({waitUntil:'domcontentloaded'});
  await expect.poll(async()=> (await frames()).at(-1)).toMatchObject({x:trail.x*32+16,y:184,paw:-5});
 });
}

test('20.06 recruited crawlers follow the pet around a right-angle turn and reconstruct their trail after reload',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.install();
 await page.addInitScript(()=>{
  const canvas=CanvasRenderingContext2D.prototype;
  const translate=canvas.translate;
  const fillRect=canvas.fillRect;
  const offsets=new WeakMap();
  window.dckFollowerFrames=[];
  canvas.translate=function(x,y){
   if(this.canvas.id==='game')offsets.set(this,{x,y});
   return translate.call(this,x,y);
  };
  canvas.fillRect=function(x,y,width,height){
   if(this.canvas.id==='game'&&x===-9&&y===-2&&width===18&&height===3){
    window.dckFollowerFrames.push(offsets.get(this));
   }
   return fillRect.call(this,x,y,width,height);
  };
 });
 const allies=['Mira','Tess'].map((name,i)=>({id:'test-'+i,profile:{name,level:2,race:'Human',gender:'Nonbinary',
  skin:2,hair:'Crop',shirt:'Tunic',shirtColor:i?'#983c48':'#397772',pants:'Trousers',shoes:'Boots',gear:{}},
  hp:41,maxHp:41,level:2,loyalty:75,role:'Striker',wins:0}));
 // Keep this trail fixture clear of Floor 2's roaming camp grubs and tidal crossings.
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:820,retreatGrace:120,facing:'right',
  worksiteFloor:2,worksites:[],relay:{floor:2,x:2,y:2,camp:{x:2,y:3},water:[],used:true},
  achievements:['Suspiciously Competent Wandering'],crawlerAllies:allies,
  pet:{species:'rabbit',crawler:true,rewardPet:true,level:1,wins:0,hp:30}}});
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 const last=()=>page.evaluate(()=>window.dckFollowerFrames.slice(-2));
 const trace=()=>page.evaluate(()=>window.dckFollowerFrames);
 const clear=()=>page.evaluate(()=>{window.dckFollowerFrames=[]});
 const tap=async key=>{await page.keyboard.press(key);await page.clock.runFor(350)};
 const position=(x,y)=>({x:x*32+16,y:y*32+27});
 const expectFollowers=async(a,b)=>expect.poll(async()=>{
  return (await last()).map(frame=>({x:Math.round(frame.x),y:Math.round(frame.y)}));
 }).toEqual(expect.arrayContaining([a,b]));
 for(let i=0;i<3;i++)await tap('ArrowRight');
 await expectFollowers(position(6,5),position(5,5));
 await clear();
 await tap('ArrowDown');
 await expectFollowers(position(7,5),position(6,5));
 await tap('ArrowDown');
 await expectFollowers(position(8,5),position(7,5));
 await tap('ArrowDown');
 await expectFollowers(position(8,6),position(8,5));
 const moving=await trace();
 expect(moving.some(({x,y})=>x===position(8,5).x&&y>position(8,5).y&&y<position(8,6).y)).toBe(true);
 expect(moving.every(({x,y})=>y===position(8,5).y||x===position(8,5).x)).toBe(true);
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 expect((await readRunEndingSave(page)).state).toMatchObject({x:8,y:8});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.clock.runFor(350);
 expect(await trace()).toHaveLength(0);
 for(let i=0;i<3;i++)await tap('ArrowDown');
 await expectFollowers(position(8,9),position(8,8));
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 const {state}=await readRunEndingSave(page);
 expect(state).toMatchObject({x:8,y:11});
 expect(state.crawlerAllies.map(a=>a.profile.name)).toEqual(['Mira','Tess']);
});

test('09.15 claiming rare gear keeps the current pet and cannot offer a replacement',async({page})=>{
 const pet={species:'cat',name:'Moss',level:4,wins:18,crawler:true,hp:40};
 await startRunEndingFixture(page,{floor:3,player:{collapseLeft:800,pet,inventory:[],
  secrets:[{kind:'reward',x:3,y:5,cx:5,cy:5,dx:1,dy:0,opened:true,claimed:false,gear:'echo-mail-3',species:'dog'}]}});
 await page.locator('.pad-interact').tap();
 await expect(page.locator('#rewardTake')).toBeVisible();
 await expect(page.locator('#rewardAdopt')).toHaveCount(0);
 await page.locator('#rewardTake').tap();
 await page.reload({waitUntil:'domcontentloaded'});
 const s=(await readRunEndingSave(page)).state;
 expect(s.pet).toMatchObject(pet);
 expect(s.inventory).toMatchObject([{id:'echo-mail-3',qty:1}]);
});

test('09.15 an unoccupied reward room gives its rare item without spawning a pet',async({page})=>{
 await startRunEndingFixture(page,{floor:8,player:{collapseLeft:800,pet:null,inventory:[],
  secrets:[{kind:'reward',x:3,y:5,cx:5,cy:5,dx:1,dy:0,opened:true,claimed:false,gear:'rail-hammer-4',species:null}]}});
 await page.locator('.pad-interact').tap();
 await expect(page.locator('#rewardTake')).toBeVisible();
 await expect(page.locator('#rewardAdopt')).toHaveCount(0);
 await page.locator('#rewardTake').evaluate(b=>{b.click();b.click()});
 const s=(await readRunEndingSave(page)).state;
 expect(s.pet).toBeFalsy();
 expect(s.inventory).toMatchObject([{id:'rail-hammer-4',rank:4,qty:1}]);
});

test('Back from nested loot inspection returns to the reveal then boxes without duplicating gear',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:850,inventory:[{id:'box-Legendary',name:'Legendary loot box',qty:2}],equipment:{}}});
 await page.locator('#packBtn').tap();
 await page.locator('[data-bag-section="boxes"]').tap();
 await page.locator('.bag-slot[data-slot]').filter({hasText:'Legendary loot box'}).tap();
 await page.getByRole('button',{name:'Open',exact:true}).evaluate(button=>{
  const random=Math.random;Math.random=()=>.07;
  try{button.click()}finally{Math.random=random}
 });
 const gear=(await readRunEndingSave(page)).state.inventory.filter(i=>i.slot);
 expect(gear).toMatchObject([{qty:1}]);
 await page.locator('#inspectReward').tap();
 await page.locator('#inspectBack').tap();
 await expect(page.locator('#rewardComparison')).toBeVisible();
 await page.locator('#modalClose').tap();
 await expect(page.locator('.bag-layout[data-section="boxes"]')).toBeVisible();
 await page.locator('#modalClose').tap();
 await expect(page.locator('#modal')).toBeHidden();
 await page.reload({waitUntil:'domcontentloaded'});
 const {state}=await readRunEndingSave(page);
 expect(state.inventory.filter(i=>i.slot)).toEqual(gear);
 expect(state.inventory.find(i=>i.id==='box-Legendary').qty).toBe(1);
 expect(state.equipment.weapon).toBeUndefined();
});

test('06.15 group dialogue tail follows the speaking target in portrait and landscape',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,identityLocked:true,retreatGrace:120,hp:400,maxHp:400},
  enemy:{name:'Tunnel goblin',sprite:'goblin',hp:600,max:600,atk:1},
  extraEntities:[{type:'enemy',name:'Sewer rat',sprite:'sewer-rat',x:7,y:6,alive:true,hp:600,max:600,atk:1,armor:0,xp:1,rosterVersion:2,balanceVersion:1}]});
 await page.keyboard.press('j');
 const title=page.locator('.duel h2');
 await expect(title).toHaveText(/^(Tunnel goblin|Sewer rat)$/);
 await expect(page.locator('.duel-stage')).toHaveClass(/group-battle/);
 if((await title.textContent())==='Sewer rat'){
  await page.getByRole('button',{name:'Target Tunnel goblin',exact:true}).tap();
 }
 await expect(title).toHaveText('Tunnel goblin');
 const bubble=page.locator('.mob-overhead-speech');
 await expect(bubble).toContainText('easy shift');
 const tailOnSpeaker=()=>page.evaluate(()=>{
  const bubble=document.querySelector('.mob-overhead-speech');
  const sprite=document.querySelector('.fighter.opponent img').getBoundingClientRect();
  const tail=bubble.getBoundingClientRect().left+bubble.clientLeft+parseFloat(getComputedStyle(bubble,'::after').left);
  return Math.abs(tail-(sprite.left+sprite.right)/2)<1;
 });
 await expect.poll(tailOnSpeaker).toBe(true);
 await page.getByRole('button',{name:'Target Sewer rat',exact:true}).tap();
 await expect(title).toHaveText('Sewer rat');
 await expect(bubble).toContainText('cheese');
 await expect.poll(tailOnSpeaker).toBe(true);
 await page.setViewportSize({width:844,height:390});
 await expect.poll(tailOnSpeaker).toBe(true);
 await expect(page.locator('.enemy-intent')).toBeVisible();
 await page.locator('[data-boss="retreat"]').tap();
 await expect(bubble).toHaveCount(0);
});

test('06.15 group dialogue leaves enemy HP badges and combat controls visible',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.install();
 await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,identityLocked:true,retreatGrace:120,hp:400,maxHp:400},
  enemy:{name:'Tunnel goblin',sprite:'goblin',hp:600,max:600,atk:1},
  extraEntities:[
   {type:'enemy',name:'Sewer rat',sprite:'sewer-rat',x:7,y:6,alive:true,hp:600,max:600,atk:1,armor:0,xp:1,rosterVersion:2,balanceVersion:1},
   {type:'enemy',name:'Tunnel shaman',sprite:'shaman',x:6,y:7,alive:true,hp:600,max:600,atk:1,armor:0,xp:1,rosterVersion:2,balanceVersion:1}
  ]});
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('j');
 const title=page.locator('.duel h2');
 const bubble=page.locator('.mob-overhead-speech');
 await expect(page.locator('.duel-extra-enemy')).toHaveCount(2);
 for(const name of ['Tunnel goblin','Sewer rat','Tunnel shaman']){
  if((await title.textContent())!==name)await page.getByRole('button',{name:'Target '+name,exact:true}).tap();
  await expect(title).toHaveText(name);
  await expect(bubble).toBeVisible();
  for(const [width,height] of [[320,568],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   await expect.poll(()=>bubble.evaluate(node=>{
    const b=node.getBoundingClientRect();
    return [...document.querySelectorAll('.extra-enemy-hp,.duel-command,.enemy-intent')].filter(control=>{
     const c=control.getBoundingClientRect();
     return b.left<c.right&&b.right>c.left&&b.top<c.bottom&&b.bottom>c.top;
    }).map(control=>control.textContent);
   })).toEqual([]);
  }
 }
});

for(const lethal of [false,true]){
 test('06.15 a '+(lethal?'lethal':'nonlethal')+' critical hit does not give the reaction to another creature',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.install();
  await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,identityLocked:true,retreatGrace:120,hp:400,maxHp:400},
   enemy:{name:'Tunnel goblin',sprite:'goblin',hp:lethal?1:600,max:600,atk:1},
   extraEntities:[{type:'enemy',name:'Sewer rat',sprite:'sewer-rat',x:7,y:6,alive:true,hp:600,max:600,atk:1,armor:0,xp:1,rosterVersion:2,balanceVersion:1}]});
  await page.keyboard.press('j');
  const title=page.locator('.duel h2'),bubble=page.locator('.mob-overhead-speech');
  const turn=page.locator('.duel small').first();
  const target=name=>page.getByRole('button',{name:'Target '+name,exact:true});
  await expect(title).toHaveText(/^(Tunnel goblin|Sewer rat)$/);
  if((await title.textContent())==='Sewer rat')await target('Tunnel goblin').tap();
  const kick=page.locator('[data-boss="kick"]');
  await expect(kick).toContainText('CRIT ×1.5');
  await kick.tap();
  await expect(turn).toContainText('TURN 2');
  await expect(page.locator('.duel')).toContainText('Critical ×1.5');
  if(lethal){
   await expect(page.locator('.duel')).toContainText('Tunnel goblin falls');
  }else{
   await expect(bubble).toContainText('Who told you about that spot?');
   await target('Sewer rat').tap();
  }
  await expect(title).toHaveText('Sewer rat');
  await expect(bubble).toHaveCount(0,{timeout:700});
  await expect(page.locator('.enemy-intent')).toContainText('NEXT ENEMY MOVE');
  if(!lethal){
   await page.clock.runFor(4700);
   await target('Tunnel goblin').tap();
   await expect(title).toHaveText('Tunnel goblin');
   await expect(bubble).toHaveCount(0);
   await expect(turn).toContainText('TURN 2');
  }
 });
}

test('06.15 retargeting during one turn does not restart a creature’s line',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.install();
 await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,identityLocked:true,retreatGrace:120,hp:400,maxHp:400},
  enemy:{name:'Tunnel goblin',sprite:'goblin',hp:600,max:600,atk:1},
  extraEntities:[{type:'enemy',name:'Sewer rat',sprite:'sewer-rat',x:7,y:6,alive:true,hp:600,max:600,atk:1,armor:0,xp:1,rosterVersion:2,balanceVersion:1}]});
 await page.keyboard.press('j');
 const title=page.locator('.duel h2');
 const bubble=page.locator('.mob-overhead-speech');
 const target=name=>page.getByRole('button',{name:'Target '+name,exact:true});
 await expect(title).toHaveText(/^(Tunnel goblin|Sewer rat)$/);
 if((await title.textContent())==='Sewer rat')await target('Tunnel goblin').tap();
 await expect(bubble).toContainText('easy shift');
 await page.clock.runFor(2500);
 await target('Sewer rat').tap();
 await expect(bubble).toContainText('cheese');
 await target('Tunnel goblin').tap();
 await expect(bubble).toContainText('easy shift');
 await page.clock.runFor(1800);
 await expect(bubble).toHaveCount(0,{timeout:700});
 await target('Sewer rat').tap();
 await target('Tunnel goblin').tap();
 await expect(title).toHaveText('Tunnel goblin');
 await expect(bubble).toHaveCount(0);
 await expect(page.locator('.duel small').first()).toContainText('TURN 1');
 await expect(page.locator('.enemy-intent')).toBeVisible();
});

test('06.15 opening mob dialogue expires once across combat menu changes',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.install();
 await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,identityLocked:true,retreatGrace:120,
  specialization:'Ranger',hp:400,maxHp:400},enemy:{name:'Tunnel goblin',sprite:'goblin',hp:600,max:600,atk:1}});
 await page.keyboard.press('j');
 const bubble=page.locator('.mob-overhead-speech');
 const spells=page.locator('[data-boss="spells"]');
 const back=page.locator('[data-boss="back"]');
 await expect(bubble).toContainText('easy shift');
 await page.clock.runFor(2000);
 await spells.tap();
 await expect(bubble).toContainText('easy shift');
 await page.clock.runFor(2200);
 await expect(bubble).toHaveCount(0,{timeout:700});
 await back.tap();
 await expect(bubble).toHaveCount(0);
 await spells.tap();
 await expect(bubble).toHaveCount(0);
 await expect(page.locator('.duel small').first()).toContainText('TURN 1');
 await expect(page.locator('.enemy-intent')).toBeVisible();
});

test('05.14 and 05.15 committed moves spend Strength, exploit weaknesses and replenish both pools',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await startRunEndingFixture(page,{floor:6,player:{collapseLeft:850,hp:400,maxHp:400,power:8,armor:15,
  identityLocked:true,mp:6,maxMp:35,spellLoadout:['bell'],equipment:{},retreatGrace:120},
  enemy:{name:'Tunnel goblin',sprite:'goblin',hp:600,max:600,atk:1}});
 await page.keyboard.press('j');
 const move=id=>page.locator('[data-boss="'+id+'"]');
 const turn=page.locator('.duel small').first();
 const use=async(id,n)=>{await move(id).tap();await expect(turn).toContainText('TURN '+n)};
 await expect(move('kick')).toContainText('24 STR · CRIT ×1.5');
 await expect(move('punch')).not.toContainText('CRIT');
 await expect(page.locator('.duel-stage .mob-overhead-speech')).toContainText('easy shift');
 await expect(page.locator('.boss-speech:not(.enemy-intent)')).toHaveCount(0);
 await expect(page.locator('.enemy-intent')).toContainText('NEXT ENEMY MOVE');
 await use('kick',2);
 await expect(page.locator('.duel')).toContainText('Critical ×1.5');
 await expect(page.locator('.combat-pools')).toContainText('Strength 76/100');
 await use('stomp',3);await use('stomp',4);
 await expect(move('kick')).toBeDisabled();
 await expect(move('punch')).toBeEnabled();
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.combat-pools')).toContainText('Strength 12/100');
 await use('guard',5);
 await expect(page.locator('.combat-pools')).toContainText('Strength 57/100');
 await move('spells').tap();await use('bell',6);
 await expect(page.locator('.combat-pools')).toContainText('Mana 0/35');
 await move('spells').tap();await expect(move('bell')).toBeDisabled();
 await move('back').tap();await use('focus',7);
 await expect(page.locator('.combat-pools')).toContainText('Mana 7/35');
 await expect(page.locator('.combat-pools')).toContainText('Strength 77/100');
});

test('03.07 intact scenery blocks walking until it breaks',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:850,breakables:[
  {x:6,y:5,kind:'crate',solid:true,broken:false,hp:1,maxHp:1}
 ]}});
 const coords=page.locator('#coords');
 await expect(coords).toHaveText('X: 05 / Y: 05');
 await page.keyboard.down('ArrowRight');
 await page.waitForTimeout(450);
 await page.keyboard.up('ArrowRight');
 await expect(coords).toHaveText('X: 05 / Y: 05');
 await page.keyboard.press('j');
 await expect.poll(async()=> (await readRunEndingSave(page)).state.breakables[0].broken).toBe(true);
 await page.keyboard.press('ArrowRight');
 await expect(coords).toHaveText('X: 06 / Y: 05');
});

async function clickWithFailedCampaignSave(button){
 await button.evaluate((element,key)=>{
  const setItem=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===key)throw new DOMException('Test quota failure','QuotaExceededError');
   return setItem.call(this,k,v);
  };
  try{element.click()}finally{Storage.prototype.setItem=setItem}
 },runEndingSaveKey);
}

test('09.15 a failed save leaves the reward-room claim open for one durable retry',async({page})=>{
 const room={kind:'reward',x:3,y:5,cx:5,cy:5,dx:1,dy:0,opened:true,claimed:false,gear:'echo-mail-3',species:'dog'};
 await startRunEndingFixture(page,{floor:3,player:{collapseLeft:800,pet:null,inventory:[],secrets:[room]}});
 const read=async()=> (await readRunEndingSave(page)).state;
 await page.locator('.pad-interact').tap();
 const adopt=page.locator('#rewardAdopt');
 await expect(adopt).toBeVisible();
 await clickWithFailedCampaignSave(adopt);
 await expect(page.locator('#toast')).toContainText('Save failed. Reward room still available.');
 await expect(adopt).toBeVisible();
 const before=await read();
 expect(before.secrets[0].claimed).toBe(false);
 expect(before.inventory.filter(item=>item.id===room.gear)).toHaveLength(0);
 expect(before.pet).toBeFalsy();
 await adopt.tap();
 await expect(page.locator('#modal')).toBeHidden();
 await page.reload({waitUntil:'domcontentloaded'});
 const after=await read();
 expect(after.secrets[0].claimed).toBe(true);
 expect(after.inventory.filter(item=>item.id===room.gear)).toMatchObject([{qty:1,rank:3}]);
 expect(after.pet).toMatchObject({species:'dog',level:1,wins:0});
 await expect(page.locator('.pad-interact small')).not.toHaveText('Claim');
});

test('20.09 a failed lesson save keeps the offer and persists exactly one level after retry',async({page})=>{
 await startRunEndingFixture(page,{floor:2,player:{collapseLeft:820,
  pet:{species:'dog',crawler:true,rewardPet:true,level:1,wins:5,hp:18}}});
 const tab=page.locator('.bottom-tabs [data-tab="companions"]');
 const body=page.locator('#companionBody'),train=page.locator('#trainRewardPet');
 const read=async()=> (await readRunEndingSave(page)).state.pet;
 await tab.tap();
 await expect(train).toBeEnabled();
 await clickWithFailedCampaignSave(train);
 await expect(page.locator('#toast')).toContainText('Save failed. Training is still available.');
 await expect(body).toContainText('Crawler · Level 1');
 await expect(body).toContainText('strike assist +2');
 await expect(train).toBeEnabled();
 expect(await read()).toMatchObject({level:1,wins:5,hp:18});
 await train.tap();
 await expect(body).toContainText('Crawler · Level 2');
 await expect(train).toBeDisabled();
 await page.reload({waitUntil:'domcontentloaded'});
 expect(await read()).toMatchObject({level:2,wins:5,hp:24});
 await tab.tap();
 await expect(body).toContainText('strike assist +3');
 await expect(train).toBeDisabled();
});


// Browser-level counterpart to the gameplay team's function tests in #287.
// The write interceptor is scoped to the campaign key and is always restored.
for (const failureMode of ['every campaign write', 'destination floor 2 snapshots only']) {
 test('stairs keep floor and rewards atomic when '+failureMode+' fail, then retry once', async ({page}) => {
  test.setTimeout(120_000);
  await startRunEndingFixture(page, {
   floor: 1,
   stairs: true,
   player: {
    rowanIntroduced: true, guildTrained: true, identityLocked: true,
    collapseLeft: 299, retreatGrace: 120, achievements: [],
    inventory: [], equipment: {},
    pet: {name: 'Fern', species: 'dog', crawler: true, rewardPet: true, level: 2, wins: 10, hp: 36}
   }
  });
  const key = runEndingSaveKey;
  const initial = await readRunEndingSave(page);
  expect(initial.state.floor).toBe(1);
  expect(initial.state.achievements).not.toContain('Elevator Out of Service');
  expect(initial.state.pet).toMatchObject({name: 'Fern', level: 2, wins: 10, hp: 36});

  await page.evaluate(({key, mode}) => {
   const original = Storage.prototype.setItem;
   window.__dckStairOriginalSetItem = original;
   Storage.prototype.setItem = function(k, value) {
    if (k === key) {
     const snapshot = JSON.parse(value);
     if (mode === 'every campaign write' || snapshot.state?.floor === 2) {
      throw new DOMException('Injected campaign write failure', 'QuotaExceededError');
     }
    }
    return original.call(this, k, value);
   };
  }, {key, mode: failureMode});

  try {
   await page.getByRole('button', {name: 'Interact: Descend'}).tap();
   const failedSnapshot = await readRunEndingSave(page);
   // Soft assertions collect both the in-memory UI transition and durable
   // snapshot/reward regressions in one run before storage is restored.
   expect.soft(page.locator('#floorTag')).toHaveText('FLOOR 01');
   expect.soft(failedSnapshot.state.floor).toBe(1);
   expect.soft(failedSnapshot.state.campaignObjectives?.[1]?.cleared).not.toBe(true);
   expect.soft(failedSnapshot.state.achievements).not.toContain('Elevator Out of Service');
   expect.soft(failedSnapshot.state.inventory.filter(item => item.id === 'box-silver')).toHaveLength(0);
   expect.soft(failedSnapshot.state.pet).toMatchObject({name: 'Fern', level: 2, wins: 10, hp: 36});
  } finally {
   await page.evaluate(() => {
    if (window.__dckStairOriginalSetItem) {
     Storage.prototype.setItem = window.__dckStairOriginalSetItem;
     delete window.__dckStairOriginalSetItem;
    }
   });
  }

  // Recover from the durable prior snapshot without reseeding. Retry twice
  // in the same input turn to exercise duplicate transition/reward protection.
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('#floorTag')).toHaveText('FLOOR 01');
  const descend = page.getByRole('button', {name: 'Interact: Descend'});
  await expect(descend).toBeVisible();
  await descend.evaluate(button => { button.click(); button.click(); });
  await expect.poll(async () => (await readRunEndingSave(page)).state.floor).toBe(2);
  await page.reload({waitUntil: 'domcontentloaded'});
  const finalSave = await readRunEndingSave(page);
  expect(finalSave.state.floor).toBe(2);
  expect(finalSave.state.achievements.filter(name => name === 'Elevator Out of Service')).toHaveLength(1);
  expect(finalSave.state.inventory.filter(item => item.id === 'box-silver').reduce((sum, item) => sum + item.qty, 0)).toBe(1);
  expect(finalSave.state.campaignObjectives?.[1]?.cleared).toBe(true);
  expect(finalSave.state.pet).toMatchObject({name: 'Fern', level: 2, wins: 10, hp: 36});
 });
}
