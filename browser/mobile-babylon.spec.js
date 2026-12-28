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
 await expect(page.locator('#notice')).toContainText('Nothing nearby responds.');
 await expect(page.locator('a.back')).toHaveAttribute('href','../../index.html');
});
