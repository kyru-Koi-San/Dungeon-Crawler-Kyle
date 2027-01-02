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
