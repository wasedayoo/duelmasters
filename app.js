const $ = selector => document.querySelector(selector);
const paths = {
  undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8', redo:'m15 5 6 6-6 6m5-6H10q-7 0-7 8',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7', down:'m6 9 6 6 6-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  battle:'M3 3h4l13 14-3 3L3 7zM16 21l5-5M4 17l4-4m5-5 4-5h4v4l-5 4M3 16l5 5m-3-2-2 2m16-2 2 2',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6z',
  mana:'M13 2 4 14h7l-1 8 10-13h-8z',
  hand:'M3 18 1 6l4-1m2 14L6 4h5m1 15 3-15 8 2-3 15z',
  deck:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  grave:'M5 20V9a7 7 0 0 1 14 0v11M2 21h20M9 10h6m-5 4h4',
  temp:'M9 3H4v5m11-5h5v5M4 16v5h5m11-5v5h-5M8 12h8m-4-4v8',
  drag:'m4 3 5 17 3-7 7-3zM13 14l6 6',
  shuffle:'M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const titles = {battle:'バトルゾーン',shield:'シールドゾーン',mana:'マナゾーン',hand:'手札',
  deck:'山札',grave:'墓地',temp:'どこでもないゾーン'};
const empty = {battle:'カードを置いてバトルゾーンへ',mana:'手札からドラッグしてマナへ',
  temp:'山札から移してカードを確認',grave:'',hand:'手札なし',deck:'山札なし',shield:'シールドなし'};
const suits = ['朝焼け','星の海','翠の森','宵の月','砂の丘'];
const sample = Array.from({length:40}, (_, i) => suits[i%5] + ' ' + (Math.floor(i/5)+1));
let names = sample;
// Local object URLs are shared by all copies of the same card, outside board history.
const images = new Map();
let historyLog = new Table.History();
let selected = null;
let dragging = null;
const popup = $('#popup');
const content = $('#content');
const escapeText = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const label = c => c.down ? '裏向き' : names[c.id];
const groupAt = s => historyLog.state[s.from][s.index];

