const test = require('node:test');
const assert = require('node:assert/strict');
const {History, validate, extraLifeCount} = require('../board.js');

test('mana entry taps each multicolor card, including on re-entry, in one move',()=>{
  const info = new Map();
  const log = new History({},id=>info.get(id));
  const initial = structuredClone(log.state);
  const colors = [['水','火'], ['光'], ['無色'], ['闇','闇'], ['自然','無色'], [], ['光','水','闇','火','自然']];
  colors.forEach((colors,i)=>info.set(initial.deck[i].cards[0].id,{colors}));
  log.run({type:'move',from:'deck',index:0,count:8,to:'mana'});
  assert.deepEqual(log.state.mana.map(p=>p.tapped),[true,false,false,false,false,false,true,false]);
  log.undo();
  assert.deepEqual(log.state,initial);
  log.redo();
  log.run({type:'untapMana'});
  log.run({type:'move',from:'mana',index:0,to:'grave'});
  log.run({type:'move',from:'grave',index:0,to:'mana'});
  assert.ok(log.state.mana.at(-1).tapped);
  validate(log.state);
});

test('untapMana preserves face-down cards and battle taps, and undoes in one step',()=>{
  const log = new History();
  log.run({type:'move',from:'hand',index:0,to:'battle'});
  log.run({type:'tap',from:'battle',index:0});
  log.run({type:'move',from:'deck',index:0,count:3,to:'mana'});
  log.run({type:'tap',from:'mana',index:0});
  log.run({type:'tap',from:'mana',index:2});
  log.run({type:'flip',from:'mana',index:2});
  const before = structuredClone(log.state);
  const after = structuredClone(before);
  for (const p of after.mana) p.tapped=false;
  log.run({type:'untapMana'});
  assert.deepEqual(log.state,after);
  log.undo();
  assert.deepEqual(log.state,before);
  log.redo();
  assert.deepEqual(log.state,after);
});

test('recognizes EX keywords without triggering from mentions or reminder text',()=>{
  assert.equal(extraLifeCount('■別の能力\n■ ＥＸライフ（説明）'),1);
  assert.equal(extraLifeCount('■エクストラＥＸライフ（説明）\n■「EXライフ」への言及'),2);
  assert.equal(extraLifeCount('エクストラ EX ライフ'),2);
  assert.equal(extraLifeCount('EXライフ'),1);
  for(const value of [null, '', '■「EXライフ」を持つカードを選ぶ', '■EXライフシールドを選ぶ', '■他の効果でEXライフを得る'])
    assert.equal(extraLifeCount(value),0);
});

test('entering battle and creating EX shields are one undoable action',()=>{
  for(const count of [1,2]){
    const log=new History({},()=>({text:count===2?'■エクストラEXライフ':'■EXライフ'}));
    const original=structuredClone(log.state);
    const battleId=original.hand[0].cards[0].id;
    log.run({type:'move',from:'hand',index:0,to:'battle'});
    const after=structuredClone(log.state);
    assert.deepEqual(after.deck,original.deck.slice(count));
    assert.deepEqual(after.shield,[...original.shield,...original.deck.slice(0,count)]);
    assert.deepEqual(after.extraLife,original.deck.slice(0,count).map((p,i)=>({
      number:i+1,shieldId:p.cards[0].id,battleId
    })));
    log.undo();
    assert.deepEqual(log.state,original);
    log.redo();
    assert.deepEqual(log.state,after);
    log.run({type:'move',from:'shield',index:5,to:'grave'});
    assert.deepEqual(log.state.extraLife,after.extraLife.slice(1));
    log.run({type:'move',from:'battle',index:0,to:'hand'});
    assert.deepEqual(log.state.extraLife,[]);
    validate(log.state);
  }
});

test('EX uses only available cards, never cancels the creature move',()=>{
  for(const remaining of [0,1]){
    const log=new History({},()=>({text:'エクストラEXライフ'}));
    log.run({type:'move',from:'deck',index:0,count:30-remaining,to:'grave'});
    log.run({type:'move',from:'hand',index:0,to:'battle'});
    assert.equal(log.state.battle.length,1);
    assert.equal(log.state.extraLife.length,remaining);
    assert.equal(log.state.shield.length,5+remaining);
    assert.equal(log.state.deck.length,0);
    validate(log.state);
  }
});

