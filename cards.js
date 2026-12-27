// Presentation metadata is separate from the manual table and its history.
const colors = {'光':'#ffd875','水':'#69c9ff','闇':'#dca3ff','火':'#ff8f78','自然':'#7be6ac','無色':'#c6d0e1'};
const prompts = [
  '手札を1枚、マナゾーンに置く。','山札の上から3枚を見て、1枚を手札に加える。',
  'マナゾーンのカードを1枚アンタップする。','墓地からカードを1枚選び、手札に戻す。',
  '山札の上から1枚を裏向きでシールドに重ねる。'
];
const sampleCards = sample.map((name,i)=>({
  name, text:prompts[i%5], cost:String(1+Math.floor(i/5)),
  colors:[['火','水','自然','闇','光'][i%5]], power:''
}));
let metadata = sampleCards.map(c=>({...c}));
function tint(info) {
  return colors[info.colors[0]] || colors['無色'];
}
function textFace(info) {
  const color=tint(info);
  const dots=info.colors.map(c=>'<i style="background:'+colors[c]+'"></i>').join('');
  return `<span class="paper" style="--ink:${color}">
    <span class="strip"><b>${escapeText(info.cost||'–')}</b>${dots}</span>
    <strong>${escapeText(info.name)}</strong>
    <span class="excerpt">${escapeText(info.text || 'テキスト未登録')}</span>
    ${info.power?'<small>'+escapeText(info.power)+'</small>':''}
  </span>`;
}
function summary(info) {
  const parts = [info.cost && 'コスト '+info.cost,info.colors.join(' / '),info.power && 'パワー '+info.power];
  return `<div class="summary" style="--ink:${tint(info)}">
    <div>${escapeText(parts.filter(Boolean).join('　'))}</div>
    <b>${escapeText(info.name)}</b><p>${escapeText(info.text||'効果テキストは未登録です。')}</p></div>`;
}
function viewText(card) {
  if (card.down) return;
  const info=metadata[card.id];
  openPanel('カード詳細',summary(info),[['テキストを編集',()=>{
    openPanel(info.name,'<label>効果テキスト<textarea id="cardText"></textarea></label><p>このデッキの同名カードすべてに反映します。</p>',[
      ['キャンセル',()=>viewText(card)],['保存',()=>{
        const value=$('#cardText').value.trim();
        for (const item of metadata) if(item.name===info.name) item.text=value;
        popup.close();
        render();
      },true]]);
    $('#cardText').value=info.text;
  }]]);
}
const peek=$('#peek');
let hoverTimer;
function hidePeek(){
  clearTimeout(hoverTimer);
  peek.hidden=true;
  peek.replaceChildren();
}
function hoverInfo(el,card){
  hidePeek();
  if(!card || card.down || dragging || popup.open) return;
  hoverTimer=setTimeout(()=>{
    if(!el.isConnected || dragging || popup.open || !el.matches(':hover')) return;
    peek.innerHTML=summary(metadata[card.id]);
    peek.hidden=false;
    const r=el.getBoundingClientRect();
    const x=r.right+12+peek.offsetWidth<=innerWidth?r.right+12:r.left-peek.offsetWidth-12;
    peek.style.left=Math.max(8,x)+'px';
    peek.style.top=Math.max(8,Math.min(innerHeight-peek.offsetHeight-8,r.top))+'px';
  },330);
}
main.addEventListener('mouseover',e=>{
  const el=e.target.closest('.card');
  if(el && !el.contains(e.relatedTarget)) hoverInfo(el,groupAt(locationOf(el)).cards[0]);
});
main.addEventListener('mouseout',e=>{
  const el=e.target.closest('.card');
  if(el && !el.contains(e.relatedTarget)) hidePeek();
});
for(const event of ['pointerdown','dragstart','scroll','keydown']) document.addEventListener(event,hidePeek,true);
window.addEventListener('blur',hidePeek);

