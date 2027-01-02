'use strict';
const {test,expect}=require('@playwright/test');

test('mobile Floor 1 Babylon scene starts without touching campaign state',async({page})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8000/prototype/mobile-floor1/');
 await expect(page.locator('#fps')).toHaveText(/\d+ FPS/,{timeout:25000});
 await expect(page.locator('#zoneName')).toHaveText('SAFE ROOM');
 await expect(page.locator('#notice')).not.toHaveClass(/show/);
 const canvas=page.locator('#renderCanvas');
 const size=await canvas.evaluate(el=>({width:el.width,height:el.height,rect:el.getBoundingClientRect().toJSON()}));
 expect(size.width).toBeGreaterThan(0);
 expect(size.height).toBeGreaterThan(0);
 expect(size.rect.width).toBeGreaterThan(250);
 expect(errors).toEqual([]);
});

test('mobile movement and run controls move the crawler into the corridor',async({page})=>{
 await page.goto('http://127.0.0.1:8000/prototype/mobile-floor1/');
 await expect(page.locator('#fps')).toHaveText(/\d+ FPS/,{timeout:25000});
 const run=page.locator('#run');
 await run.scrollIntoViewIfNeeded();
 const box=await run.boundingBox();
 expect(box).not.toBeNull();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();
 await expect(run).toHaveAttribute('aria-pressed','true');
 await page.keyboard.down('w');
 await expect(page.locator('#zoneName')).toHaveText('DUNGEON CORRIDOR',{timeout:10000});
 await page.keyboard.up('w');
 await page.mouse.up();
 await expect(run).toHaveAttribute('aria-pressed','false');
});

test('interact control responds and the back link remains available',async({page})=>{
 await page.goto('http://127.0.0.1:8000/prototype/mobile-floor1/');
 await expect(page.locator('#fps')).toHaveText(/\d+ FPS/,{timeout:25000});
 await page.locator('#interact').tap();
 await expect(page.locator('#notice')).toContainText('Guide:');
 await expect(page.locator('a.back')).toHaveAttribute('href','../../index.html');
});

test('synthetic touch pointers drive the virtual joystick and release cleanly',async({page})=>{
 await page.addInitScript(()=>{
  // Synthetic PointerEvents are not registered active pointers; keep capture inert.
  HTMLElement.prototype.setPointerCapture=function(){};
 });
 await page.goto('http://127.0.0.1:8000/prototype/mobile-floor1/');
 await expect(page.locator('#fps')).toHaveText(/\d+ FPS/,{timeout:25000});
 const result=await page.evaluate(()=>{
  const stick=document.querySelector('#stick');
  const run=document.querySelector('#run');
  const r=stick.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2,id=71;
  const event=(type,pointerId,clientX,clientY)=>new PointerEvent(type,{
   bubbles:true,cancelable:true,pointerId,pointerType:'touch',isPrimary:true,
   clientX,clientY,buttons:type==='pointerup'||type==='pointercancel'?0:1
  });
  stick.dispatchEvent(event('pointerdown',id,x,y));
  stick.dispatchEvent(event('pointermove',id,x,y-r.width*.32));
  run.dispatchEvent(event('pointerdown',72,run.getBoundingClientRect().left+8,run.getBoundingClientRect().top+8));
  return {knob:document.querySelector('#knob').style.transform,run:run.getAttribute('aria-pressed')};
 });
 expect(result.knob).not.toBe('translate(0,0)');
 expect(result.run).toBe('true');
 await expect(page.locator('#zoneName')).toHaveText('DUNGEON CORRIDOR',{timeout:10000});
 await page.evaluate(()=>{
  const stick=document.querySelector('#stick');
  const run=document.querySelector('#run');
  const r=stick.getBoundingClientRect();
  stick.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:71,pointerType:'touch',clientX:r.left+r.width/2,clientY:r.top+r.height/2,buttons:0}));
  run.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:72,pointerType:'touch',buttons:0}));
 });
 await expect(page.locator('#knob')).toHaveCSS('transform','matrix(1, 0, 0, 1, 0, 0)');
 await expect(page.locator('#run')).toHaveAttribute('aria-pressed','false');
});

test('mobile controls and render canvas remain usable through orientation changes',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:8000/prototype/mobile-floor1/');
 await expect(page.locator('#fps')).toHaveText(/\\d+ FPS/,{timeout:25000});
 const assertLayout=async()=>{
  const result=await page.evaluate(()=>{
   const viewport=document.querySelector('.viewport').getBoundingClientRect();
   const canvas=document.querySelector('#renderCanvas').getBoundingClientRect();
   const stick=document.querySelector('#stick').getBoundingClientRect();
   const interact=document.querySelector('#interact').getBoundingClientRect();
   const run=document.querySelector('#run').getBoundingClientRect();
   const inside=r=>r.left>=viewport.left-1&&r.right<=viewport.right+1&&r.top>=viewport.top-1&&r.bottom<=viewport.bottom+1;
   return {canvas:{width:canvas.width,height:canvas.height},bounds:[stick,interact,run].map(inside),buttonsOverlap:interact.left<run.right&&interact.right>run.left&&interact.top<run.bottom&&interact.bottom>run.top};
  });
  expect(result.canvas.width).toBeGreaterThan(250);
  expect(result.canvas.height).toBeGreaterThan(200);
  expect(result.bounds).toEqual([true,true,true]);
  expect(result.buttonsOverlap).toBe(false);
 };
 await assertLayout();
 await page.setViewportSize({width:844,height:390});
 await expect.poll(async()=>page.locator('#renderCanvas').evaluate(el=>el.clientWidth)).toBeGreaterThan(500);
 await assertLayout();
 await page.setViewportSize({width:390,height:844});
 await expect.poll(async()=>page.locator('#renderCanvas').evaluate(el=>el.clientHeight)).toBeGreaterThan(300);
 await assertLayout();
});
