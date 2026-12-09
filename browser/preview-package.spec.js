const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
async function serve(root){
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(p==='/'?'/index.html':p));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,bytes)=>{if(err){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes)});
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})};
}
test('packaged preview starts, remains isolated from existing saves and reloads offline',async({page,context})=>{
 test.setTimeout(90000);
 const root=process.env.DCK_PREVIEW_ROOT;expect(root,'package the candidate before the browser check').toBeTruthy();
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'preview-build.json'),'utf8'));
 const production=await serve(path.resolve(root)),preview=await serve(path.resolve(root));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(production.url);
  await page.evaluate(async()=>{localStorage.setItem('dck-preview-isolation-probe','existing game');await caches.open('dck-preview-isolation-probe')});
  await page.goto(preview.url);
  await expect(page.locator('.brand small')).toContainText(manifest.version);
  expect(await page.evaluate(()=>localStorage.getItem('dck-preview-isolation-probe'))).toBeNull();
  expect(await page.evaluate(()=>caches.keys())).not.toContain('dck-preview-isolation-probe');
  await expect(page.locator('#creator')).toBeVisible();
  await page.locator('[name=crawlerName]').fill('Preview Crawler');
  await page.getByRole('button',{name:'Begin on the surface'}).click();
  await page.locator('#filmSkip').click();
  await expect(page.locator('#modal')).toBeHidden();
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dck-final-save-v1')).state.character.name);
  expect(await read()).toBe('Preview Crawler');
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true);
  expect(await page.evaluate(()=>caches.keys())).toContain(manifest.cache);
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.brand small')).toContainText(manifest.version);
  expect(await read()).toBe('Preview Crawler');
  await context.setOffline(false);
  await page.goto(production.url);
  expect(await page.evaluate(()=>localStorage.getItem('dck-preview-isolation-probe'))).toBe('existing game');
  expect(await page.evaluate(()=>caches.keys())).toContain('dck-preview-isolation-probe');
  expect(errors).toEqual([]);
 }finally{await context.setOffline(false).catch(()=>{});await Promise.all([production.close(),preview.close()])}
});