test('moving multiple cards from deck consumes the following cards in order',()=>{
  const texts=new Map();
  const log=new History({},id=>({text:texts.get(id)}));
  const ids=log.state.deck.map(p=>p.cards[0].id);
  texts.set(ids[0], 'EXライフ');
  texts.set(ids[1], 'エクストラEXライフ');
  log.run({type:'move',from:'deck',index:0,count:2,to:'battle'});
  assert.deepEqual(log.state.extraLife.map(l=>l.shieldId),ids.slice(2,5));
  assert.deepEqual(log.state.extraLife.map(l=>l.battleId),[ids[0],ids[1],ids[1]]);
  assert.equal(log.state.deck[0].cards[0].id,ids[5]);
});

test('seals, placing underneath and regrouping within battle do not trigger EX',()=>{
  const log=new History({},()=>({text:'EXライフ'}));
  const enter={type:'move',from:'hand',index:0,to:'battle'};
  log.run(enter);
  log.run({...enter,target:0,bottom:true});
  log.run({...enter,from:'deck',target:0,down:true});
  log.run({...enter,from:'battle',part:2});
  assert.equal(log.state.deck.length,28);
  assert.equal(log.state.extraLife.length,1);
  log.run({...enter,target:0});
  assert.equal(log.state.extraLife.length,2);
  validate(log.state);
});

test('EX life pairs the hidden top card with a battle card and restores exact history',()=>{
  const {log,move}=start();
  move('hand','battle');
  const before=structuredClone(log.state);
  const battleId=before.battle[0].cards[0].id;
  const shieldId=before.deck[0].cards[0].id;
  log.run({type:'extraLife',battleId,fromDeck:true});
  assert.deepEqual(log.state.extraLife,[{number:1,battleId,shieldId}]);
  assert.deepEqual(log.state.shield.at(-1).cards,[{id:shieldId,down:true}]);
  assert.equal(log.state.deck.length,before.deck.length-1);
  assert.throws(()=>log.run({type:'extraLife',battleId,fromDeck:true}));
  assert.equal(log.state.deck.length,before.deck.length-1);
  log.undo();
  assert.deepEqual(log.state,before);
  log.redo();
  move('hand','shield',{target:5,down:false});
  move('hand','battle',{target:0});
  move('shield','hand',{index:5,part:0});
  move('battle','grave',{part:0});
  assert.equal(log.state.extraLife[0].shieldId,shieldId);
  move('shield','grave',{index:5});
  assert.deepEqual(log.state.extraLife,[]);
  assert.equal(log.state.battle[0].cards[0].id,battleId);
  log.undo();
  move('battle','hand');
  assert.deepEqual(log.state.extraLife,[]);
  assert.equal(log.state.shield[5].cards[0].id,shieldId);
  log.undo();
  log.run({type:'deal'});
  assert.deepEqual(log.state.extraLife,[]);
});

test('existing shields can be marked, paired, and cleared with no moves or disclosure',()=>{
  const {log,move}=start();
  move('hand','battle');
  const shieldId=log.state.shield[2].cards[0].id;
  const second=log.state.shield[4].cards[0].id;
  const battleId=log.state.battle[0].cards[0].id;
  const original=structuredClone(log.state.shield);
  log.run({type:'extraLife',shieldId});
  log.run({type:'extraLife',shieldId:second});
  log.run({type:'extraLife',shieldId,battleId});
  assert.deepEqual(log.state.extraLife.map(l=>l.number),[1,2]);
  assert.equal(log.state.extraLife[0].battleId,battleId);
  log.run({type:'clearExtraLife',shieldId});
  assert.deepEqual(log.state.extraLife,[{number:2,shieldId:second,battleId:null}]);
  assert.deepEqual(log.state.shield,original);
  move('deck','temp',{count:30});
  assert.throws(()=>log.run({type:'extraLife',battleId,fromDeck:true}));
  assert.equal(log.state.shield.length,5);
});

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

