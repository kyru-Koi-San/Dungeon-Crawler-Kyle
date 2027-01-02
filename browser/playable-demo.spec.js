const {test,expect}=require('@playwright/test');

test('mobile web app installs its offline shell and relaunches without network',async({page,context})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8000/');
 await expect(page.locator('#creator')).toBeVisible();
 await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href','manifest.webmanifest');
 const manifest=await page.evaluate(async()=>{
  const response=await fetch('./manifest.webmanifest');
  return response.json();
 });
 expect(manifest.name).toBe('Dungeon Crawler Kyle');
 expect(manifest.display).toBe('standalone');
 expect(manifest.start_url).toBe('./');
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,{timeout:15000});
 const cached=await page.evaluate(async()=>{
  const keys=await caches.keys();
  const shell=keys.find(key=>key.startsWith('dck-shell-'));
  if(!shell)return {shell:null,files:[]};
  const cache=await caches.open(shell);
  return {shell,files:(await cache.keys()).map(request=>new URL(request.url).pathname)};
 });
 expect(cached.shell).toBeTruthy();
 expect(cached.files.some(path=>path.endsWith('/index.html'))).toBe(true);
 expect(cached.files.some(path=>path.endsWith('/game.js'))).toBe(true);
 await context.setOffline(true);
 await page.reload();
 await expect(page.locator('#creator')).toBeVisible();
 await expect(page.locator('#game')).toBeAttached();
 expect(errors).toEqual([]);
});

test('mobile campaign resumes the saved Seattle surface after reload',async({page})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8000/');
 await expect(page.locator('#creator')).toBeVisible();
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await expect(page.locator('#modal')).toBeHidden();
 const saved=await page.evaluate(()=>{
  const raw=localStorage.getItem('dck-final-save-v1');
  return raw?JSON.parse(raw):null;
 });
 expect(saved?.state?.chapter).toBe('surface');
 expect(saved?.state?.floor).toBe(1);
 expect(saved?.tiles?.length).toBeGreaterThan(0);
 await page.reload();
 await expect(page.locator('#creator')).toHaveCount(0);
 await expect(page.locator('#floorTag')).toHaveText('SURFACE');
 const restoredState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state);
 expect(restoredState.chapter).toBe('surface');
 await expect(page.locator('#game')).toBeVisible();
 const resumed=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 expect(resumed.state.chapter).toBe('surface');
 expect(resumed.state.floor).toBe(1);
 expect(resumed.state.x).toBe(saved.state.x);
 expect(resumed.state.y).toBe(saved.state.y);
 expect(resumed.state.inventory).toEqual(saved.state.inventory);
 expect(errors).toEqual([]);
});


test('mobile campaign completes the real guild induction and resumes on floor one',async({page})=>{
 test.setTimeout(120000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8000/');
 await expect(page.locator('#creator')).toBeVisible();
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await expect(page.locator('#modal')).toBeHidden();

 const moveToY=async(target,chapter)=>{
  for(let y=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.y);y<target;y++){
   await page.keyboard.press('ArrowDown');
   await page.waitForFunction(({expected,chapter})=>{
    const raw=localStorage.getItem('dck-final-save-v1');
    if(!raw)return false;
    const s=JSON.parse(raw).state;
    return s.chapter===chapter&&s.y>=expected;
   },{expected:y+1,chapter},{timeout:5000});
  }
 };
 await moveToY(22,'surface');
 await expect(page.locator('#modal')).toBeVisible();
 await page.locator('#surfaceEnter').click();
 await moveToY(39,'descent');
 await expect(page.locator('#modal')).toBeHidden();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.hall!==null);

 // Rowan greets crawlers who approach the center of the guild room.
 await page.keyboard.press('ArrowUp');
 await expect(page.locator('#modal')).toBeVisible({timeout:10000});
 const dialogueTag=page.locator('#modalBody .conversation-head small').first();
 await expect(page.locator('#modalBody .conversation-head h2')).toHaveText('Guild Master Rowan');
 for(let i=0;i<3;i++){
  await expect(dialogueTag).toContainText('THE SURVIVOR');
  await page.locator('#modalBody [data-conversation="0"]').click();
 }
 await expect(dialogueTag).toContainText('INDUCTION');
 for(let i=0;i<4;i++)await page.locator('#modalBody [data-conversation="0"]').click();
 await expect(page.locator('#modal')).toBeHidden();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.guildTrained===true);

 // The crawler is still one tile north of the south exit after approaching Rowan.
 // Step onto the exit tile to leave the sanctuary and enter Floor 1.
 await page.keyboard.press('ArrowDown');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.hall?.y===7,{timeout:5000});
 await page.keyboard.press('ArrowDown');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.chapter==='mine',{timeout:10000});
 const floorOne=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 expect(floorOne.state.chapter).toBe('mine');
 expect(floorOne.state.floor).toBe(1);
 expect(floorOne.state.hall).toBeNull();
 await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.x!==12,{timeout:5000});
 const progressed=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 await page.reload();
 await expect(page.locator('#creator')).toHaveCount(0);
 const resumed=await page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')));
 expect(resumed.state.chapter).toBe('mine');
 expect(resumed.state.floor).toBe(1);
 expect(resumed.state.x).toBe(progressed.state.x);
 expect(resumed.state.y).toBe(progressed.state.y);
 expect(errors).toEqual([]);
});

test('mobile touch-event joystick moves the crawler',async({page})=>{
 test.setTimeout(30000);
 await page.goto('http://127.0.0.1:8000/');
 await expect(page.locator('#creator')).toBeVisible();
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await expect(page.locator('#modal')).toBeHidden();
 const joystick=page.locator('#joystick');
 await expect(joystick).toBeVisible();
 const moved=await page.evaluate(async()=>{
  const el=document.querySelector('#joystick');
  const rect=el.getBoundingClientRect();
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const directions=[[36,0],[-36,0],[0,36],[0,-36]];
  const read=()=>{const s=JSON.parse(localStorage.getItem('dck-final-save-v1')).state;return {x:s.x,y:s.y}};
  const initial=read();
  for(let index=0;index<directions.length;index++){
   const [dx,dy]=directions[index],id=71+index;
   const touch=(x,y)=>new Touch({identifier:id,target:el,clientX:x,clientY:y,screenX:x,screenY:y});
   const start=touch(cx,cy),move=touch(cx+dx,cy+dy);
   el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[start],changedTouches:[start]}));
   el.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[move],changedTouches:[move]}));
   await new Promise(resolve=>setTimeout(resolve,900));
   const current=read();
   el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[move]}));
   if(current.x!==initial.x||current.y!==initial.y)return {initial,current,direction:index};
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  return {initial,current:read(),direction:null};
 });
 expect(moved.direction).not.toBeNull();
 expect(moved.current).not.toEqual(moved.initial);
});
