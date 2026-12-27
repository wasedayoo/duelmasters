const test=require('node:test');
const assert=require('node:assert/strict');
const recipe=require('../recipe.js');
const id='b508d57d-a7f0-4f05-8d16-2a307a580984';
const url='https://gachi-matome.com/deckrecipe-detail-dm/?tcgrevo_deck_maker_deck_id='+id;

function publicDeck(){
  const values=Array.from({length:40},(_,i)=>({
    mapValue:{fields:{main_card_id:{integerValue:String(1+i%2)}}}
  }));
  return {fields:{name:{stringValue:'サンプル'},deleted_at:{nullValue:null},
    publish_status:{stringValue:'public'},main_cards:{arrayValue:{values}}}};
}
test('only accept an unambiguous public recipe URL',()=>{
  assert.equal(recipe.deckId(url+'&utm_source=test'),id);
  for(const invalid of [url.replace('.com/','.com.example.com/'),url.replace(id,'x'),url.replace('https','http'),
      url+'&tcgrevo_deck_maker_deck_id='+id,'',url.replace('detail-dm','detail-yg')])
    assert.throws(()=>recipe.deckId(invalid));
});
test('reject private, deleted, incomplete, and malformed recipes',()=>{
  const invalid=publicDeck();
  invalid.fields.publish_status.stringValue='private';
  assert.throws(()=>recipe.parseDeck(invalid));
  invalid.fields.publish_status.stringValue='public';
  invalid.fields.deleted_at={integerValue:'1'};
  assert.throws(()=>recipe.parseDeck(invalid));
  invalid.fields.deleted_at={nullValue:null};
  invalid.fields.main_cards.arrayValue.values.pop();
  assert.throws(()=>recipe.parseDeck(invalid));
  invalid.fields.main_cards.arrayValue.values.push({});
  assert.throws(()=>recipe.parseDeck(invalid));
});
test('preserve multiplicity and order; copy only display fields',()=>{
  const deck=recipe.parseDeck(publicDeck());
  const info=[{main_card_id:2,name:'月'}, {main_card_id:1,name:'星',cost:0,card_text:'A<br>B',image_paths:['remote']}];
  const {title,cards}=recipe.resolve(deck,info);
  assert.equal(title,'サンプル');
  assert.equal(cards.length,40);
  assert.deepEqual(cards.slice(0,3).map(c=>c.name),['星','月','星']);
  assert.equal(cards[0].cost,'0');
  assert.equal(cards[0].text,'A\nB');
  assert.equal(cards[0].image_paths,undefined);
  assert.throws(()=>recipe.resolve(deck,info.slice(1)));
});
test('manual lists support counts, tab-separated effects and escaped newlines',()=>{
  const cards=recipe.manual('39× 星空\t行1\\n行2\n1x 山');
  assert.equal(cards[38].text,'行1\n行2');
  assert.equal(cards[39].name,'山');
  assert.throws(()=>recipe.manual('39x 空'));
  assert.throws(()=>recipe.manual('9000x 空'));
});
