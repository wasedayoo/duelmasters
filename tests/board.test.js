const test = require('node:test');
const assert = require('node:assert/strict');
const {History, validate} = require('../board.js');

test('reordering and multiple selection preserve the chosen order and undo together',()=>{
  const {log,move}=start();
  move('deck','temp',{count:5});
  const original=structuredClone(log.state);
  const ids=original.temp.map(p=>p.cards[0].id);
  log.run({type:'reorder',from:'temp',index:0,target:3});
  assert.deepEqual(log.state.temp.map(p=>p.cards[0].id),[ids[1],ids[2],ids[3],ids[0],ids[4]]);
  move('temp','deck',{index:3,indices:[3,1,4],position:26});
  assert.deepEqual(log.state.deck.slice(-3).map(p=>p.cards[0].id),[ids[0],ids[2],ids[4]]);
  assert.equal(log.state.temp.length,2);
  log.undo();
  log.undo();
  assert.deepEqual(log.state,original);
  assert.throws(()=>move('temp','hand',{indices:[0,0]}));
  move('temp','shield',{indices:[0,2,4]});
  assert.equal(log.state.shield.length,8);
  validate(log.state);
});

function start() {
  const log = new History();
  const move = (from,to,opts={}) => log.run({type:'move',from,to,index:0,...opts});
  return {log, move};
}

test('deals create 5 single shields and 5 visible cards, then exactly restore the previous board',()=>{
  const {log,move}=start();
  move('deck','temp',{count:30});
  const before = structuredClone(log.state);
  log.run({type:'deal'});
  const dealt=structuredClone(log.state);
  validate(dealt);
  assert.equal(dealt.deck.length,30);
  assert.equal(dealt.hand.length,5);
  assert.equal(dealt.shield.length,5);
  assert.ok(dealt.shield.every(p=>p.cards.length===1 && p.cards[0].down));
  assert.ok(dealt.hand.every(p=>!p.cards[0].down));
  log.undo();
  assert.deepEqual(log.state,before);
  log.redo();
  assert.deepEqual(log.state,dealt);
});

test('shield stacks allow moving a middle card, flipping one, and moving the whole pile',()=>{
  const {log,move}=start();
  move('hand','shield',{target:0,down:false});
  move('deck','shield',{target:0});
  const [top,mid,base]=log.state.shield[0].cards;
  assert.deepEqual([top.down,mid.down,base.down],[true,false,true]);
  log.run({type:'flip',from:'shield',index:0,part:1});
  assert.equal(log.state.shield[0].cards[1].down,true);
  log.undo();
  move('shield','mana',{part:1});
  assert.deepEqual(log.state.shield[0].cards,[top,base]);
  assert.deepEqual(log.state.mana[0].cards,[mid]);
  move('shield','grave');
  assert.equal(log.state.shield.length,4);
  assert.deepEqual(log.state.grave.map(p=>p.cards[0].id),[top.id,base.id]);
  assert.ok(log.state.grave.every(p=>!p.cards[0].down));
  log.undo();
  log.undo();
  assert.deepEqual(log.state.shield[0].cards,[top,mid,base]);
});

test('same-zone moves keep their target as indices shift',()=>{
  const {log,move}=start();
  const original=structuredClone(log.state);
  move('shield','shield',{target:3,down:false});
  assert.equal(log.state.shield[2].cards[0].id,original.shield[0].cards[0].id);
  assert.equal(log.state.shield[2].cards[1].id,original.shield[3].cards[0].id);
  const mixed = structuredClone(log.state.shield[2].cards);
  move('shield','shield',{index:2,target:0,keepFaces:true});
  assert.deepEqual(log.state.shield[0].cards.slice(0,2),mixed);
  log.undo();
  log.undo();
  assert.deepEqual(log.state,original);
});

test('shuffles and inserts are atomic and redo restores the same order',()=>{
  const {log,move}=start();
  const initial=structuredClone(log.state);
  log.run({type:'shuffle'});
  const shuffled=structuredClone(log.state);
  move('hand','deck',{position:'shuffle'});
  const added=structuredClone(log.state);
  log.undo();
  assert.deepEqual(log.state,shuffled);
  log.undo();
  assert.deepEqual(log.state,initial);
  log.redo();
  log.redo();
  assert.deepEqual(log.state,added);
  log.undo();
  move('hand','deck',{position:3});
  assert.equal(log.state.deck[2].cards[0].id,initial.hand[0].cards[0].id);
  assert.equal(log.future.length,0);
});

test('invalid actions do not change cards or history',()=>{
  const {log,move}=start();
  const before=structuredClone(log.state);
  assert.throws(()=>move('deck','hand',{count:31}));
  assert.throws(()=>move('hand','deck',{position:32}));
  assert.throws(()=>move('hand','shield',{target:6}));
  assert.deepEqual(log.state,before);
  assert.equal(log.past.length,0);
});

test('a face-down seal remains when only the creature moves',()=>{
  const {log,move}=start();
  move('hand','battle');
  log.run({type:'tap',from:'battle',index:0});
  move('deck','battle',{target:0,down:true});
  move('battle','hand',{part:1});
  assert.equal(log.state.battle[0].tapped,true);
  assert.equal(log.state.battle[0].cards.length,1);
  assert.equal(log.state.battle[0].cards[0].down,true);
});
