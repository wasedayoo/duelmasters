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
  assert.equal(recipe.deckId(url.replace(id,id.toUpperCase())),id);
  const alphaId='VOXEDui5qG3aXl8GDENr';
  assert.equal(recipe.deckId(url.replace(id,alphaId)),alphaId);
  for(const invalid of [url.replace('.com/','.com.example.com/'),url.replace(id,'x'),url.replace('https','http'),
      url+'&tcgrevo_deck_maker_deck_id='+id,'',url.replace('detail-dm','detail-yg'),url.replace(id,'../VOXEDui5qG3aXl8G')])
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
test('filename matching absorbs filesystem-unsafe symbols, width differences, and unambiguous twin-impact halves',()=>{
  const match=recipe.nameMatcher([
    '支配の精霊ペルフェクト / ギャラクシー・チャージャー',
    '「正義星帝」 <ライオネル.Star>',
    '"魔神轟怒"万軍投',
    '禁断 ～封印されしX～',
    '闘争類拳嘩目 ステゴロ・カイザー / お清めシャラップ',
    '闘争類拳嘩目 ステゴロ・カイザー / 湿地シールド'
  ]);
  assert.equal(match('支配の精霊ペルフェクト_ギャラクシー・チャージャー.png'),'支配の精霊ペルフェクト / ギャラクシー・チャージャー');
  assert.equal(match('cards/支配の精霊ペルフェクト／ギャラクシー・チャージャー.webp'),'支配の精霊ペルフェクト / ギャラクシー・チャージャー');
  assert.equal(match('支配の精霊ペルフェクト.jpg'),'支配の精霊ペルフェクト / ギャラクシー・チャージャー');
  assert.equal(match('「正義星帝」 _ライオネル.star_.png'),'「正義星帝」 <ライオネル.Star>');
  assert.equal(match('”魔神轟怒”万軍投.jpeg'),'"魔神轟怒"万軍投');
  assert.equal(match('禁断 〜封印されしx〜.png'),'禁断 ～封印されしX～');
  assert.equal(match('お清めシャラップ.png'),'闘争類拳嘩目 ステゴロ・カイザー / お清めシャラップ');
  assert.equal(match('闘争類拳嘩目 ステゴロ・カイザー.png'),null);
  assert.equal(match('.DS_Store'),null);
  assert.equal(match('不一致.png'),null);
});
test('card number codes from deck and catalogue match card number filenames cleanly',()=>{
  const raw=publicDeck();
  raw.fields.main_cards.arrayValue.values[0].mapValue.fields.large_image_url={stringValue:'card100131417_1.jpg'};
  const deck=recipe.parseDeck(raw);
  const info=[
    {main_card_id:1,name:'ロジック・サークル',image_paths:['card100001670_1.jpg','https://evil.example/a.jpg']},
    {main_card_id:2,name:'ドリル・スコール',image_paths:['card73712493_1.jpg']}
  ];
  const {cards}=recipe.resolve(deck,info);
  assert.deepEqual(cards[0].codes,['card100131417_1.jpg','card100001670_1.jpg']);
  const match=recipe.nameMatcher(cards);
  assert.equal(match('card100131417_1.jpg'),'ロジック・サークル');
  assert.equal(match('100131417.png'),'ロジック・サークル');
  assert.equal(match('card73712493_1.jpg'),'ドリル・スコール');
  assert.equal(match('73712493.webp'),'ドリル・スコール');
});
test('advance deck recipes parse and resolve GR, Hyperspatial, Zeron, and Dorumagedon',()=>{
  const raw=publicDeck();
  raw.fields.zeron={booleanValue:true};
  raw.fields.dorumagedon={booleanValue:true};
  raw.fields.gr_cards={arrayValue:{values:Array.from({length:12},()=>({
    mapValue:{fields:{main_card_id:{integerValue:'10'},large_image_url:{stringValue:'card100146573_1.jpg'}}}
  }))}};
  raw.fields.hyper_spatial_cards={arrayValue:{values:[{
    mapValue:{fields:{main_card_id:{integerValue:'20'},large_image_url:{stringValue:'card100204962_1.jpg'}}}
  }]}};
  const deck=recipe.parseDeck(raw);
  assert.equal(deck.zeron,true);
  assert.equal(deck.dorumagedon,true);
  assert.equal(deck.gr.ids.length,12);
  assert.equal(deck.spatial.ids.length,1);
  const resolved=recipe.resolve(deck,[
    {main_card_id:1,name:'星'},
    {main_card_id:2,name:'月'},
    {main_card_id:10,name:'ゴルドンゴルドー'},
    {main_card_id:20,name:'勝利のプリンプリン/唯我独尊ガイアール・オレドラゴン',image_paths:['card100003833_1.jpg','card100003833_2.jpg']}
  ]);
  assert.equal(resolved.grCards.length,12);
  assert.equal(resolved.grCards[0].kind,'gr');
  assert.equal(resolved.spatialCards.length,1);
  assert.equal(resolved.spatialCards[0].kind,'spatial');
  assert.equal(resolved.zeron,true);
  assert.equal(resolved.dorumagedon,true);
});
