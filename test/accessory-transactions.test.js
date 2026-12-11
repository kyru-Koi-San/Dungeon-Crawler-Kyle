'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('./engine');

test('16.07 legacy accessories retain their slots through storage, exchange and party trade', () => {
 const deposit = {dataset: {deposit: '0'}};
 const withdraw = {dataset: {withdraw: '0'}};
 const sell = {dataset: {sell: '0'}};
 const game = engine({buttons: new Map([
  ['[data-deposit]', [deposit]], ['[data-withdraw]', [withdraw]], ['[data-sell]', [sell]]
 ])});
 game.setup(6);
 game.generate();
 let state = game.snapshot().state;
 state.inventory = [{id: 'odd-toe-ring', qty: 2}, {id: 'odd-button', qty: 1}];
 state.character = {name: 'Accessory Crawler', race: 'Human', shoes: 'Barefoot'};
 game.writeCampaign();
 assert.equal(game.load(), true);
 state = game.snapshot().state;
 const [ring, pin] = state.inventory;
 const quantity = (list, id) => list.find(item => item.id === id)?.qty ?? 0;
 const sent = [];
 let markup = '', confirm;
 game.bindInventoryUI({
  show: html => { markup = html; },
  inspect: (item, label, action) => {
   assert.equal(item.id, ring.id);
   assert.match(label, /^(Deposit|Withdraw)$/);
   confirm = action;
  },
  party: {inRoom: true, isHost: true, trade: (name, payload) => sent.push({name, payload}),
   recoverTrade() {}}
 });
 assert.deepEqual([ring.slot, pin.slot], ['toe', 'pin']);
 assert.equal(game.oddEquipmentFlags().toe, false);
 game.equipItem(ring);
 game.equipItem(pin);
 assert.equal(game.oddEquipmentFlags().toe, true);

 game.storageMenu({});
 assert.doesNotMatch(markup, /data-deposit=/);
 game.equipItem(ring);
 game.storageMenu({});
 deposit.onclick();
 confirm();
 assert.equal(quantity(state.storage, ring.id), 1);
 assert.equal(quantity(state.inventory, ring.id), 1);
 assert.equal(game.oddEquipmentFlags().toe, false);
 withdraw.onclick();
 confirm();
 assert.equal(quantity(state.storage, ring.id), 0);
 assert.equal(quantity(state.inventory, ring.id), 2);
 game.equipItem(ring);

 const trade = {id: 'accessory-test'};
 game.reserveTrade(trade, [{item: ring.id, qty: 2}]);
 game.reserveTrade(trade, [{item: pin.id, qty: 1}]);
 assert.equal(sent.length, 0);
 game.reserveTrade(trade, [{item: ring.id, qty: 1}]);
 assert.equal(sent.length, 1);
 assert.equal(sent[0].name, 'trade_offer');
 assert.equal(quantity(state.inventory, ring.id), 1);
 assert.equal(state.pendingTrade.held[0].slot, 'toe');
 game.endTrade({id: trade.id, ok: false});
 game.endTrade({id: trade.id, ok: false});
 assert.equal(quantity(state.inventory, ring.id), 2);
 assert.equal(game.oddEquipmentFlags().toe, true);

 state.tradeInventory = [];
 assert.equal(game.moveStack(state.inventory, state.tradeInventory, ring, 1), true);
 const gold = state.gold;
 game.cityMarket();
 assert.match(markup, /Toe Ring of Brutality/);
 const sellRing = sell.onclick;
 sellRing();
 const paid = state.gold;
 assert.ok(paid > gold);
 sellRing();
 assert.equal(state.gold, paid);
 assert.equal(quantity(state.tradeInventory, ring.id), 0);
 assert.equal(quantity(state.inventory, ring.id), 1);
 assert.equal(state.equipment.toe, ring.id);
 assert.equal(state.equipment.pin, pin.id);
 assert.equal(quantity(state.inventory, pin.id), 1);
 assert.equal(game.oddEquipmentFlags().toe, true);
});