const back = `<svg viewBox="0 0 100 140" aria-hidden="true">
<rect width="100" height="140" rx="9" fill="#182f56"/>
<rect x="2" y="2" width="96" height="136" rx="8" stroke="#668ac3" fill="none"/>
<g fill="none" stroke="#4872a2" stroke-width=".65">
${Array.from({length:11},(_,i)=>`<path d="M8 ${10+i*3} 92 ${100+i*3}M8 ${100+i*3} 92 ${10+i*3}"/>`).join('')}
<rect x="7" y="7" width="86" height="126" rx="5"/>
<circle cx="50" cy="70" r="32" fill="#172e54"/><circle cx="50" cy="70" r="28"/>
</g>
<path fill="#a2d9ff" d="M50 38 55 64 71 70 55 76 50 102 45 76 29 70 45 64Z"/>
<path fill="#548ccf" d="m50 58 14-3-4 15 4 15-14-4-14 4 4-15-4-15z"/>
<path fill="#d0edff" d="m50 48 4 18 14 4-14 4-4 18-4-18-14-4 14-4zM50 9l3 5-3 5-3-5zM50 121l3 5-3 5-3-5z"/>
</svg>`;
function art(c) {
  if (c.down) return back;
  const url = images.get(names[c.id]);
  if (url) return `<img class="face" draggable="false" src="${url}" alt="">`;
  return textFace(metadata[c.id]);
}
function piece(z,p,i) {
  const many = p.cards.length > 1;
  const stacked = many || z==='deck' && historyLog.state.deck.length>1;
  return `<div data-index="${i}" class="piece${p.tapped?' tapped':''}${stacked?' stacked':''}">
  <button class="card" draggable="true" aria-label="${titles[z]} ${i+1}・${escapeText(label(p.cards[0]))}${many?'・束全体':''}">${art(p.cards[0])}</button>
  ${many?`<button class="badge" title="束を展開" aria-label="束を展開">${icon('deck')}${p.cards.length}</button>`:''}</div>`;
}
function render(message='') {
  hidePeek();
  if(popup.open && popup.classList.contains('floating')) popup.close();
  const state = historyLog.state;
  for (const z of Table.zones) {
    const zone = $('[data-zone="'+z+'"]');
    const groups = state[z];
    const shown = z==='deck'?groups.slice(0,1):z==='grave'?groups.slice(-1):groups;
    const total = groups.reduce((n,g)=>n+g.cards.length,0);
    const count = groups.length+(total!==groups.length?' / '+total+'枚':'');
    const cards = shown.map((g,i)=>piece(z,g,z==='grave'?groups.length-1:i)).join('');
    let actions = '';
    if (z==='deck') actions = `<div class="actions">
      <button id="draw" ${total?'':'disabled'}>1枚引く</button>
      <button id="take" ${total?'':'disabled'}>上から移動</button>
      <button id="shuffle" ${total>1?'':'disabled'}>${icon('shuffle')}シャッフル</button></div>`;
    if (z==='grave') actions = `<div class="actions"><button id="browse" ${total?'':'disabled'}>一覧を見る</button></div>`;
    const multi=z==='temp' && total>1?'<button id="multi">複数選択</button>':'';
    zone.innerHTML = `<h2>${icon(z)}${titles[z]} <span class="counter">${count}</span>${multi}</h2>
      <div class="cards">${cards||`<div class="empty">${icon(z)}${empty[z]}</div>`}</div>${actions}`;
  }
  $('#undo').disabled = !historyLog.past.length;
  $('#redo').disabled = !historyLog.future.length;
  choose(null,message);
}
function choose(s,message='') {
  selected=s;
  document.querySelectorAll('.selected').forEach(e=>{
    e.classList.remove('selected');
    delete e.dataset.order;
  });
  if($('#multi')) $('#multi').textContent=s?.indices?'選択終了':'複数選択';
  const bar = $('#bar');
  if (!s) {
    bar.innerHTML = icon('drag') + (message||'カードをドラッグ、またはカードと移動先を順にクリック')+
      '<div class="space"></div>操作方法　<b>?</b>';
    return;
  }
  if(s.indices) {
    s.indices.forEach((index,i)=>{
      const el=$('[data-zone="temp"] [data-index="'+index+'"]');
      el.classList.add('selected');
      el.dataset.order=i+1;
    });
    bar.innerHTML='<b>'+s.indices.length+'枚選択中</b>移動する順に選び、移動先をクリック<div class="space"></div>';
    bar.append(makeButton('すべて選択',()=>choose({from:'temp',index:0, indices:historyLog.state.temp.map((_,i)=>i)})),
      makeButton('選択解除',()=>choose(null)));
    return;
  }
  const {from,index,part}=s;
  const group=groupAt(s);
  const multi=group.cards.length>1;
  const name=multi && part==null?'束全体（'+group.cards.length+'枚）':label(group.cards[part??0]);
  $('[data-zone="'+from+'"] [data-index="'+index+'"]')?.classList.add('selected');
  bar.innerHTML='<b>'+escapeText(name)+'</b>移動先を選択<div class="space"></div>';
  const act=(text,fn)=>bar.append(makeButton(text,fn));
  const visible=group.cards[part??0];
  if(!visible.down) act('詳細',()=>viewText(visible));
  if(!visible.down && images.has(names[visible.id])) {
    act('拡大',()=>openPanel(label(visible),'<div class="preview">'+art(visible)+'</div>'));
  }
  if(multi) act('束を展開',()=>browse(from,index));
  if(from==='battle'||from==='mana') act(group.tapped?'アンタップ':'タップ',()=>run({...s,type:'tap'}));
  if(['battle','shield','mana'].includes(from) && (!multi||part!=null)) act('裏返す',()=>run({...s,type:'flip'}));
  if(from==='battle' && historyLog.state.deck.length) act('封印する',()=>run({type:'move',from:'deck',index:0,to:'battle',target:index,down:true}));
  act('選択解除',()=>choose(null));
}
function makeButton(text,fn,primary=false) {
  const btn=document.createElement('button');
  btn.textContent=text;
  btn.onclick=fn;
  if(primary) btn.className='primary';
  return btn;
}
function openPanel(title,html,buttons=[],floating=false) {
  hidePeek();
  popup.classList.remove('drag-away');
  popup.classList.toggle('floating',floating);
  $('#heading').textContent=title;
  $('#error').textContent='';
  content.innerHTML=html;
  if(buttons.length){
    const row=document.createElement('div');
    row.className='actions';
    for(const opts of buttons) row.append(makeButton(...opts));
    content.append(row);
  }
  if(!popup.open) floating ? popup.show() : popup.showModal();
}
$('#close').onclick=()=>popup.close();
function run(action) {
  try {
    historyLog.run(action);
    popup.close();
    render();
  } catch (err) {
    if(popup.open) $('#error').textContent=err.message;
    else choose(null,err.message);
  }
}
function browse(from,index) {
  const grave=from==='grave';
  const groups=historyLog.state[from];
  choose(null);
  openPanel(grave?'墓地の一覧':'束の中身', '<p>カードを直接ドラッグするか、1枚を選んで移動先をクリックします。</p><div class="list"></div>',[],true);
  function option(s,text,c) {
    const btn=makeButton('',()=>{popup.close();choose(s)});
    btn.draggable=true;
    btn.ondragstart=e=>{
      dragging=s;
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain','card');
      requestAnimationFrame(()=>{ if(dragging && popup.open) popup.classList.add('drag-away') });
    };
    btn.ondragend=()=>{dragging=null;clearOver();popup.classList.remove('drag-away')};
    if(c) btn.innerHTML='<span class="mini">'+art(c)+'</span>';
    btn.append(text);
    $('.list').append(btn);
  }
  if(grave) {
    for(let i=groups.length-1;i>=0;i--) option({from,index:i},label(groups[i].cards[0]),groups[i].cards[0]);
  } else {
    option({from,index},'束全体を選択');
    groups[index].cards.forEach((c,part)=>option({from,index,part},'上から'+(part+1)+'枚目　'+label(c),c));
  }
}
function move(source,to,target) {
  if(!source) return;
  if(source.indices && !source.indices.length) return;
  if(!Table.stackable.includes(to)) target=null;
  if(source.from===to && (target===source.index || !Table.stackable.includes(to))) {
    choose(null);
    return;
  }
  const action={...source,type:'move',to,target};
  const commit=opts=>run({...action,...opts});
  if(to==='deck'){
    const last=historyLog.state.deck.length+1;
    openPanel('山札に戻す',`<div class="row"><label>上からの位置（1〜${last}）<input id="position" type="number" min="1" max="${last}" value="1"></label>
      <button id="insert">指定位置に置く</button></div>`,[
      ['一番上',()=>commit({position:1})],['一番下',()=>commit({position:last})],
      ['加えてシャッフル',()=>commit({position:'shuffle'}),true]]);
    $('#insert').onclick=()=>commit({position:$('#position').valueAsNumber});
  } else if(to==='shield' && source.from==='shield' && source.part==null && groupAt(source).cards.length>1){
    openPanel(target==null?'束を独立して置く':'シールドに重ねる','',[
      ['表裏を保つ',()=>commit({keepFaces:true}),true],
      ['全て裏向き',()=>commit({down:true})],['全て表向き',()=>commit({down:false})]]);
  } else if(to==='shield'){
    openPanel(target==null?'シールドを追加':'シールドに重ねる','',[
      ['裏向きで置く',()=>commit({down:true}),true],['表向きで置く',()=>commit({down:false})]]);
  } else if(to==='battle'&&target!=null){
    openPanel('束に重ねる','',[
      ['一番上に置く',()=>commit({bottom:false}),true],['一番下に置く',()=>commit({bottom:true})]]);
  } else commit({});
}
function take() {
  const n=historyLog.state.deck.length;
  const options=['temp','hand','mana','grave','shield','battle'].map(z=>'<option value="'+z+'">'+titles[z]+'</option>').join('');
  openPanel('山札の上から移動',`<div class="row"><label>枚数（残り${n}枚）<input id="amount" type="number" min="1" max="${n}" value="1"></label>
    <button id="all">すべて</button></div><label>移動先<select id="destination">${options}</select></label>`,
    [['移動する',()=>{
      const count=$('#amount').valueAsNumber;
      if(!Number.isInteger(count)||count<1||count>n) return $('#error').textContent='1〜'+n+'の整数を指定してください';
      move({from:'deck',index:0,count},$('#destination').value);
    },true]]);
  $('#all').onclick=()=>$('#amount').value=n;
}
function locationOf(el) {
  const zone=el.closest('section');
  if(!zone) return null;
  const piece=el.closest('.piece');
  return {from:zone.dataset.zone,index:piece?Number(piece.dataset.index):null};
}
const main=$('main');
main.onclick=e=>{
  const b=e.target.closest('button');
  if(b?.id==='shuffle') return run({type:'shuffle'});
  if(b?.id==='take') return take();
  if(b?.id==='draw') return move({from:'deck',index:0},'hand');
  if(b?.id==='browse') return browse('grave');
  if(b?.id==='multi') return choose(selected?.indices?null:{from:'temp',indices:[]});
  const dest=locationOf(e.target);
  if(!dest) return;
  const {from,index}=dest;
  if(b?.classList.contains('badge')) return browse(from,index);
  if(selected) {
    if(selected.indices && from==='temp'){
      if(index==null) return;
      const indices=selected.indices.includes(index)?selected.indices.filter(i=>i!==index):[...selected.indices,index];
      return choose({from,index:indices[0],indices});
    }
    if(selected.from===from && !Table.stackable.includes(from) && index!=null && selected.index!==index)
      return choose(dest);
    return move(selected,from,index);
  }
  if(index!=null) choose(dest);
};
function clearOver() {
  document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'));
}
main.ondragstart=e=>{
  if(!e.target.matches('.card')) return e.preventDefault();
  dragging=locationOf(e.target);
  if(selected && selected.from===dragging.from &&
    (selected.indices ? selected.indices.includes(dragging.index) : selected.index===dragging.index)) dragging=selected;
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain','card');
};
main.ondragover=e=>{
  if(!dragging) return;
  const dest=locationOf(e.target);
  clearOver();
  if(!dest) return;
  e.preventDefault();
  e.dataTransfer.dropEffect='move';
  const reorder=dragging.from===dest.from && ['temp','hand'].includes(dest.from);
  const target=(Table.stackable.includes(dest.from)||reorder)&&dest.index!=null?'.piece':'section';
  e.target.closest(target).classList.add('over');
};
main.ondrop=e=>{
  e.preventDefault();
  const dest=locationOf(e.target);
  clearOver();
  if(popup.open) popup.close();
  if(dest && dragging) {
    if(dest.from===dragging.from && ['temp','hand'].includes(dest.from) && !dragging.indices){
      const target=dest.index??historyLog.state[dest.from].length-1;
      if(target!==dragging.index) run({...dragging,type:'reorder',target});
    } else move(dragging,dest.from,dest.index);
  }
  dragging=null;
};
main.ondragend=()=>{dragging=null;clearOver()};
function step(direction) {
  historyLog[direction]();
  render(direction==='undo'?'操作を元に戻しました':'操作をやり直しました');
}
$('#undo').onclick=()=>step('undo');
$('#redo').onclick=()=>step('redo');
$('#deal').onclick=()=>openPanel('同じデッキで配り直す','<p>40枚をシャッフルし、シールドと手札に5枚ずつ配ります。配り直しも取り消せます。</p>',
  [['キャンセル',()=>popup.close()],['配り直す',()=>run({type:'deal'}),true]]);
