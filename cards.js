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
let mainDeckCards = sampleCards.map(c=>({...c}));
let grDeckCards = [];
let spatialDeckCards = [];
let metadata = [...mainDeckCards];

function tint(info) {
  return colors[info.colors?.[0]] || colors['無色'];
}
function textFace(info, side=0) {
  const color=tint(info);
  const dots=(info.colors||[]).map(c=>'<i style="background:'+colors[c]+'"></i>').join('');
  const parts = side > 0 && info.name.includes('/') ? info.name.split(/\s*\/\s*/).filter(Boolean) : null;
  const shownName = parts?.[side] || info.name;
  const sideBadge = side > 0 ? `<small class="sideTag">裏面 ${side+1}</small>` : '';
  return `<span class="paper" style="--ink:${color}">
    <span class="strip"><b>${escapeText(info.cost||'–')}</b>${sideBadge}${dots}</span>
    <strong>${escapeText(shownName)}</strong>
    <span class="excerpt">${escapeText(info.text || 'テキスト未登録')}</span>
    ${info.power?'<small>'+escapeText(info.power)+'</small>':''}
  </span>`;
}
function summary(info) {
  const parts = [info.cost!=='' && info.cost!=null && 'コスト '+info.cost,(info.colors||[]).join(' / '),info.power!=='' && info.power!=null && 'パワー '+info.power];
  return `<div class="summary" style="--ink:${tint(info)}">
    <div>${escapeText(parts.filter(Boolean).join('　'))}</div>
    <b>${escapeText(info.name)}</b><p>${escapeText(info.text||'効果テキストは未登録です。')}</p></div>`;
}
function syncSavedMetadata() {
  if(!activeDeckId) return;
  const mLen = mainDeckCards.length, gLen = grDeckCards.length;
  mainDeckCards = metadata.slice(0, mLen).map(c=>({...c}));
  grDeckCards = metadata.slice(mLen, mLen + gLen).map(c=>({...c}));
  spatialDeckCards = metadata.slice(mLen + gLen).map(c=>({...c}));
  DeckStore.updateCards(activeDeckId, {
    cards: mainDeckCards,
    grCards: grDeckCards,
    spatialCards: spatialDeckCards
  });
}
function viewText(card) {
  if (card.down) return;
  const info=metadata[card.id];
  openPanel('カード詳細',summary(info),[['テキストを編集',()=>{
    openPanel(info.name,'<label>効果テキスト<textarea id="cardText"></textarea></label><p>このデッキの同名カードすべてに反映します。</p>',[
      ['キャンセル',()=>viewText(card)],['保存',()=>{
        const value=$('#cardText').value.trim();
        for (const item of metadata) if(item.name===info.name) item.text=value;
        syncSavedMetadata();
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
function showPeekSummary(el, info) {
  hidePeek();
  const blockedPopup=popup.open && !popup.classList.contains('floating');
  if(!info || dragging || blockedPopup) return;
  hoverTimer=setTimeout(()=>{
    if(!el.isConnected || dragging || (popup.open && !popup.classList.contains('floating')) || !el.matches(':hover')) return;
    peek.innerHTML=summary(info);
    peek.hidden=false;
    const r=el.getBoundingClientRect();
    const x=r.right+12+peek.offsetWidth<=innerWidth?r.right+12:r.left-peek.offsetWidth-12;
    peek.style.left=Math.max(8,x)+'px';
    peek.style.top=Math.max(8,Math.min(innerHeight-peek.offsetHeight-8,r.top))+'px';
  },330);
}
function hoverInfo(el,card,reveal=false){
  hidePeek();
  if(!card || (card.down && !reveal)) return;
  showPeekSummary(el, metadata[card.id]);
}
main.addEventListener('mouseover',e=>{
  const bossEl=e.target.closest('[data-boss-info]');
  if(bossEl && !bossEl.contains(e.relatedTarget)) {
    return showPeekSummary(bossEl, bossCatalog[bossEl.dataset.bossInfo]);
  }
  const el=e.target.closest('.piece[data-index] .card');
  if(el && !el.contains(e.relatedTarget)) hoverInfo(el,groupAt(locationOf(el)).cards[0]);
});
main.addEventListener('mouseout',e=>{
  const bossEl=e.target.closest('[data-boss-info]');
  if(bossEl && !bossEl.contains(e.relatedTarget)) return hidePeek();
  const el=e.target.closest('.piece[data-index] .card');
  if(el && !el.contains(e.relatedTarget)) hidePeek();
});
popup.addEventListener('mouseover',e=>{
  const el=e.target.closest('.list button[data-card-id]');
  if(el && !el.contains(e.relatedTarget)) hoverInfo(el,{id:Number(el.dataset.cardId),down:false},true);
});
popup.addEventListener('mouseout',e=>{
  const el=e.target.closest('.list button[data-card-id]');
  if(el && !el.contains(e.relatedTarget)) hidePeek();
});
for(const event of ['pointerdown','dragstart','scroll','keydown']) document.addEventListener(event,hidePeek,true);
window.addEventListener('blur',hidePeek);

const DeckStore = (() => {
  const listKey='deckroom:decks', activeKey='deckroom:active', maxDecks=100;
  function cleanCard(c, defaultKind='') {
    if(typeof c?.name!=='string' || !c.name.trim()) return null;
    const codes=Array.isArray(c.codes)?c.codes.filter(v=>typeof v==='string'&&/^[\w-]+\.(?:jpe?g|png|webp)$/i.test(v)):[];
    const kind = defaultKind || (c.kind === 'gr' || c.kind === 'spatial' ? c.kind : '');
    return {
      name:c.name.trim(),
      text:typeof c.text==='string'?c.text:'',
      colors:Array.isArray(c.colors)?c.colors.filter(v=>typeof v==='string'&&colors[v]):[],
      cost:c.cost==null?'':String(c.cost),
      power:c.power==null?'':String(c.power),
      ...(codes.length?{codes}:{}),
      ...(kind?{kind}:{}),
      ...(c.cardId?{cardId:String(c.cardId)}:{})
    };
  }
  function cleanZone(arr, maxLen, kind='') {
    if(!Array.isArray(arr) || arr.length > maxLen) return null;
    const out = arr.map(c => cleanCard(c, kind));
    return out.some(c => !c) ? null : out;
  }
  function list() {
    try {
      const raw=JSON.parse(localStorage.getItem(listKey)||'[]');
      if(!Array.isArray(raw)) return [];
      const out=[];
      for(const d of raw){
        if(typeof d?.id!=='string' || !Array.isArray(d.cards) || d.cards.length<40 || d.cards.length>60) continue;
        const cards=cleanZone(d.cards, 60);
        const grCards=cleanZone(d.grCards||[], 12, 'gr');
        const spatialCards=cleanZone(d.spatialCards||[], 8, 'spatial');
        if(!cards || !grCards || !spatialCards) continue;
        out.push({
          id:d.id,
          title:typeof d.title==='string'&&d.title.trim()?d.title.trim():'マイデッキ',
          url:typeof d.url==='string'?d.url:'',
          customTitle:Boolean(d.customTitle),
          zeron:Boolean(d.zeron),
          dorumagedon:Boolean(d.dorumagedon),
          updatedAt:Number(d.updatedAt)||0,
          cards,
          grCards,
          spatialCards
        });
      }
      return out;
    } catch { return []; }
  }
  function write(decks) {
    try { localStorage.setItem(listKey,JSON.stringify(decks.slice(0,maxDecks))); } catch {}
  }
  function setActive(id) {
    try {
      if(id) localStorage.setItem(activeKey,id);
      else localStorage.removeItem(activeKey);
    } catch {}
  }
  function active() {
    try {
      const id=localStorage.getItem(activeKey);
      return id ? list().find(d=>d.id===id)||null : null;
    } catch { return null; }
  }
  function save({id,title,cards,grCards=[],spatialCards=[],zeron=false,dorumagedon=false,url='',customTitle=false}) {
    const cleanMain=cleanZone(cards, 60);
    const cleanGr=cleanZone(grCards, 12, 'gr');
    const cleanSpatial=cleanZone(spatialCards, 8, 'spatial');
    if(!cleanMain || cleanMain.length<40 || !cleanGr || !cleanSpatial) return null;
    const decks=list();
    const prev=decks.find(d=>d.id===id);
    const keepCustom=prev?.customTitle && !customTitle;
    const entry={
      id,
      title:(keepCustom ? prev.title : title.trim()) || 'マイデッキ',
      url:url || prev?.url || '',
      customTitle:Boolean(customTitle || prev?.customTitle),
      zeron:Boolean(zeron),
      dorumagedon:Boolean(dorumagedon),
      updatedAt:Date.now(),
      cards:cleanMain,
      grCards:cleanGr,
      spatialCards:cleanSpatial
    };
    write([entry,...decks.filter(d=>d.id!==id)]);
    setActive(id);
    return entry;
  }
  function updateCards(id,{cards,grCards=[],spatialCards=[]}) {
    const decks=list();
    const idx=decks.findIndex(d=>d.id===id);
    if(idx<0) return;
    const cleanMain=cleanZone(cards, 60);
    const cleanGr=cleanZone(grCards, 12, 'gr');
    const cleanSpatial=cleanZone(spatialCards, 8, 'spatial');
    if(!cleanMain || cleanMain.length<40 || !cleanGr || !cleanSpatial) return;
    decks[idx]={...decks[idx],cards:cleanMain,grCards:cleanGr,spatialCards:cleanSpatial,updatedAt:Date.now()};
    write(decks);
  }
  function rename(id,title) {
    const nextTitle=title.trim();
    if(!nextTitle) return null;
    const decks=list();
    const idx=decks.findIndex(d=>d.id===id);
    if(idx<0) return null;
    decks[idx]={...decks[idx],title:nextTitle,customTitle:true,updatedAt:Date.now()};
    write(decks);
    return decks[idx];
  }
  function remove(id) {
    write(list().filter(d=>d.id!==id));
    try { if(localStorage.getItem(activeKey)===id) localStorage.removeItem(activeKey); } catch {}
  }
  return {list,active,setActive,save,updateCards,rename,remove};
})();

let activeDeckId='';
function isSampleDeck(cards, extra={}) {
  return !extra.zeron && !extra.dorumagedon && !(extra.grCards?.length) && !(extra.spatialCards?.length) &&
    cards.length===40 && cards.every((c,i)=>c.name===sample[i]);
}
function manualDeckId(cards, extra={}) {
  return [
    'cards:'+cards.map(c=>c.name).join('\n'),
    'gr:'+(extra.grCards||[]).map(c=>c.name).join('\n'),
    'sp:'+(extra.spatialCards||[]).map(c=>c.name).join('\n'),
    extra.zeron?'z1':'z0',
    extra.dorumagedon?'d1':'d0'
  ].join('|');
}
function updateSavedDeckButton() {
  const n=DeckStore.list().length;
  const btn=$('#savedDecks');
  if(!btn) return;
  btn.innerHTML='保存デッキ'+(n?`<span class="pill">${n}</span>`:'');
}

function startDeck(title,cards,opts={}) {
  mainDeckCards = cards.map(c=>({...c}));
  grDeckCards = (opts.grCards||[]).map(c=>({...c,kind:'gr'}));
  spatialDeckCards = (opts.spatialCards||[]).map(c=>({...c,kind:'spatial'}));
  const zeron = Boolean(opts.zeron);
  const dorumagedon = Boolean(opts.dorumagedon);
  metadata = [...mainDeckCards, ...grDeckCards, ...spatialDeckCards];
  names = metadata.map(c=>c.name);
  codeImages.clear();
  for(const name of [...images.keys()]) {
    if(!names.includes(name) || !images.get(name).startsWith('blob:')) setImage(name,null);
  }
  let displayTitle=title;
  const extraOpts = {grCards:grDeckCards, spatialCards:spatialDeckCards, zeron, dorumagedon};
  if(opts.save!==false && !isSampleDeck(mainDeckCards, extraOpts)){
    const id=opts.id || manualDeckId(mainDeckCards, extraOpts);
    const saved=DeckStore.save({
      id, title, cards:mainDeckCards, grCards:grDeckCards, spatialCards:spatialDeckCards,
      zeron, dorumagedon, url:opts.url||'', customTitle:Boolean(opts.customTitle)
    });
    activeDeckId=saved?.id||'';
    if(saved) displayTitle=saved.title;
  } else {
    activeDeckId=opts.id||'';
    DeckStore.setActive(activeDeckId);
  }
  updateSavedDeckButton();
  $('#deckName').textContent=displayTitle;
  historyLog=new Table.History({
    main: mainDeckCards.length,
    gr: grDeckCards.length,
    spatial: spatialDeckCards.length,
    zeron,
    dorumagedon
  });
  popup.close();
  render();
  syncImages();
}

function savedDecksPanel() {
  const currentTitle=$('#deckName').textContent;
  openPanel('保存デッキ',`
    <div class="row">
      <input id="saveTitle" type="text" maxlength="60" placeholder="デッキ名を入力して保存">
      <button id="saveCurrent" type="button">現在のデッキを保存</button>
    </div>
    <input id="deckFilter" type="search" placeholder="デッキ名・カード名で検索" autocomplete="off">
    <output id="deckStatus"></output>
    <div id="deckList" class="deckList"></div>`,
    [['URL読込',urlPanel],['手入力',manualPanel],['閉じる',()=>popup.close(),true]]);
  $('#saveTitle').value=currentTitle==='サンプルデッキ'?'':currentTitle;
  let editingId='';

  function renderDecks() {
    const box=$('#deckList');
    if(!box?.isConnected) return;
    box.replaceChildren();
    const q=($('#deckFilter')?.value||'').normalize('NFKC').trim().toLowerCase();
    const all=DeckStore.list();
    if($('#deckFilter')) $('#deckFilter').hidden=all.length<2 && !q;
    const matched=all.filter(d=>{
      if(!q) return true;
      const allNames = [...d.cards, ...d.grCards, ...d.spatialCards].map(c=>c.name).join('\n');
      return (d.title+'\n'+allNames).normalize('NFKC').toLowerCase().includes(q);
    });
    if(!matched.length){
      const emptyMsg=document.createElement('p');
      emptyMsg.className='emptyDecks';
      emptyMsg.textContent=all.length?'一致する保存デッキがありません。':'URL読込や手入力で開始したデッキがここに自動保存されます。';
      box.append(emptyMsg);
      return;
    }
    for(const d of matched){
      const row=document.createElement('div');
      row.className='deckRow'+(d.id===activeDeckId?' current':'');
      if(editingId===d.id){
        const input=document.createElement('input');
        input.type='text';
        input.className='renameInput';
        input.maxLength=60;
        input.value=d.title;
        const commitRename=()=>{
          const updated=DeckStore.rename(d.id,input.value);
          if(!updated){ $('#error').textContent='デッキ名を入力してください。'; return; }
          $('#error').textContent='';
          if(d.id===activeDeckId) $('#deckName').textContent=updated.title;
          editingId='';
          renderDecks();
        };
        input.onkeydown=e=>{
          if(e.key==='Enter') commitRename();
          if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); editingId=''; renderDecks(); }
        };
        row.append(input,makeButton('保存',commitRename,true),makeButton('戻す',()=>{ editingId=''; renderDecks(); }));
        box.append(row);
        requestAnimationFrame(()=>input.focus());
        continue;
      }
      const counts=new Map();
      for(const c of d.cards) counts.set(c.name,(counts.get(c.name)||0)+1);
      const preview=[...counts.keys()].slice(0,4).join('、')+(counts.size>4?' ほか':'');
      const badges = [
        d.id===activeDeckId ? '<span class="tag">使用中</span>' : '',
        d.zeron ? '<span class="tag advTag">零龍</span>' : '',
        d.grCards.length ? `<span class="tag advTag">GR ${d.grCards.length}</span>` : '',
        d.spatialCards.length ? `<span class="tag advTag">超次元 ${d.spatialCards.length}</span>` : '',
        d.dorumagedon ? '<span class="tag advTag">ドルマゲドン</span>' : '',
        d.url ? '<span class="tag subtle">URL</span>' : ''
      ].join('');
      const info=document.createElement('div');
      info.className='deckMeta';
      info.innerHTML=`<div class="deckTitle"><b>${escapeText(d.title)}</b>${badges}</div>
        <small>${counts.size}種類・${d.cards.length}枚｜${escapeText(preview)}</small>`;
      const actions=document.createElement('div');
      actions.className='deckActions';
      actions.append(
        makeButton('使う',()=>startDeck(d.title,d.cards,{
          id:d.id, url:d.url, grCards:d.grCards, spatialCards:d.spatialCards,
          zeron:d.zeron, dorumagedon:d.dorumagedon, save:false
        }),d.id!==activeDeckId),
        makeButton('名前変更',()=>{ editingId=d.id; renderDecks(); }),
        makeButton('削除',()=>{
          if(activeDeckId===d.id) activeDeckId='';
          DeckStore.remove(d.id);
          updateSavedDeckButton();
          renderDecks();
        })
      );
      row.append(info,actions);
      box.append(row);
    }
  }

  $('#saveCurrent').onclick=()=>{
    const name=$('#saveTitle').value.trim() || (currentTitle==='サンプルデッキ'?'サンプル保存':currentTitle);
    const existing=DeckStore.list().find(d=>d.title===name);
    const id=existing ? existing.id : 'saved:'+Date.now().toString(36);
    const cfg = historyLog.config;
    const saved=DeckStore.save({
      id, title:name, cards:mainDeckCards, grCards:grDeckCards, spatialCards:spatialDeckCards,
      zeron:cfg.zeron, dorumagedon:cfg.dorumagedon, customTitle:true
    });
    if(saved){
      activeDeckId=saved.id;
      $('#deckName').textContent=saved.title;
      $('#deckStatus').textContent=`「${saved.title}」を保存しました。`;
      updateSavedDeckButton();
      renderDecks();
    }
  };
  $('#saveTitle').onkeydown=e=>{ if(e.key==='Enter') $('#saveCurrent').click(); };
  $('#deckFilter').oninput=renderDecks;
  renderDecks();
}

function formatDeckLines(list) {
  return list.map(c => c.name).join('\n');
}

function manualPanel(){
  const currentTitle=$('#deckName').textContent;
  const cfg = historyLog.config;
  const hasAdv = cfg.zeron || cfg.dorumagedon || grDeckCards.length > 0 || spatialDeckCards.length > 0;
  openPanel('デッキを変更',`<p>1行に1枚、または「4× カード名」の形式でメイン40枚を入力します。名前の後にタブで区切って効果を書けます。</p>
    <label>デッキ名（任意）<input id="manualTitle" type="text" maxlength="60" placeholder="マイデッキ"></label>
    <label>メインデッキ（カード名と効果テキスト）<textarea id="names" spellcheck="false"></textarea></label>
    <details id="advanceBox" class="advDetails" ${hasAdv?'open':''}>
      <summary>アドバンス設定（零龍・超GR・超次元・ドルマゲドン）</summary>
      <div class="advGrid">
        <div class="row">
          <label class="checkRow"><input type="checkbox" id="useZeron" ${cfg.zeron?'checked':''}>零龍（滅亡の起源 零無）</label>
          <label class="checkRow"><input type="checkbox" id="useDorumagedon" ${cfg.dorumagedon?'checked':''}>ドルマゲドンX</label>
        </div>
        <label>超GRゾーン（最大12枚・例：<code>2× ゴルドンゴルドー</code>）<textarea id="grNames" class="shortArea" spellcheck="false"></textarea></label>
        <label>超次元ゾーン（最大8枚）<textarea id="spatialNames" class="shortArea" spellcheck="false"></textarea></label>
      </div>
    </details>
    <small>開始すると現在の盤面と操作履歴がリセットされ、保存デッキに記録されます。</small>`,
    [['保存デッキ',savedDecksPanel],['URL読込',()=>urlPanel()],['サンプルを入力',()=>{
      $('#names').value=sample.join('\n');
      $('#manualTitle').value='';
      $('#grNames').value='';
      $('#spatialNames').value='';
      $('#useZeron').checked=false;
      $('#useDorumagedon').checked=false;
    }],['このデッキで開始',()=>{
      try {
        const grCards=Recipe.manualExtra($('#grNames').value, 12, '超GRゾーン', 'gr');
        const spatialCards=Recipe.manualExtra($('#spatialNames').value, 8, '超次元ゾーン', 'spatial');
        const cards=Recipe.manual($('#names').value, spatialCards.length > 0);
        const zeron=$('#useZeron').checked;
        const dorumagedon=$('#useDorumagedon').checked;
        const known=new Map(metadata.map(info=>[info.name,info]));
        const isSample=isSampleDeck(cards, {grCards, spatialCards, zeron, dorumagedon});
        const enrich = (list, kind='', sampleFallback=false) => list.map((c,i)=>{
          const prev=known.get(c.name) || (sampleFallback && sampleCards[i]);
          return prev ? {...prev, ...(kind?{kind}:{}), text:c.text||prev.text} : c;
        });
        const nextMain = enrich(cards, '', isSample);
        const nextGr = enrich(grCards, 'gr');
        const nextSpatial = enrich(spatialCards, 'spatial');
        const customName=$('#manualTitle').value.trim();
        const title=customName || (isSample?'サンプルデッキ':'マイデッキ');
        startDeck(title, nextMain, {
          grCards: nextGr,
          spatialCards: nextSpatial,
          zeron,
          dorumagedon,
          save: !isSample || Boolean(customName),
          customTitle: Boolean(customName)
        });
      } catch(err){$('#error').textContent=err.message}
    },true]]);
  $('#manualTitle').value=currentTitle==='サンプルデッキ'||currentTitle==='マイデッキ'?'':currentTitle;
  $('#names').value=formatDeckLines(mainDeckCards);
  $('#grNames').value=formatDeckLines(grDeckCards);
  $('#spatialNames').value=formatDeckLines(spatialDeckCards);
}
function urlPanel(){
  openPanel('公開デッキを読み込む',`<label>ガチまとめのデッキレシピURL
    <input id="recipe" type="url" placeholder="https://gachi-matome.com/deckrecipe-detail-dm/…" autocomplete="off"></label>
    <small>公開デッキ（メイン・超GR・超次元・零龍・ドルマゲドン）を取得します。開始したデッキは自動保存されます。</small>
    <div id="review" aria-live="polite"></div>`,
    [['保存デッキ',savedDecksPanel],['手入力',manualPanel],['読み込む',importDeck,true]]);
  const field=$('#recipe');
  field.focus();
  field.addEventListener('keydown',e=>{if(e.key==='Enter') importDeck()});
  field.oninput=()=>{ $('#review').replaceChildren(); $('#error').textContent=''; };
}
function summarizeCounts(list, prefix='') {
  const counts=new Map();
  for(const c of list) counts.set(c.name,(counts.get(c.name)||0)+1);
  return Array.from(counts,([name,n])=>`<li><span>${prefix?`<i class="zoneChip">${prefix}</i>`:''}${escapeText(name)}</span><b>${n}枚</b></li>`).join('');
}
async function importDeck(){
  const field=$('#recipe');
  if(field.disabled) return;
  const rawUrl=field.value.trim();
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
    const loaded=await Recipe.load(rawUrl,controller.signal);
    if(!field.isConnected || !popup.open) return;
    const {title,cards,grCards=[],spatialCards=[],zeron=false,dorumagedon=false}=loaded;
    const id='url:'+Recipe.deckId(rawUrl);
    const counts=new Map();
    for(const c of cards) counts.set(c.name,(counts.get(c.name)||0)+1);
    const extras = [
      grCards.length && `超GR ${grCards.length}枚`,
      spatialCards.length && `超次元 ${spatialCards.length}枚`,
      zeron && '零龍',
      dorumagedon && 'ドルマゲドン'
    ].filter(Boolean);
    const summaryText = `${counts.size}種類・計${cards.length}枚` + (extras.length ? `（＋${extras.join('・')}）` : '');
    const itemsHtml = summarizeCounts(cards) + summarizeCounts(grCards,'GR') + summarizeCounts(spatialCards,'超次元');
    review.innerHTML='<b>'+escapeText(title)+'</b>　'+escapeText(summaryText)+
      '<ul>'+itemsHtml+'</ul>'+
      '<small>開始すると現在の盤面と操作履歴がリセットされ、保存デッキに記録されます。</small>';
    const missing=[...cards,...grCards,...spatialCards].filter(c=>!c.text).length;
    if(missing) review.append(document.createTextNode('効果テキスト未登録 '+missing+'枚'));
    review.append(makeButton('このデッキで開始',()=>startDeck(title,cards,{
      id, url:rawUrl, grCards, spatialCards, zeron, dorumagedon
    }),true));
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
$('#savedDecks').onclick=savedDecksPanel;
updateSavedDeckButton();
const restoredDeck=DeckStore.active();
if(restoredDeck) {
  startDeck(restoredDeck.title, restoredDeck.cards, {
    id:restoredDeck.id, url:restoredDeck.url,
    grCards:restoredDeck.grCards, spatialCards:restoredDeck.spatialCards,
    zeron:restoredDeck.zeron, dorumagedon:restoredDeck.dorumagedon,
    save:false
  });
} else {
  render();
  syncImages();
}
