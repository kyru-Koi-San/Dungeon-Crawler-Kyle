const {test,expect}=require('@playwright/test');

const saveKey='dck-final-save-v1';

async function startDescentPetFixture(page){
 await page.goto('http://127.0.0.1:8000/');
 await page.getByRole('button',{name:'Begin on the surface'}).click();
 await page.locator('#filmSkip').click();
 await page.evaluate(key=>{
  const run=JSON.parse(localStorage.getItem(key));
  Object.assign(run.state,{
   chapter:'mine',floor:1,guildTrained:true,rowanIntroduced:true,identityLocked:true,
   hall:null,x:5,y:5,hp:100,maxHp:100,collapseLeft:299,retreatGrace:120,
   safe:null,sanctuaries:[],scenery:[],rivals:[],patrolFloor:1,rivalFloor:1,
   hazardFloor:1,discoveryFloor:1,secretFloor:1,
   pet:{species:'dog',name:'Moss',crawler:true,rewardPet:true,level:1,wins:5,hp:30}
  });
  run.tiles=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>
   x>0&&y>0&&x<15&&y<15?1:2));
  run.tiles[5][5]=3;
  run.seen=run.tiles.map(row=>row.map(()=>true));
  run.entities=[];run.encounter=null;
  sessionStorage.setItem('dck-pet-descent-fixture',JSON.stringify(run));
 },saveKey);
 await page.addInitScript(key=>{
  const fixture=sessionStorage.getItem('dck-pet-descent-fixture');
  if(!fixture)return;
  localStorage.setItem(key,fixture);
  sessionStorage.removeItem('dck-pet-descent-fixture');
 },saveKey);
 await page.reload({waitUntil:'domcontentloaded'});
}

const readState=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,saveKey);

test('20.09 pet identity and an earned lesson survive actual descent, recap and reload',async({page})=>{
 test.setTimeout(90000);
 await startDescentPetFixture(page);
 const descend=page.getByRole('button',{name:'Interact: Descend'});
 await expect(descend).toBeVisible({timeout:15000});
 await expect(page.locator('.pad-interact small')).toHaveText('Descend');
 await descend.click();
 await expect.poll(async()=>(await readState(page)).floor,{timeout:30000}).toBe(2);

 const arrival=await readState(page);
 expect(arrival.pet).toMatchObject({species:'dog',name:'Moss',crawler:true,rewardPet:true,level:1,wins:5,hp:30});
 expect(arrival.hall).toBeTruthy();
 expect(arrival.recapHold.fromFloor).toBe(1);

 await page.reload({waitUntil:'domcontentloaded'});
 expect((await readState(page)).pet).toMatchObject({species:'dog',name:'Moss',level:1,wins:5,hp:30});
 const hold=(await readState(page)).recapHold;
 await page.evaluate(endsAt=>{
  const realNow=Date.now.bind(Date),offset=endsAt-realNow()+100;
  Date.now=()=>realNow()+offset;
 },hold.endsAt);
 await expect(page.locator('#toast')).toContainText('RECAP ENDED',{timeout:15000});

 await page.locator('.bottom-tabs [data-tab="companions"]').tap();
 const train=page.locator('#trainRewardPet');
 await expect(train).toBeEnabled();
 await expect(page.locator('#companionBody')).toContainText('5 / 5 victories');
 await train.tap();
 await expect(page.locator('#companionBody')).toContainText('Level 2');
 await expect(page.locator('#companionBody')).toContainText('0 / 5 victories');
 await expect(page.locator('#trainRewardPet')).toBeDisabled();

 await page.reload({waitUntil:'domcontentloaded'});
 expect((await readState(page)).pet).toMatchObject({species:'dog',name:'Moss',crawler:true,rewardPet:true,level:2,wins:5,hp:36});
});
