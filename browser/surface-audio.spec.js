const {test, expect} = require('@playwright/test');

// 01.08 / 01.09: use the real Web Audio scheduler and a fresh browser save.
test('Seattle collapse audio stops on continue and the descent score has its own toggle', async ({page}) => {
 test.setTimeout(60000);
 await page.addInitScript(() => {
  localStorage.setItem('dck-music', 'off');
  window.audioEvents = [];
  const {prototype} = window.AudioContext || window.webkitAudioContext;
  for (const method of ['createOscillator', 'createBufferSource']) {
   const create = prototype[method];
   prototype[method] = function (...args) {
    const source = create.apply(this, args);
    const {start, stop} = source;
    source.start = (...times) => {
     start.apply(source, times);
     window.audioEvents.push({action: 'start', kind: method, hz: source.frequency?.value});
    };
    source.stop = (...times) => {
     stop.apply(source, times);
     if (!times.length) window.audioEvents.push({action: 'cancel'});
    };
    return source;
   };
  }
 });
 const drain = () => page.evaluate(() => window.audioEvents.splice(0));
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button', {name: 'Begin on the surface'}).click();
 await page.locator('#filmNext').click();
 await expect(page.locator('#introSurvey')).toBeVisible();
 await drain();
 await page.locator('#skipSurvey').click();
 await expect(page.locator('#surfaceFilm')).toBeVisible();
 const collapse = await drain();
 expect(collapse.filter(event => event.kind === 'createBufferSource')).toHaveLength(5);
 expect(collapse.filter(event => event.kind === 'createOscillator')).toHaveLength(3);
 await page.locator('#filmNext').click();
 expect((await drain()).some(event => event.action === 'cancel')).toBe(true);
 await page.locator('#filmSkip').click();

 const settings = page.locator('#audioPanel');
 await page.locator('#soundBtn').click();
 await expect(page.locator('#musicOn')).not.toBeChecked();
 await page.locator('#effectsOn').uncheck();
 await settings.getByRole('button', {name: 'Done'}).click();
 await drain();
 await page.keyboard.down('ArrowDown');
 try {
  await expect(page.locator('#surfaceEnter')).toBeVisible({timeout: 20000});
 } finally {
  await page.keyboard.up('ArrowDown');
 }
 await page.locator('#surfaceEnter').click();
 await expect.poll(() => page.evaluate(() =>
  JSON.parse(localStorage.getItem('dck-final-save-v1')).state.chapter
 )).toBe('descent');
 expect(await drain()).toEqual([]);
 await page.locator('#soundBtn').click();
 await page.locator('#musicOn').check();
 await expect(page.locator('#effectsOn')).not.toBeChecked();
 await expect.poll(() => page.evaluate(() =>
  window.audioEvents.filter(event => event.action === 'start').length
 )).toBeGreaterThanOrEqual(2);
 const [bass, bell] = (await drain()).filter(event => event.action === 'start');
 expect(bass.hz).toBeCloseTo(36.71, 1);
 expect(bell.hz).toBeCloseTo(146.83, 1);
});