test('grave and deck allow multi-selecting arbitrary cards in chosen order and atomic undo',()=>{
  const {log,move}=start();
  move('deck','grave',{count:4});
  const graveIds=log.state.grave.map(p=>p.cards[0].id);
  const beforeGrave=structuredClone(log.state);
  move('grave','hand',{index:2,indices:[2,0]});
  assert.deepEqual(log.state.hand.slice(-2).map(p=>p.cards[0].id),[graveIds[2],graveIds[0]]);
  assert.equal(log.state.grave.length,2);
  log.undo();
  assert.deepEqual(log.state,beforeGrave);

  const beforeDeck=structuredClone(log.state);
  const picked=[log.state.deck[10].cards[0].id,log.state.deck[3].cards[0].id];
  move('deck','mana',{index:10,indices:[10,3],shuffleDeck:true});
  assert.deepEqual(log.state.mana.map(p=>p.cards[0].id),picked);
  assert.ok(log.state.mana.every(p=>!p.cards[0].down));
  assert.equal(log.state.deck.length,24);
  log.undo();
  assert.deepEqual(log.state,beforeDeck);

  const spellId=log.state.deck[15].cards[0].id;
  move('deck','deck',{index:15,indices:[15],position:'shuffleTop'});
  assert.equal(log.state.deck[0].cards[0].id,spellId);
  assert.equal(log.state.deck[0].cards[0].down,true);
  assert.equal(log.state.deck.length,26);
  validate(log.state);
  log.undo();
  assert.deepEqual(log.state,beforeDeck);
});

test('advance format supports GR summon + rule return, Zeron 4 rites -> Bantan, Hyperspatial flip, and Dorumagedon',()=>{
  const log=new History({main:40,gr:12,spatial:4,zeron:true,dorumagedon:true});
  validate(log.state);
  assert.equal(log.state.deck.length,26);
  assert.equal(log.state.gr.length,12);
  assert.ok(log.state.gr.every(p=>p.cards[0].down && p.cards[0].kind==='gr'));
  assert.equal(log.state.spatial.length,4);
  assert.ok(log.state.spatial.every(p=>!p.cards[0].down && p.cards[0].kind==='spatial'));
  assert.equal(log.state.dorumagedon.seals.length,4);

  // GR summon top card, attach a main-deck aura onto it, then destroy the stack -> aura to grave, GR to bottom of GR face-down.
  const topGrId=log.state.gr[0].cards[0].id;
  const auraId=log.state.hand[0].cards[0].id;
  log.run({type:'move',from:'gr',index:0,to:'battle'});
  assert.equal(log.state.battle[0].cards[0].id,topGrId);
  assert.equal(log.state.battle[0].cards[0].down,false);
  log.run({type:'move',from:'hand',index:0,to:'battle',target:0,bottom:false});
  assert.deepEqual(log.state.battle[0].cards.map(c=>c.id),[auraId,topGrId]);
  log.run({type:'move',from:'battle',index:0,to:'grave'});
  assert.equal(log.state.battle.length,0);
  assert.equal(log.state.grave.at(-1).cards[0].id,auraId);
  assert.equal(log.state.gr.length,12);
  assert.equal(log.state.gr.at(-1).cards[0].id,topGrId);
  assert.equal(log.state.gr.at(-1).cards[0].down,true);

  // Zeron: link all 4 rites -> Bantan -> tap -> undo.
  for(const rite of ['hand','grave','destroy']) {
    log.run({type:'zeronRite',rite});
    assert.equal(log.state.zeron.bantan,false);
  }
  log.run({type:'zeronRite',rite:'revive'});
  assert.equal(log.state.zeron.bantan,true);
  log.run({type:'zeronTap'});
  assert.equal(log.state.zeron.tapped,true);
  log.undo();
  log.undo();
  assert.equal(log.state.zeron.bantan,false);

  // Hyperspatial: move to battle, cycle side, leave battle -> returns to spatial side 0.
  const spId=log.state.spatial[0].cards[0].id;
  log.run({type:'move',from:'spatial',index:0,to:'battle'});
  log.run({type:'cycleSide',from:'battle',index:0,maxSides:3});
  assert.equal(log.state.battle[0].cards[0].side,1);
  log.run({type:'move',from:'battle',index:0,to:'hand'});
  assert.equal(log.state.spatial.at(-1).cards[0].id,spId);
  assert.equal(log.state.spatial.at(-1).cards[0].side,0);

  // Dorumagedon: unseal 4 times -> forbidden explosion -> tap.
  for(let i=0;i<4;i++) log.run({type:'dorumagedonUnseal'});
  assert.equal(log.state.dorumagedon.exploded,true);
  assert.equal(log.state.grave.length,5);
  log.run({type:'dorumagedonTap'});
  assert.equal(log.state.dorumagedon.tapped,true);
  validate(log.state);
});
