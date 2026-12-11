'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('game.js','utf8'),start=source.indexOf('function hungerAmount('),end=source.indexOf('function staminaAmount(',start);
assert.ok(start>=0&&end>start);
const {hungerAmount,advanceHunger,refillHunger,consumeRation,canEatMeal}=vm.runInNewContext(source.slice(start,end)+';({hungerAmount,advanceHunger,refillHunger,consumeRation,canEatMeal})');
test('hunger is bounded, migrates old saves, drains one point per active minute, and rejects offline jumps',()=>{
 const s={};assert.equal(hungerAmount(s),100);
 for(let i=0;i<60;i++)advanceHunger(s,1);
 assert.ok(Math.abs(s.hunger-99)<1e-8);
 const before=s.hunger;advanceHunger(s,3600);assert.ok(Math.abs(before-s.hunger-1/60)<1e-8);
 advanceHunger(s,-10);advanceHunger(s,NaN);assert.ok(Math.abs(before-s.hunger-1/60)<1e-8);
 assert.equal(hungerAmount({hunger:-50}),0);assert.equal(hungerAmount({hunger:150}),100);
 s.hunger=.001;advanceHunger(s,1);assert.equal(s.hunger,0);
 s.hunger=25.001;assert.equal(advanceHunger(s,1),true);assert.equal(advanceHunger(s,1),false);
 refillHunger(s,200);assert.equal(s.hunger,100);
});
test('rations preserve health healing and consume exactly one only when useful',()=>{
 const s={hp:100,maxHp:100,hunger:40},food={id:'food',qty:2};
 let r=consumeRation(s,food);assert.equal(r.heal,0);assert.equal(s.hunger,65);assert.equal(food.qty,1);
 s.hp=80;s.wounds={sick:true};r=consumeRation(s,food);assert.equal(r.heal,7);assert.equal(s.hp,87);assert.equal(s.hunger,90);assert.equal(food.qty,0);
 assert.equal(consumeRation(s,food),null);s.hp=100;s.hunger=100;food.qty=1;
 assert.equal(canEatMeal(s),false);assert.equal(consumeRation(s,food),null);assert.equal(food.qty,1);
 s.hunger=10;s.dead=true;assert.equal(consumeRation(s,food),null);assert.equal(food.qty,1);
});

// Execute the production frame-clock gates up to the hunger update, without drawing.
function hungerFrames(){
 const a=source.indexOf('function tick(ts){'),b=source.indexOf('collapseTick(Math.min(elapsed,1));',a);
 assert.ok(a>=0&&b>a);
 const player={chapter:'mine',hunger:40},warnings=[],modes={menu:false,dialog:false,status:false,recap:0};
 const ctx={state:player,last:1000,window:{DCKNet:null},pauseStarted:null,bossFight:null,activeLoot:null,remoteLoot:null,
  document:{hidden:false,querySelector:()=>modes.dialog,body:{classList:{contains:()=>modes.status}}},
  updateArrivalRecap(){},updateMinorHealControls(){},updateProgressionNotice(){},updateCollapseDisplay(){},
  arrivalRecapRemaining:()=>modes.recap,modalOpen:()=>modes.menu,requestAnimationFrame(){},
  advanceHunger,notify:v=>warnings.push(v)};
 const step=vm.runInNewContext(source.slice(a,b)+'}\n;tick',ctx);
 return {step,ctx,modes,player,warnings};
}
test('hunger pauses on recap, menus, inspection, looting, encounters, recovery and hidden frames',()=>{
 for(const kind of ['recap','menu','dialog','status','inspection','loot','remoteLoot','encounter','recovery','hidden','surface','dead','campaignWon']){
  const {step,ctx,modes,player}=hungerFrames();
  const put=(v)=>{
   if(kind in modes)modes[kind]=kind==='recap'?(v?12000:0):v;
   else if(kind==='inspection')ctx.pauseStarted=v?1000:null;
   else if(kind==='loot')ctx.activeLoot=v;
   else if(kind==='remoteLoot')ctx.remoteLoot=v;
   else if(kind==='encounter')ctx.bossFight=v;
   else if(kind==='recovery')ctx.window.DCKNet=v?{recovering:true}:null;
   else if(kind==='hidden')ctx.document.hidden=v;
   else if(kind==='surface')player.chapter=v?'surface':'mine';
   else player[kind]=v;
  };
  put(true);step(2000);step(3000);assert.equal(player.hunger,40,kind+' pause');
  put(false);step(3500);
  const resume=kind==='hidden'?40:40-.5/60;
  assert.ok(Math.abs(player.hunger-resume)<1e-8,kind+' resumes without catch-up');
  step(4000);assert.ok(Math.abs(player.hunger-resume+.5/60)<1e-8,kind+' active drain');
 }
});
test('co-op crawlers have independent hunger and only cross the low threshold once per descent into hunger',()=>{
 const host=hungerFrames(),guest=hungerFrames();host.ctx.window.DCKNet={inRoom:true,isHost:true};guest.ctx.window.DCKNet={inRoom:true,isHost:false};
 guest.player.hunger=25.001;host.player.hunger=80;
 guest.step(2000);guest.step(3000);
 assert.equal(guest.warnings.length,1);assert.match(guest.warnings[0],/HUNGER LOW/);
 assert.equal(host.player.hunger,80);
 host.step(2000);assert.equal(host.warnings.length,0);assert.ok(host.player.hunger>79);
 const migrated=JSON.parse(JSON.stringify(guest.player));assert.equal(hungerAmount(migrated),guest.player.hunger);
 refillHunger(guest.player,25);guest.player.hunger=25.001;guest.step(4000);assert.equal(guest.warnings.length,2);
});

test('sanctuary kitchen rejects stale or blocked service and persists one free meal and one recipe',()=>{
 const a=source.indexOf('const kitchenRecipes='),b=source.indexOf('function sanctuaryPartyEligible',a);
 assert.ok(a>=0&&b>a);
 const room={},state={hp:100,maxHp:100,hunger:20,chapter:'mine',armor:4,sanctuaries:[room],hall:{wing:'kitchen',index:0,x:3,y:3},inventory:[{id:'food',qty:2}]};
 const buttons={},writes=[];let locked=false,guest=false;
 const {sanctuaryKitchen}=vm.runInNewContext(source.slice(a,b)+';({sanctuaryKitchen})',{
  state,showModal(){},button:(id,label,disabled)=>{buttons['#'+id]={label,disabled:!!disabled};return ''},$:selector=>buttons[selector],
  safeAttr:s=>s,refillHunger,canEatMeal,closeModal(){},render(){},notify(){},partyGuest:()=>guest,personalMenusLocked:()=>locked,
  quantity:id=>state.inventory.find(i=>i.id===id)?.qty??0,persistCampaign:()=>{writes.push(JSON.parse(JSON.stringify(state)))}
 });
 sanctuaryKitchen(room);
 const serve=buttons['#kitchenFree'].onclick;
 state.hall.x=8;serve();state.hall.x=3;
 locked=true;serve();locked=false;
 guest=true;serve();guest=false;
 assert.equal(writes.length,0);
 serve();serve();
 assert.equal(state.hp,100);assert.equal(state.hunger,70);assert.equal(room.mealUsed,true);
 assert.equal(writes.length,1);assert.equal(writes[0].hunger,70);assert.equal(writes[0].sanctuaries[0].mealUsed,true);
 assert.equal(state.inventory[0].qty,2);
 const cook=buttons['#cook-stew'].onclick;
 cook();cook();
 assert.equal(state.hunger,100);assert.equal(state.armor,6);assert.equal(state.inventory[0].qty,0);
 assert.equal(writes.length,2);assert.equal(writes[1].sanctuaries[0].cooked,true);
 assert.equal(writes[1].mealBuff.name,'Hearty stew');
});
