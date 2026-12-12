'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('game.js','utf8');
function slice(a,b){const x=source.indexOf(a),y=source.indexOf(b,x+a.length);assert.ok(x>=0&&y>x,a);return source.slice(x,y)}
function harness(){
 const make=()=>({children:[],setAttribute(){},append(...children){this.children.push(...children)},click(){this.onclick?.()}});
 const screen={open:false},confirm=make(),back=make(),state={inventory:[],equipment:{}};
 back.onclick=()=>{screen.open=false};
 let controls,saved,fail=false,nonce=1;
 confirm.parentElement={before:value=>{controls=value}};
 const sent=[];
 const context={state,bossFight:null,crypto:{randomUUID:()=>String(nonce++).padStart(32,'0')},
  window:{DCKNet:{roomCode:'ROOM',sendDrop:p=>sent.push(p)}},
  document:{createElement:make},
  $:id=>({'#inspectScreen':screen,'#inspectAction':confirm,'#inspectBack':back})[id],
  inspectItem:(_item,_label,action)=>{screen.open=true;controls=null;confirm.disabled=false;confirm.onclick=()=>{if(screen.open){back.click();action()}}},
  partyGuest:()=>true,canLeaveDungeonItem:()=>true,canonicalDrop:(id,qty)=>id==='dock-knife-1'&&qty>0,
  writeCampaign:()=>{if(fail)throw Error('Storage unavailable');saved=JSON.parse(JSON.stringify(state))},
  notify(){},render(){},backpack(){}
 };
 const api=vm.runInNewContext(slice('function transferableQuantity(','function canLeaveDungeonItem(')+
  slice('function leaveDungeonItem(','function gearComparison(')+
  slice('function requestGuestDrop(','function processGuestDrop(')+
  '({promptStackTransfer,moveStack,leaveDungeonItem,resolveGuestDrop})',context);
 return {api,state,confirm,get:()=>controls,input:()=>controls.children[0].children[0],sent,saved:()=>saved,saveFailure:v=>{fail=v}};
}
test('quantity controls revalidate current stock, reserve equipped gear, and commit only once',()=>{
 const {api,state,confirm,get,input}=harness();
 const item={id:'dock-knife-1',qty:5,slot:'weapon',rank:1,mods:{power:3}};
 state.inventory=[item];state.equipment={weapon:item.id};
 const destination=[];const show=()=>api.promptStackTransfer(item,()=>state.inventory,'Deposit',n=>api.moveStack(state.inventory,destination,item,n));
 show();
 assert.equal(input().max,'4');assert.match(get().children[0].textContent,/available 4/);
 for(const invalid of ['','0','-1','1.5','5']){
  input().value=invalid;input().oninput();assert.equal(confirm.disabled,true);
  confirm.click();assert.equal(destination.length,0);
 }
 input().value='2';input().oninput();assert.equal(confirm.disabled,false);
 get().children[2].click();confirm.click();assert.equal(item.qty,5);
 show();get().children[1].click();assert.equal(input().value,'4');
 item.qty=3;confirm.click();assert.equal(destination.length,0);
 get().children[1].click();assert.equal(input().value,'2');
 const staleCallback=confirm.onclick;staleCallback();staleCallback();
 assert.equal(item.qty,1);assert.equal(destination[0].qty,2);assert.equal(destination[0].rank,1);
 assert.equal(destination[0].mods.power,3);assert.equal(state.equipment.weapon,item.id);
});
test('single item needs no number picker and unstacked transfer cannot modify owned reserves',()=>{
 const {api,state,confirm,get}=harness();let applied=0;
 const item={id:'torch',qty:1};state.inventory=[item];
 api.promptStackTransfer(item,()=>state.inventory,'Deposit',qty=>{applied+=qty});
 assert.ok(!get());confirm.click();confirm.click();assert.equal(applied,1);
 api.promptStackTransfer(item,()=>state.inventory,'Sell',qty=>{applied+=qty},{immediateSingle:true});
 assert.equal(applied,2);assert.ok(!get());
 const gear={id:'dock-knife-1',slot:'weapon',qty:1};state.equipment={weapon:gear.id};state.inventory.push(gear);
 api.promptStackTransfer(gear,()=>state.inventory,'Deposit',qty=>{applied+=qty},{immediateSingle:true});
 assert.equal(applied,2);
});
test('guest drop reserves exact quantity, rolls back on storage failure, and handles rejection only once',()=>{
 const {api,state,sent,saved,saveFailure}=harness();
 const item={id:'dock-knife-1',slot:'weapon',rank:1,qty:4};state.inventory=[item];state.equipment={weapon:item.id};
 assert.equal(api.leaveDungeonItem(item,4),false);
 saveFailure(true);api.leaveDungeonItem(item,2);
 assert.equal(state.inventory[0].qty,4);assert.equal(state.pendingPartyDrop,null);assert.equal(sent.length,0);
 saveFailure(false);api.leaveDungeonItem(item,2);
 assert.equal(state.inventory[0].qty,2);assert.equal(sent[0].qty,2);assert.equal(saved().pendingPartyDrop.held[0].qty,2);
 api.leaveDungeonItem(item,1);assert.equal(sent.length,1);assert.equal(state.inventory[0].qty,2);
 const result={nonce:sent[0].nonce,ok:false};saveFailure(true);api.resolveGuestDrop(result);
 assert.equal(state.inventory[0].qty,2);assert.equal(state.pendingPartyDrop.held[0].qty,2);
 saveFailure(false);api.resolveGuestDrop(result);api.resolveGuestDrop(result);
 assert.equal(state.pendingPartyDrop,null);assert.equal(state.inventory[0].qty,4);assert.equal(saved().inventory[0].qty,4);
});