function startDeck(title,cards) {
  metadata=cards.map(c=>({...c}));
  names=metadata.map(c=>c.name);
  for(const name of images.keys()) if(!names.includes(name)) setImage(name,null);
  $('#deckName').textContent=title;
  historyLog=new Table.History();
  popup.close();
  render();
}
function manualPanel(){
  openPanel('デッキを変更',`<p>1行に1枚、または「4× カード名」の形式で計40枚を入力します。名前の後にタブで区切って効果を書けます。</p>
    <label>カード名と効果テキスト<textarea id="names" spellcheck="false"></textarea></label>
    <small>開始すると現在の盤面と操作履歴がリセットされます。</small>`,
    [['URL読込',()=>urlPanel()],['サンプルを入力',()=>$('#names').value=sample.join('\n')],['このデッキで開始',()=>{
      try {
        const cards=Recipe.manual($('#names').value);
        const isSample=cards.every((c,i)=>c.name===sample[i]);
        const known=new Map(metadata.map(info=>[info.name,info]));
        for(const [i,c] of cards.entries()){
          const prev=known.get(c.name) || (isSample && sampleCards[i]);
          if(prev) cards[i]={...prev,text:c.text||prev.text};
        }
        startDeck(isSample?'サンプルデッキ':'マイデッキ',cards);
      } catch(err){$('#error').textContent=err.message}
    },true]]);
  $('#names').value=names.join('\n');
}
function urlPanel(){
  openPanel('公開デッキを読み込む',`<label>ガチまとめのデッキレシピURL
    <input id="recipe" type="url" placeholder="https://gachi-matome.com/deckrecipe-detail-dm/…" autocomplete="off"></label>
    <small>公開デッキとカード情報を DECK MAKER の配信先から取得します。画像は読み込みません。</small>
    <div id="review" aria-live="polite"></div>`,
    [['手入力',manualPanel],['読み込む',importDeck,true]]);
  const field=$('#recipe');
  field.focus();
  field.addEventListener('keydown',e=>{if(e.key==='Enter') importDeck()});
  field.oninput=()=>{ $('#review').replaceChildren(); $('#error').textContent=''; };
}
async function importDeck(){
  const field=$('#recipe');
  if(field.disabled) return;
  const review=$('#review');
  const button=$('#content > .actions .primary');
  const controller=new AbortController();
  const abort=()=>controller.abort();
  const timer=setTimeout(abort,16000);
  popup.addEventListener('close',abort,{once:true});
  field.disabled=button.disabled=true;
  $('#error').textContent='';
  review.textContent='デッキとカード情報を確認しています…';
  try {
    const {title,cards}=await Recipe.load(field.value.trim(),controller.signal);
    if(!field.isConnected || !popup.open) return;
    const counts=new Map();
    for(const c of cards) counts.set(c.name,(counts.get(c.name)||0)+1);
    review.innerHTML='<b>'+escapeText(title)+'</b>　'+counts.size+'種類・計40枚'+
      '<ul>'+Array.from(counts,([name,n])=>'<li><span>'+escapeText(name)+'</span><b>'+n+'枚</b></li>').join('')+'</ul>'+
      '<small>開始すると現在の盤面と操作履歴がリセットされます。</small>';
    const missing=cards.filter(c=>!c.text).length;
    if(missing) review.append(document.createTextNode('効果テキスト未登録 '+missing+'枚'));
    review.append(makeButton('このデッキで開始',()=>startDeck(title,cards),true));
  } catch(error){
    if(!field.isConnected || !popup.open) return;
    review.textContent='';
    $('#error').textContent=error.name==='AbortError'?'読み込みがタイムアウトしました。再試行してください。':
      error instanceof TypeError || error instanceof SyntaxError ? '通信に失敗しました。接続を確認して再試行するか、手入力してください。':error.message;
  } finally {
    clearTimeout(timer);
    popup.removeEventListener('close',abort);
    field.disabled=button.disabled=false;
  }
}
$('#custom').onclick=manualPanel;
$('#loadUrl').onclick=urlPanel;
render();