function setImage(name,url) {
  if(images.has(name)) URL.revokeObjectURL(images.get(name));
  if(url) images.set(name,url);
  else images.delete(name);
}

async function readImages(files,assignedName) {
  const panel=$('#imageList');
  const failures=[];
  let count=0;
  const byName=new Map(names.map(name=>[name.normalize('NFC'),name]));
  for(const file of files){
    const name=assignedName??byName.get(file.name.replace(/\.[^.]+$/,'').normalize('NFC'));
    if(!name || !['image/jpeg','image/png','image/webp'].includes(file.type)){
      failures.push(file.name);
      continue;
    }
    const url=URL.createObjectURL(file);
    const img=new Image();
    img.src=url;
    try{
      await img.decode();
    }catch{
      URL.revokeObjectURL(url);
      failures.push(file.name);
      continue;
    }
    if(!popup.open || !panel.isConnected) {
      URL.revokeObjectURL(url);
      break;
    }
    setImage(name,url);
    count++;
  }
  render();
  if(!panel.isConnected) return;
  showImages();
  $('#imageStatus').textContent=count+'件を読み込みました。';
  $('#error').textContent=failures.length?'名前または形式を確認してください。 '+failures.join('、'):'';
}

function showImages() {
  const list=$('#imageList');
  list.replaceChildren();
  for (const name of new Set(names)) {
    const row=document.createElement('div');
    row.className='imageRow';
    const thumb=document.createElement('div');
    if(images.has(name)){
      const img=new Image();
      img.src=images.get(name);
      img.alt='';
      thumb.append(img);
    }
    const caption=document.createElement('span');
    caption.textContent=name;
    const input=document.createElement('input');
    input.type='file';
    input.accept=$('#batch').accept;
    input.hidden=true;
    input.onchange=()=>readImages(input.files,name);
    row.append(thumb,caption,input,makeButton(images.has(name)?'変更':'選択',()=>input.click()));
    if(images.has(name)) row.append(makeButton('外す',()=>{
      setImage(name,null);
      $('#imageStatus').textContent='';
      showImages();
      render();
    }));
    list.append(row);
  }
}
$('#images').onclick=()=>{
  openPanel('カード画像',`
    <p>画像を個別に選ぶか、カード名と同じファイル名の画像をまとめて読み込めます。同名のカードには同じ画像を使います。</p>
    <label>一括選択（JPEG・PNG・WebP）<input type="file" id="batch" accept="image/jpeg,image/png,image/webp" multiple></label>
    <small>画像はこのページ内だけで使用し、再読み込みすると消えます。</small>
    <output id="imageStatus"></output>
    <div id="imageList"></div>`,[['完了',()=>popup.close(),true]]);
  $('#batch').onchange=e=>readImages(e.target.files);
  showImages();
};
$('#help').onclick=()=>openPanel('操作方法',`
  <p><b>並べ替え</b>　手札やどこでもないゾーンでは、移したい位置のカードにドラッグします。「複数選択」ではクリックした順にまとめて移動できます。</p>
  <p><b>カードの確認</b>　表向きのカードにカーソルを合わせると効果が表示されます。カード選択後の「詳細」で全文の確認や編集ができます。</p>
  <p><b>カード画像</b>　デッキを選んだ後、「カード画像」で手元の画像を設定できます。表向きのカードを選ぶと「拡大」で確認できます。</p>
  <p><b>移動</b>　カードをドラッグするか、カードと移動先を順にクリックします。選択中は画面下部に操作が表示されます。</p>
  <p><b>重ねる</b>　シールドやバトルゾーンのカードに別のカードを置きます。空き領域に置くと独立します。</p>
  <p><b>束から抜く</b>　右下の枚数を押し、1枚を選んで移動先をクリックします。束全体はそのままドラッグできます。</p>
  <p><b>山札の確認</b>　「上から移動」でどこでもないゾーンに移し、自由に振り分けます。</p>
  <p><b>取り消し</b>　Ctrl / ⌘ + Z で元に戻し、Shift を加えるとやり直せます。履歴はページを閉じるか再読み込みすると消えます。</p>`);
document.addEventListener('pointerdown',e=>{
  if(popup.open && popup.classList.contains('floating') && !popup.contains(e.target)) popup.close();
},true);
document.addEventListener('keydown',e=>{
  if(popup.open && popup.classList.contains('floating') && e.key==='Escape') {
    popup.close();
    return;
  }
  if(popup.open) return;
  if(e.key==='Escape') choose(null);
  if(e.key==='?') $('#help').click();
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();
    $(e.shiftKey?'#redo':'#undo').click();
  }
});
