const $ = selector => document.querySelector(selector);
const paths = {
  undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8', redo:'m15 5 6 6-6 6m5-6H10q-7 0-7 8',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7', down:'m6 9 6 6 6-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  battle:'M3 3h4l13 14-3 3L3 7zM16 21l5-5M4 17l4-4m5-5 4-5h4v4l-5 4M3 16l5 5m-3-2-2 2m16-2 2 2',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6z',
  mana:'M13 2 4 14h7l-1 8 10-13h-8z',
  tapped:'M4 13V7a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4v3m-4-3 4 4 4-4M5 15h14v6H5z',
  hand:'M3 18 1 6l4-1m2 14L6 4h5m1 15 3-15 8 2-3 15z',
  deck:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  grave:'M5 20V9a7 7 0 0 1 14 0v11M2 21h20M9 10h6m-5 4h4',
  temp:'M9 3H4v5m11-5h5v5M4 16v5h5m11-5v5h-5M8 12h8m-4-4v8',
  gr:'M12 2l3 6 6 1-4.5 4.2 1.1 6.3L12 16.5 6.4 19.5l1.1-6.3L3 9l6-1z',
  spatial:'M12 3a9 9 0 1 0 9 9 6 6 0 0 1-9-9Z',
  drag:'m4 3 5 17 3-7 7-3zM13 14l6 6',
  shuffle:'M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const titles = {
  battle:'バトルゾーン', shield:'シールドゾーン', mana:'マナゾーン', hand:'手札',
  deck:'山札', grave:'墓地', temp:'どこでもないゾーン', gr:'超GR', spatial:'超次元'
};
const empty = {
  battle:'カードを置いてバトルゾーンへ', mana:'手札からドラッグしてマナへ',
  temp:'山札から移してカードを確認', grave:'', hand:'手札なし', deck:'山札なし',
  shield:'シールドなし', gr:'GRなし', spatial:'超次元なし'
};
const bossCatalog = {
  zeronCore: {
    name:'滅亡の起源 零無', colors:['闇'], cost:'0', power:'',
    text:'■ゲーム開始時、4つの零龍星雲とリンクせずバトルゾーンに置く（開始時、相手はカードをもう1枚引く）。\n■このカードはバトルゾーンを離れない。\n■4つの零龍星雲すべてとリンクした時、零龍卍誕して《零龍》に裏返る。'
  },
  hand: {
    label:'手札の儀', name:'手札の儀（零龍星雲）', colors:['闇'], cost:'0', power:'',
    text:'■自分のターンの終わりに、手札が1枚もないプレイヤーがいれば、この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。そうしたら、GR召喚する。'
  },
  grave: {
    label:'墓地の儀', name:'墓地の儀（零龍星雲）', colors:['闇'], cost:'0', power:'',
    text:'■カードを自分の墓地に置いた時、自分の墓地にカードが8枚以上あれば、この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。そうしたら、相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを-3000する。'
  },
  destroy: {
    label:'破壊の儀', name:'破壊の儀（零龍星雲）', colors:['闇'], cost:'0', power:'',
    text:'■クリーチャーが破壊された時、このターン中、他に2体以上破壊されていたら、この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。そうしたら、闇のカードを1枚、自分の墓地から手札に戻す。'
  },
  revive: {
    label:'復活の儀', name:'復活の儀（零龍星雲）', colors:['闇'], cost:'0', power:'',
    text:'■カードを自分の墓地からバトルゾーンに出した時、この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。そうしたら、自分の山札の上から2枚を墓地に置く。'
  },
  zeronDragon: {
    name:'零龍', colors:['闇'], cost:'0', power:'0',
    text:'■零龍卍誕時、相手のクリーチャーすべてのパワーをこのターン0にする。\n■ワールド・ブレイカー\n■パワーが0以下の間、バトルゾーンを離れず、すべてのバトルに勝つ。\n■このカードがバトルゾーン以外のゾーンにあれば、自分はゲームに負ける。'
  },
  doruCore: {
    name:'FORBIDDEN STAR ～世界最後の日～', colors:['闇','火'], cost:'0', power:'',
    text:'■ゲーム開始時、四隅に封印を1つずつ付けてバトルゾーンに置く。\n■各ターンに一度、闇または火のコスト5以上のコマンドを召喚または「侵略ZERO」で出した時、このフィールドの封印を1つ墓地に置いてもよい。\n■封印がすべてなくなった時、裏返して《終焉の禁断 ドルマゲドンX》に禁断爆発する。'
  },
  doruDragon: {
    name:'終焉の禁断 ドルマゲドンX', colors:['闇','火'], cost:'999', power:'999999',
    text:'■禁断爆発時、相手のクリーチャーすべてに封印を付ける。\n■T・ブレイカー\n■このクリーチャーがバトルゾーンを離れる時、かわりにこのクリーチャーの禁断コアを2枚このクリーチャーの下から墓地に置いてもよい。\n■バトルゾーン以外のゾーンにあれば、自分はゲームに負ける。'
  }
};
const suits = ['朝焼け','星の海','翠の森','宵の月','砂の丘'];
const sample = Array.from({length:40}, (_, i) => suits[i%5] + ' ' + (Math.floor(i/5)+1));
let names = sample;
// Local object URLs are shared by all copies of the same card, outside board history.
const images = new Map();
const codeImages = new Map();
// Read current card data on entry so edits and restored decks work alike.
const createHistory = cfg => new Table.History(cfg, id => metadata[id]);
let historyLog = createHistory();
let selected = null;
let dragging = null;
let lastTap = null;
const doubleTapMs = 400;
const popup = $('#popup');
const content = $('#content');
const escapeText = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function sideCountOf(info) {
  if (!info || info.kind !== 'spatial') return 1;
  const parts = info.name.includes('/') ? info.name.split(/\s*\/\s*/).filter(Boolean).length : 1;
  return Math.max(parts, info.codes?.length || 1);
}
function displayNameOf(c, reveal=false) {
  if (c.down && !reveal) return '裏向き';
  const info = metadata[c.id];
  if (!info) return names[c.id] || '';
  if (c.kind === 'spatial' && c.side && info.name.includes('/')) {
    const parts = info.name.split(/\s*\/\s*/).filter(Boolean);
    if (parts[c.side]) return parts[c.side];
  }
  return info.name;
}
const label = c => displayNameOf(c, false);
const groupAt = s => historyLog.state[s.from][s.index];

const fallbackBack = `<svg viewBox="0 0 100 140" aria-hidden="true">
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
let useCardBackFile = true;
{
  const backProbe = new Image();
  backProbe.onerror = () => {
    if (!useCardBackFile) return;
    useCardBackFile = false;
    render();
  };
  backProbe.src = 'cards/card0.jpg';
}
function art(c,reveal=false) {
  if (c.down && !reveal) return useCardBackFile ? '<span class="cardBack" aria-hidden="true"></span>' : fallbackBack;
  const info = metadata[c.id];
  const side = c.side || 0;
  if (side > 0 && info?.codes?.[side] && codeImages.has(info.codes[side])) {
    return `<img class="face" draggable="false" src="${codeImages.get(info.codes[side])}" alt="">`;
  }
  const url = images.get(names[c.id]);
  if (url && side === 0) return `<img class="face" draggable="false" src="${url}" alt="">`;
  return textFace(info, side);
}
function bossArt(infoKey, fallbackSub) {
  const info = bossCatalog[infoKey];
  const url = images.get(info.name);
  if (url) return `<img class="face" draggable="false" src="${url}" alt="">`;
  return `<span class="paper bossFace">
    <span class="strip"><b>${escapeText(info.cost)}</b><i style="background:#dca3ff"></i></span>
    <strong>${escapeText(info.name)}</strong>
    <span class="excerpt">${escapeText(fallbackSub)}</span>
    ${info.power!==''?'<small>'+escapeText(info.power)+'</small>':''}
  </span>`;
}
function renderBosses(state) {
  let html = '';
  if (state.zeron) {
    const z = state.zeron;
    if (z.bantan) {
      html += `<div class="piece bossPiece${z.tapped?' tapped':''}" data-boss="zeron">
        <button type="button" class="card bossCard zeronDragon" data-boss-card="zeron" data-boss-info="zeronDragon" aria-label="零龍（零龍卍誕）">${bossArt('zeronDragon','零龍卍誕・ワールド・ブレイカー')}</button>
      </div>`;
    } else {
      const linked = Table.zeronRites.filter(r => z[r]).length;
      const handEmpty = state.hand.length === 0;
      const graveCount = state.grave.reduce((n,g)=>n+g.cards.length,0);
      const riteBtn = (key, extra='') => {
        const ready = (key==='hand' && handEmpty) || (key==='grave' && graveCount>=8);
        return `<button type="button" class="riteBtn${z[key]?' linked':(ready?' ready':'')}" data-rite="${key}" data-boss-info="${key}">${z[key]?'✓ ':''}${bossCatalog[key].label}${extra}</button>`;
      };
      html += `<div class="bossBox zeronBox">
        <div class="bossHead" data-boss-info="zeronCore"><b>滅亡の起源 零無</b><span class="counter">${linked}/4</span></div>
        <div class="riteGrid">
          ${riteBtn('hand')}
          ${riteBtn('grave',` <small>${graveCount}/8</small>`)}
          ${riteBtn('destroy')}
          ${riteBtn('revive')}
        </div>
      </div>`;
    }
  }
  if (state.dorumagedon) {
    const d = state.dorumagedon;
    if (d.exploded) {
      html += `<div class="piece bossPiece${d.tapped?' tapped':''}" data-boss="dorumagedon">
        <button type="button" class="card bossCard doruDragon" data-boss-card="dorumagedon" data-boss-info="doruDragon" aria-label="終焉の禁断 ドルマゲドンX">${bossArt('doruDragon','禁断爆発・T・ブレイカー')}</button>
      </div>`;
    } else {
      html += `<div class="bossBox doruBox">
        <div class="bossHead" data-boss-info="doruCore"><b>FORBIDDEN STAR</b><span class="counter">封印 ${d.seals.length}</span></div>
        <div class="riteGrid">
          <button type="button" id="doruUnseal" ${d.seals.length?'':'disabled'}>封印を墓地へ</button>
          <button type="button" id="doruSeal" ${state.deck.length?'':'disabled'}>封印を追加</button>
        </div>
      </div>`;
    }
  }
  return html;
}
let manaMode='auto';
function fitMana() {
  const row=$('[data-zone="mana"] .cards');
  if(!row) return;
  const top=row.scrollTop;
  row.classList.remove('compact');
  if(row.querySelector('.piece') && (manaMode==='compact' ||
    (manaMode==='auto' && row.scrollWidth>row.clientWidth))) {
    row.classList.add('compact');
    row.scrollTop=top;
  }
}
window.addEventListener('resize',fitMana);

function manaSummary(c,tapped,multicolor) {
  const info=c.down?null:metadata[c.id];
  const cost=info?.cost!=='' && info?.cost!=null?String(info.cost):'–';
  const swatch=multicolor?colors['無色']:info?tint(info):'#8aa6cc';
  return `<span class="manaSummary" style="--ink:${swatch}" aria-hidden="true">
    <span class="manaCost">${c.down?'?':escapeText(cost)}</span>
    <span class="manaName">${escapeText(label(c))}</span>
    <span class="manaState">${tapped?icon('tapped'):''}</span></span>`;
}
function pileLinks(zone,pile) {
  if(zone!=='shield' && zone!=='battle') return [];
  const key=zone==='shield'?'shieldId':'battleId';
  return historyLog.state.extraLife.filter(link=>pile.cards.some(c=>c.id===link[key]));
}
function piece(z,p,i) {
  const many = p.cards.length > 1;
  const stacked = many || (z==='deck' || z==='gr') && historyLog.state[z].length>1;
  const numbers=pileLinks(z,p).map(l=>l.number);
  const mark=numbers.length?`<span class="lifeBadge">${icon('shield')}EX ${numbers.join('・')}</span>`:'';
  const stateText=z==='mana' || z==='battle' ? (p.tapped?'・タップ中':'・アンタップ'):'';
  const lifeText=numbers.length?'・EXライフ '+numbers.join('、'):'';
  const mana=z==='mana' && !p.cards[0].down ? Table.manaColors(metadata[p.cards[0].id]) : [];
  const colorText=mana.length?'・'+mana.join('、'):'';
  const band=mana.length>1?`<span class="manaColors" aria-hidden="true">${mana.map(color=>
    `<b style="background:${colors[color]}">${color}</b>`).join('')}</span>`:'';
  return `<div data-index="${i}" ${numbers.length?'data-life="'+numbers.join(' ')+'"':''} class="piece${p.tapped?' tapped':''}${stacked?' stacked':''}">
  <button class="card" draggable="true" aria-label="${titles[z]} ${i+1}・${escapeText(label(p.cards[0]))}${many?'・束全体':''}${colorText}${stateText}${lifeText}">${art(p.cards[0])}${z==='mana'?manaSummary(p.cards[0],p.tapped,!!band):''}${band}</button>${mark}
  ${many?`<button class="badge" title="束を展開" aria-label="束を展開">${icon('deck')}${p.cards.length}</button>`:''}</div>`;
}
function render(message='') {
  hidePeek();
  if(popup.open && popup.classList.contains('floating')) popup.close();
  const state = historyLog.state;
  const cfg = historyLog.config;
  const hasGr = cfg.gr > 0 || state.gr.length > 0;
  const hasSpatial = cfg.spatial > 0 || state.spatial.length > 0;
  const aside = $('aside');
  aside.classList.toggle('has-extra', hasGr || hasSpatial);
  aside.classList.toggle('single-extra', hasGr !== hasSpatial);
  for (const z of Table.zones) {
    const zone = $('[data-zone="'+z+'"]');
    if (!zone) continue;
    if (z === 'gr') zone.hidden = !hasGr;
    if (z === 'spatial') zone.hidden = !hasSpatial;
    if (zone.hidden) continue;
    const groups = state[z];
    const shown = (z==='deck' || z==='gr') ? groups.slice(0,1) : z==='grave' ? groups.slice(-1) : groups;
    const total = groups.reduce((n,g)=>n+g.cards.length,0);
    const count = groups.length+(total!==groups.length?' / '+total+'枚':'');
    const bosses = z==='battle' ? renderBosses(state) : '';
    const cards = bosses + shown.map((g,i)=>piece(z,g,z==='grave'?groups.length-1:i)).join('');
    let actions = '';
    if (z==='deck') actions = `<div class="actions">
      <button id="draw" ${total?'':'disabled'}>1枚引く</button>
      <button id="take" ${total?'':'disabled'}>上から移動</button>
      <button id="browseDeck" ${total?'':'disabled'}>全部見る</button>
      <button id="shuffle" ${total>1?'':'disabled'}>${icon('shuffle')}シャッフル</button></div>`;
    if (z==='grave') actions = `<div class="actions"><button id="browse" ${total?'':'disabled'}>一覧を見る</button></div>`;
    if (z==='gr') actions = `<div class="actions">
      <button id="grSummon" class="primary" ${total?'':'disabled'}>GR召喚</button>
      <button id="browseGr" ${total?'':'disabled'}>全部見る</button>
      <button id="shuffleGr" ${total>1?'':'disabled'}>シャッフル</button></div>`;
    if (z==='spatial') actions = `<div class="actions"><button id="browseSpatial" ${total?'':'disabled'}>一覧を見る</button></div>`;
    const multi=z==='temp' && total>1?'<button id="multi">複数選択</button>':'';
    const mana=z==='mana'?`<span class="manaCount">未タップ <b>${groups.filter(p=>!p.tapped).length}</b> / ${total}</span>
      <select id="manaMode" aria-label="マナの表示方法">
        <option value="auto">自動切替</option><option value="compact">一覧表示</option><option value="normal">カード表示</option>
      </select>
      <button id="untapMana" ${groups.some(p=>p.tapped)?'':'disabled'}>全てアンタップ</button>`:'';
    const oldRow=zone.querySelector('.cards');
    const scrollTop=oldRow?.scrollTop||0, scrollLeft=oldRow?.scrollLeft||0;
    zone.innerHTML = `<h2>${icon(z)}${titles[z]} ${mana||'<span class="counter">'+count+'</span>'}${multi}</h2>
      <div class="cards">${cards||`<div class="empty">${icon(z)}${empty[z]}</div>`}</div>${actions}`;
    if(z==='shield') zone.style.setProperty('--shield-count',groups.length);
    if(z==='mana') {
      const mode=$('#manaMode');
      mode.value=manaMode;
      mode.onchange=()=>{ manaMode=mode.value; fitMana(); };
      fitMana();
      const row=zone.querySelector('.cards');
      row.scrollTop=scrollTop;
      row.scrollLeft=scrollLeft;
    }
  }
  $('#undo').disabled = !historyLog.past.length;
  $('#redo').disabled = !historyLog.future.length;
  choose(null,message);
}
function syncListSelection() {
  if(!popup.open) return;
  document.querySelectorAll('.list button[data-list-index]').forEach(btn=>{
    btn.classList.remove('selected');
    delete btn.dataset.order;
  });
  const indices=selected?.indices||[];
  indices.forEach((idx,i)=>{
    const row=$('.list button[data-list-index="'+idx+'"]');
    if(row){ row.classList.add('selected'); row.dataset.order=i+1; }
  });
  if($('#clearList')) $('#clearList').disabled=!indices.length;
  if($('#selectAllList')){
    const visible=[...document.querySelectorAll('.list button[data-list-index]:not([hidden])')]
      .map(b=>Number(b.dataset.listIndex));
    $('#selectAllList').disabled=!visible.length || visible.every(i=>indices.includes(i));
  }
  if($('#quickDest')){
    $('#quickDest').hidden=!indices.length;
    if($('#quickCount')) $('#quickCount').textContent=indices.length+'枚を移動：';
  }
}
function selectInList(from,indices,reveal=false) {
  const shuffleDeck=$('#shuffleAfter')?.checked||false;
  if(!indices.length){
    choose(from==='temp'?{from:'temp',indices:[]}:null);
  } else {
    choose({from,index:indices[0],indices,reveal,shuffleDeck});
  }
  syncListSelection();
}
function choose(s,message='') {
  selected=s;
  document.querySelectorAll('.selected').forEach(e=>{
    e.classList.remove('selected');
    delete e.dataset.order;
  });
  if($('#multi')) $('#multi').textContent=s?.from==='temp'&&s?.indices?'選択終了':'複数選択';
  const bar = $('#bar');
  if (!s) {
    bar.innerHTML = icon('drag') + (message||'カードをドラッグ、またはカードと移動先を順にクリック')+
      '<div class="space"></div>操作方法　<b>?</b>';
    syncListSelection();
    return;
  }
  if (s.boss) {
    $('[data-boss="'+s.boss+'"]')?.classList.add('selected');
    const act=(text,fn)=>bar.append(makeButton(text,fn));
    if (s.boss === 'zeron') {
      const z = historyLog.state.zeron;
      bar.innerHTML = '<b>零龍（零龍卍誕）</b>バトルゾーンから離れません<div class="space"></div>';
      act('詳細', () => openPanel('カード詳細', summary(bossCatalog.zeronDragon)));
      act(z.tapped ? 'アンタップ' : 'タップ', () => run({type:'zeronTap'}));
      act('復活の儀を未リンクに戻す', () => run({type:'zeronRite', rite:'revive'}));
    } else if (s.boss === 'dorumagedon') {
      const d = historyLog.state.dorumagedon;
      bar.innerHTML = '<b>終焉の禁断 ドルマゲドンX</b>バトルゾーン<div class="space"></div>';
      act('詳細', () => openPanel('カード詳細', summary(bossCatalog.doruDragon)));
      act(d.tapped ? 'アンタップ' : 'タップ', () => run({type:'dorumagedonTap'}));
      if (historyLog.state.deck.length) act('封印を追加', () => run({type:'dorumagedonSeal'}));
    }
    act('選択解除', () => choose(null));
    return;
  }
  if(s.indices) {
    s.indices.forEach((index,i)=>{
      const el=$('[data-zone="'+s.from+'"] [data-index="'+index+'"]');
      if(el){ el.classList.add('selected'); el.dataset.order=i+1; }
    });
    syncListSelection();
    bar.innerHTML='<b>'+titles[s.from]+' '+s.indices.length+'枚選択中</b>移動する順に選び、移動先をクリック<div class="space"></div>';
    if(s.indices.length===1){
      const c=historyLog.state[s.from][s.indices[0]]?.cards[0];
      if(c && (!c.down || s.reveal)){
        const shown=s.reveal?{...c,down:false}:c;
        bar.append(makeButton('詳細',()=>viewText(shown)));
        if(images.has(names[c.id])) bar.append(makeButton('拡大',()=>openPanel(displayNameOf(c,true),'<div class="preview">'+art(c,true)+'</div>')));
      }
    }
    const total=historyLog.state[s.from].length;
    const all=Array.from({length:total},(_,i)=>s.from==='grave'?total-1-i:i);
    bar.append(makeButton('すべて選択',()=>selectInList(s.from,all,s.reveal)),
      makeButton('選択解除',()=>choose(null)));
    return;
  }
  syncListSelection();
  const {from,index,part}=s;
  const group=groupAt(s);
  const multi=group.cards.length>1;
  const shownCard=group.cards[part??0];
  const name=multi && part==null?'束全体（'+group.cards.length+'枚）':displayNameOf(shownCard, Boolean(s.reveal));
  $('[data-zone="'+from+'"] [data-index="'+index+'"]')?.classList.add('selected');
  bar.innerHTML='<b>'+escapeText(name)+'</b>移動先を選択<div class="space"></div>';
  const act=(text,fn)=>bar.append(makeButton(text,fn));
  const visible=s.reveal?{...shownCard,down:false}:shownCard;
  const info=metadata[visible.id];
  if(!visible.down) act('詳細',()=>viewText(visible));
  const hasFaceImg = images.has(names[visible.id]) || (visible.side && info?.codes?.[visible.side] && codeImages.has(info.codes[visible.side]));
  if(!visible.down && hasFaceImg) {
    act('拡大',()=>openPanel(displayNameOf(visible,true),'<div class="preview">'+art(visible,true)+'</div>'));
  }
  if(from==='battle' || from==='shield') {
    const links=pileLinks(from,{cards:[shownCard]});
    const numbers=links.map(l=>l.number).join('・');
    act(numbers?'EX '+numbers+' 設定':'EXライフ',()=>extraLifePanel(from,shownCard,links));
  }
  if(multi) act('束を展開',()=>browse(from,index));
  if(from==='battle'||from==='mana') act(group.tapped?'アンタップ':'タップ',()=>run({...s,type:'tap'}));
  if(!visible.down && visible.kind==='spatial' && sideCountOf(info)>1 && ['battle','spatial'].includes(from) && (!multi||part!=null)) {
    act('面を切替',()=>run({...s,type:'cycleSide',maxSides:sideCountOf(info)}));
  }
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
  lastTap=null;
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
$('#close').onclick=()=>{
  if(popup.classList.contains('floating')) choose(null);
  popup.close();
};
function run(action, message='') {
  lastTap=null;
  try {
    const previous=historyLog.state.extraLife;
    historyLog.run(action);
    if(action.type==='move' && action.to==='battle' && action.from!=='battle'){
      const added=historyLog.state.extraLife.filter(link=>!previous.some(old=>old.shieldId===link.shieldId));
      if(added.length) message=[message,'EXライフ　シールドを'+added.length+'枚追加しました'].filter(Boolean).join('　');
    }
    popup.close();
    render(message);
  } catch (err) {
    if(popup.open) $('#error').textContent=err.message;
    else choose(null,err.message);
  }
}
function browse(from,index) {
  const grave=from==='grave', deck=from==='deck', gr=from==='gr', spatial=from==='spatial';
  const groups=historyLog.state[from];
  choose(null);
  if(grave || deck || gr || spatial) {
    const reveal = deck || gr;
    const destZones = gr
      ? [['battle','バトル（GR召喚）'],['temp','一時置き'],['gr','超GRの上下']]
      : spatial
      ? [['battle','バトル'],['temp','一時置き']]
      : deck
      ? [['hand','手札'],['mana','マナ'],['battle','バトル'],['grave','墓地'],['shield','シールド'],['temp','一時置き'],['deck','山札の上下']]
      : [['hand','手札'],['mana','マナ'],['battle','バトル'],['deck','山札'],['shield','シールド'],['temp','一時置き']];
    const heading = deck ? '山札の一覧（全'+groups.length+'枚）'
      : gr ? '超GRの一覧（全'+groups.length+'枚）'
      : spatial ? '超次元の一覧（'+groups.length+'枚）'
      : '墓地の一覧（'+groups.length+'枚）';
    const shuffleLabel = gr ? '超GR' : '山札';
    openPanel(heading,`
      <p>クリックした順に複数選択でき、盤面のゾーンか下の移動先ボタンでまとめて移動できます（直接ドラッグも可）。</p>
      <input id="listFilter" type="search" placeholder="カード名・効果で絞り込み" autocomplete="off">
      <div class="row listTools">
        <button id="selectAllList" type="button">すべて選択</button>
        <button id="clearList" type="button" disabled>選択解除</button>
        ${(deck||gr)&&groups.length>1?'<button id="closeShuffle" type="button">閉じてシャッフル</button>':''}
      </div>
      ${(deck||gr)?`<label class="checkRow"><input type="checkbox" id="shuffleAfter">移動後に残りの${shuffleLabel}をシャッフル</label>`:''}
      <div id="quickDest" class="destBar" hidden><small id="quickCount"></small></div>
      <div class="list"></div>`,[],true);
    const quick=$('#quickDest');
    for(const [z,title] of destZones){
      quick.append(makeButton(title,()=>{
        if(!selected?.indices?.length) return;
        const src={...selected,shuffleDeck:$('#shuffleAfter')?.checked||false};
        popup.close();
        move(src,z,null);
      }));
    }
    const order = grave ? groups.map((_,i)=>groups.length-1-i) : groups.map((_,i)=>i);
    for(const i of order){
      const c=groups[i].cards[0];
      const info=metadata[c.id];
      const btn=makeButton('',()=>{
        const cur=selected?.from===from && selected.indices ? selected.indices : [];
        const next=cur.includes(i)?cur.filter(x=>x!==i):[...cur,i];
        selectInList(from,next,reveal);
      });
      btn.dataset.listIndex=i;
      btn.dataset.cardId=c.id;
      btn.dataset.search=(info.name+'\n'+info.text).normalize('NFKC').toLowerCase();
      btn.draggable=true;
      btn.ondragstart=e=>{
        const shuffleDeck=$('#shuffleAfter')?.checked||false;
        dragging=(selected?.from===from && selected.indices?.includes(i))
          ? {...selected,shuffleDeck}
          : {from,index:i,reveal,shuffleDeck};
        e.dataTransfer.effectAllowed='move';
        e.dataTransfer.setData('text/plain','card');
        requestAnimationFrame(()=>{ if(dragging && popup.open) popup.classList.add('drag-away') });
      };
      btn.ondragend=()=>{dragging=null;clearOver();popup.classList.remove('drag-away')};
      btn.innerHTML=`<span class="mini">${art(c,reveal)}</span><span class="listText">${reveal?'<small>上から'+(i+1)+'枚目</small>':''}<b>${escapeText(info.name)}</b></span>`;
      $('.list').append(btn);
    }
    $('#listFilter').oninput=e=>{
      const q=e.target.value.normalize('NFKC').trim().toLowerCase();
      document.querySelectorAll('.list button[data-list-index]').forEach(btn=>{
        btn.hidden=Boolean(q) && !btn.dataset.search.includes(q);
      });
      syncListSelection();
    };
    $('#selectAllList').onclick=()=>{
      const cur=selected?.from===from && selected.indices ? selected.indices : [];
      const visible=[...document.querySelectorAll('.list button[data-list-index]:not([hidden])')]
        .map(b=>Number(b.dataset.listIndex));
      const merged=[...cur,...visible.filter(i=>!cur.includes(i))];
      selectInList(from,merged,reveal);
    };
    $('#clearList').onclick=()=>selectInList(from,[],reveal);
    if($('#closeShuffle')) $('#closeShuffle').onclick=()=>run({type:'shuffle',zone:gr?'gr':'deck'});
    if($('#shuffleAfter')) $('#shuffleAfter').onchange=()=>{
      if(selected?.from===from) selected.shuffleDeck=$('#shuffleAfter').checked;
    };
    return;
  }
  openPanel('束の中身', '<p>カードを直接ドラッグするか、1枚を選んで移動先をクリックします。</p><div class="list"></div>',[],true);
  function option(s,text,c) {
    const btn=makeButton('',()=>{popup.close();choose(s)});
    btn.draggable=true;
    if(c && !c.down) btn.dataset.cardId=c.id;
    btn.ondragstart=e=>{
      dragging=s;
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain','card');
      requestAnimationFrame(()=>{ if(dragging && popup.open) popup.classList.add('drag-away') });
    };
    btn.ondragend=()=>{dragging=null;clearOver();popup.classList.remove('drag-away')};
    if(c) btn.innerHTML='<span class="mini">'+art(c)+'</span>';
    const numbers=c?pileLinks(from,{cards:[c]}).map(l=>l.number).join('・'):'';
    btn.append((numbers?'EX '+numbers+'　':'')+text);
    $('.list').append(btn);
  }
  option({from,index},'束全体を選択');
  groups[index].cards.forEach((c,part)=>option({from,index,part},'上から'+(part+1)+'枚目　'+label(c),c));
}
function sourceCardsOf(source) {
  const src = historyLog.state[source.from];
  if (!src) return [];
  if (source.indices) return source.indices.map(i => src[i]?.cards[0]).filter(Boolean);
  const g = src[source.index];
  if (!g) return [];
  if (source.part != null) return [g.cards[source.part]].filter(Boolean);
  if (source.count > 1) return src.slice(source.index, source.index + source.count).flatMap(p => p.cards);
  return g.cards;
}
function move(source,to,target) {
  if(!source || source.boss) return;
  if(source.indices && !source.indices.length) return;
  if(!Table.stackable.includes(to)) target=null;
  const pileReposition = ((source.from==='deck' && to==='deck') || (source.from==='gr' && to==='gr')) && (source.indices || source.reveal);
  if(source.from===to && !pileReposition && (target===source.index || !Table.stackable.includes(to))) {
    choose(null);
    return;
  }
  const movingCards = sourceCardsOf(source);
  const allExtra = movingCards.length > 0 && movingCards.every(c =>
    (c.kind === 'gr' && !['battle','temp','gr'].includes(to)) ||
    (c.kind === 'spatial' && !['battle','temp','spatial'].includes(to))
  );
  const action={...source,type:'move',to,target};
  const commit=(opts,msg='')=>run({...action,...opts},msg);
  if (allExtra) {
    const onlyGr = movingCards.every(c => c.kind === 'gr');
    return commit({}, onlyGr ? 'GRカードを超GRゾーンの一番下に戻しました' : '超次元カードを超次元ゾーンに戻しました');
  }
  if(to==='deck' || to==='gr'){
    const labelZone = to==='gr' ? '超GRゾーン' : '山札';
    const removed=source.from===to?(source.indices?source.indices.length:(source.count??1)):0;
    const last=Math.max(1,historyLog.state[to].length-removed+1);
    openPanel(labelZone+'に戻す',`<div class="row"><label>上からの位置（1〜${last}）<input id="position" type="number" min="1" max="${last}" value="${to==='gr'?last:1}"></label>
      <button id="insert">指定位置に置く</button></div>`,[
      ['一番上',()=>commit({position:1})],['一番下',()=>commit({position:last}),to==='gr'],
      ['シャッフルして一番上',()=>commit({position:'shuffleTop'})],
      ['加えてシャッフル',()=>commit({position:'shuffle'}),to==='deck']]);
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
function extraLifePanel(from,card,links) {
  const state=historyLog.state;
  const isShield=from==='shield';
  const other=isShield?'battle':'shield';
  const buttons=[];
  if(links.length) {
    for(const link of links){
      const title=links.length===1?'目印を外す':'EX '+link.number+' を外す';
      buttons.push([title,()=>run({type:'clearExtraLife',shieldId:link.shieldId})]);
    }
  } else if(isShield) {
    buttons.push(['目印だけ付ける',()=>run({type:'extraLife',shieldId:card.id}),true]);
  } else if(state.deck.length) {
    buttons.push(['山札の上から1枚追加',()=>run({type:'extraLife',battleId:card.id,fromDeck:true}),true]);
  }
  const instruction=isShield?'対応するバトルゾーンのカードを選びます。':
    links.length?'対応中のシールドです。':'山札から追加するか、既存のシールドを選びます。';
  openPanel('EXライフ'+(links.length?' '+links.map(l=>l.number).join('・'):''),`
    <p>${instruction} どちらかがゾーンを離れると目印が外れます。</p>
    <div class="lifeOptions"></div>`,buttons);
  const options=$('.lifeOptions');
  if(!links.length && buttons.length) options.before($('#content .actions'));
  state[other].forEach((group,index)=>{
    group.cards.forEach((target,part)=>{
      const assignments=pileLinks(other,{cards:[target]});
      const same=assignments.some(l=>links.includes(l));
      if(!isShield && links.length && !same) return;
      const position=(isShield?'バトル ':'シールド ')+(index+1)+
        (group.cards.length>1?'（上から'+(part+1)+'枚目）':'');
      const text=position+'　'+label(target)+(assignments.length?'　EX '+assignments.map(l=>l.number).join('・'):'');
      const btn=makeButton(text,()=>run({type:'extraLife',
        shieldId:isShield?card.id:target.id, battleId:isShield?target.id:card.id}));
      btn.disabled=assignments.some(l=>isShield || l.battleId!=null);
      if(same) btn.classList.add('linked');
      options.append(btn);
    });
  });
  if(!options.children.length) options.textContent=titles[other]+'にカードがありません。';
  if(!buttons.length && !state.deck.length && !isShield) $('#error').textContent='山札が空のため、新しいシールドは追加できません。';
}
function take() {
  const n=historyLog.state.deck.length;
  const options=['temp','hand','mana','grave','shield','battle'].map(z=>'<option value="'+z+'">'+titles[z]+'</option>').join('');
  openPanel('山札の上から移動',`
    <div class="quickTitle">どこでもないゾーンへ <small>残り ${n} 枚</small></div>
    <div id="quickTake"></div>
    <div class="row manualTake"><label>枚数を入力<input id="amount" type="number" min="1" max="${n}" value="1"></label>
    <button id="all">すべて</button></div><label>移動先<select id="destination">${options}</select></label>`,
    [['移動する',()=>{
      const count=$('#amount').valueAsNumber;
      if(!Number.isInteger(count)||count<1||count>n) return $('#error').textContent='1〜'+n+'の整数を指定してください';
      move({from:'deck',index:0,count},$('#destination').value);
    },true]]);
  for(let i=1;i<=5;i++){
    const btn=makeButton(i+'枚',()=>move({from:'deck',index:0,count:i},'temp'));
    btn.disabled=i>n;
    $('#quickTake').append(btn);
  }
  $('#all').onclick=()=>$('#amount').value=n;
  $('#amount').onkeydown=e=>{
    if(e.key==='Enter') $('#content .actions .primary').click();
  };
  $('#amount').select();
}
function locationOf(el) {
  const zone=el.closest('section');
  if(!zone) return null;
  const piece=el.closest('.piece[data-index]');
  return {from:zone.dataset.zone,index:piece?Number(piece.dataset.index):null};
}
const main=$('main');
function highlightLinks(piece) {
  document.querySelectorAll('.lifeMatch').forEach(el=>el.classList.remove('lifeMatch'));
  if(!piece?.dataset.life) return;
  for(const number of piece.dataset.life.split(' ')){
    document.querySelectorAll('[data-life~="'+number+'"]').forEach(el=>el.classList.add('lifeMatch'));
  }
}
main.addEventListener('mouseover',e=>highlightLinks(e.target.closest('[data-life]')));
main.addEventListener('mouseleave',()=>highlightLinks(null));
main.addEventListener('focusin',e=>highlightLinks(e.target.closest('[data-life]')));
main.addEventListener('focusout',()=>highlightLinks(null));
main.onclick=e=>{
  const b=e.target.closest('button');
  if(e.target.closest('#manaMode')) return;
  if(b?.id==='untapMana') return run({type:'untapMana'},'マナを全てアンタップしました');
  if(b?.dataset.rite) return run({type:'zeronRite',rite:b.dataset.rite});
  if(b?.id==='doruUnseal') return run({type:'dorumagedonUnseal'});
  if(b?.id==='doruSeal') return run({type:'dorumagedonSeal'});
  if(b?.dataset.bossCard) {
    const boss = b.dataset.bossCard;
    const now = performance.now();
    const sameBoss = selected?.boss === boss;
    if ((!selected || sameBoss) && lastTap?.boss === boss && (e.detail >= 2 || now - lastTap.time <= doubleTapMs)) {
      return run({type: boss === 'zeron' ? 'zeronTap' : 'dorumagedonTap'});
    }
    lastTap = {boss, time: now};
    return choose(sameBoss ? null : {boss});
  }
  if(b?.id==='shuffle') return run({type:'shuffle'});
  if(b?.id==='shuffleGr') return run({type:'shuffle',zone:'gr'});
  if(b?.id==='take') return take();
  if(b?.id==='draw') return move({from:'deck',index:0},'hand');
  if(b?.id==='grSummon') return run({type:'move',from:'gr',index:0,to:'battle'},'GR召喚しました');
  if(b?.id==='browse') return browse('grave');
  if(b?.id==='browseDeck') return browse('deck');
  if(b?.id==='browseGr') return browse('gr');
  if(b?.id==='browseSpatial') return browse('spatial');
  if(b?.id==='multi') return choose(selected?.from==='temp'&&selected?.indices?null:{from:'temp',indices:[]});
  const dest=locationOf(e.target);
  if(!dest) return;
  const {from,index}=dest;
  if(b?.classList.contains('badge')) return browse(from,index);
  if(selected?.boss) {
    choose(null);
    if(index==null) return;
  }
  const tappable=b?.classList.contains('card') && ['battle','mana'].includes(from) && index!=null;
  const now=performance.now();
  const sameCard=selected && selected.from===from && selected.index===index && selected.part==null && !selected.indices;
  if(tappable && (!selected || sameCard) && lastTap && lastTap.from===from && lastTap.index===index &&
     (e.detail>=2 || now-lastTap.time<=doubleTapMs)) {
    return run({type:'tap',from,index});
  }
  if(selected) {
    if(selected.indices && from==='temp'){
      if(index==null) return;
      const indices=selected.indices.includes(index)?selected.indices.filter(i=>i!==index):[...selected.indices,index];
      return choose({from,index:indices[0],indices});
    }
    if(!selected.indices && !selected.reveal && selected.from===from && !Table.stackable.includes(from) && index!=null && selected.index!==index){
      lastTap=tappable?{from,index,time:now}:null;
      return choose(dest);
    }
    lastTap=tappable && sameCard?{from,index,time:now}:null;
    return move(selected,from,index);
  }
  if(index!=null) {
    lastTap=tappable?{from,index,time:now}:null;
    choose(dest);
  }
};
function clearOver() {
  document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'));
}
main.ondragstart=e=>{
  lastTap=null;
  if(!e.target.matches('.card') || e.target.dataset.bossCard) return e.preventDefault();
  dragging=locationOf(e.target);
  if(!dragging || dragging.index==null) return e.preventDefault();
  if(selected && !selected.boss && selected.from===dragging.from &&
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
  const reorder=dragging.from===dest.from && ['temp','hand','spatial'].includes(dest.from);
  const target=(Table.stackable.includes(dest.from)||reorder)&&dest.index!=null?'.piece[data-index]':'section';
  e.target.closest(target)?.classList.add('over');
};
main.ondrop=e=>{
  e.preventDefault();
  const dest=locationOf(e.target);
  clearOver();
  if(popup.open) popup.close();
  if(dest && dragging) {
    if(dest.from===dragging.from && ['temp','hand','spatial'].includes(dest.from) && !dragging.indices){
      const target=dest.index??historyLog.state[dest.from].length-1;
      if(target!==dragging.index) run({...dragging,type:'reorder',target});
    } else move(dragging,dest.from,dest.index);
  }
  dragging=null;
};
main.ondragend=()=>{dragging=null;clearOver()};
function step(direction) {
  lastTap=null;
  historyLog[direction]();
  render(direction==='undo'?'操作を元に戻しました':'操作をやり直しました');
}
$('#undo').onclick=()=>step('undo');
$('#redo').onclick=()=>step('redo');
$('#deal').onclick=()=>openPanel('同じデッキで配り直す','<p>山札（および超GR・零龍・封印などの初期状態）をリセットしてシールドと手札に5枚ずつ配ります。配り直しも取り消せます。</p>',
  [['キャンセル',()=>popup.close()],['配り直す',()=>run({type:'deal'}),true]]);
function setImage(name,url) {
  const prev=images.get(name);
  if(prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
  if(url) images.set(name,url);
  else images.delete(name);
}

const imageTypes = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
function mediaType(file) {
  if(['image/jpeg','image/png','image/webp'].includes(file.type)) return file.type;
  const dot=String(file.name).lastIndexOf('.');
  return dot<0 ? '' : imageTypes[file.name.slice(dot+1).toLowerCase()] || '';
}

const ImageStore = (() => {
  const dbName='deckroom', storeName='card-images';
  let dbPromise;
  function open() {
    if(typeof indexedDB==='undefined') return Promise.resolve(null);
    if(!dbPromise) dbPromise=new Promise(resolve=>{
      try {
        const req=indexedDB.open(dbName,1);
        req.onupgradeneeded=()=>{
          if(!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName);
        };
        req.onsuccess=()=>resolve(req.result);
        req.onerror=req.onblocked=()=>resolve(null);
      } catch { resolve(null); }
    });
    return dbPromise;
  }
  async function put(name,bytes,type) {
    const db=await open();
    if(!db) return false;
    return new Promise(resolve=>{
      try {
        const tx=db.transaction(storeName,'readwrite');
        tx.objectStore(storeName).put({bytes,type},Recipe.imageKey(name));
        tx.oncomplete=()=>resolve(true);
        tx.onerror=tx.onabort=()=>resolve(false);
      } catch { resolve(false); }
    });
  }
  async function remove(name) {
    const db=await open();
    if(!db) return false;
    return new Promise(resolve=>{
      try {
        const tx=db.transaction(storeName,'readwrite');
        tx.objectStore(storeName).delete(Recipe.imageKey(name));
        tx.oncomplete=()=>resolve(true);
        tx.onerror=tx.onabort=()=>resolve(false);
      } catch { resolve(false); }
    });
  }
  async function clear() {
    const db=await open();
    if(!db) return false;
    return new Promise(resolve=>{
      try {
        const tx=db.transaction(storeName,'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete=()=>resolve(true);
        tx.onerror=tx.onabort=()=>resolve(false);
      } catch { resolve(false); }
    });
  }
  async function count() {
    const db=await open();
    if(!db) return 0;
    return new Promise(resolve=>{
      try {
        const req=db.transaction(storeName,'readonly').objectStore(storeName).count();
        req.onsuccess=()=>resolve(req.result||0);
        req.onerror=()=>resolve(0);
      } catch { resolve(0); }
    });
  }
  async function loadFor(cardNames) {
    const db=await open();
    if(!db) return new Map();
    const unique=[...new Set(cardNames)];
    return new Promise(resolve=>{
      const found=new Map();
      try {
        const store=db.transaction(storeName,'readonly').objectStore(storeName);
        for(const name of unique){
          const req=store.get(Recipe.imageKey(name));
          req.onsuccess=()=>{
            const v=req.result;
            if(v?.bytes && v?.type) found.set(name,new Blob([v.bytes],{type:v.type}));
          };
        }
        store.transaction.oncomplete=()=>resolve(found);
        store.transaction.onerror=store.transaction.onabort=()=>resolve(found);
      } catch { resolve(found); }
    });
  }
  return {put,remove,clear,count,loadFor};
})();

function localFilesFor(name) {
  const files=[];
  for(const info of metadata){
    if(info.name!==name) continue;
    for(const code of info.codes||[]) if(!files.includes(code)) files.push(code);
  }
  const trimmed=name.trim();
  if(/^(?:card)?\d+(?:_\d+)?$/i.test(trimmed)){
    const stem=/^card/i.test(trimmed)?trimmed.toLowerCase():'card'+trimmed;
    const withSuffix=/_\d+$/.test(stem)?stem:stem+'_1';
    for(const s of new Set([withSuffix,stem,trimmed])){
      for(const ext of ['jpg','png','webp','jpeg']){
        const f=s+'.'+ext;
        if(!files.includes(f)) files.push(f);
      }
    }
  } else if(/^[\w-]+\.(?:jpe?g|png|webp)$/i.test(trimmed) && !files.includes(trimmed)) {
    files.push(trimmed);
  }
  return files;
}

async function probeImageFile(file) {
  const src='cards/'+file;
  const img=new Image();
  img.src=src;
  try {
    await img.decode();
    return src;
  } catch { return ''; }
}

async function probeLocalCard(name) {
  for(const file of localFilesFor(name)){
    const src=await probeImageFile(file);
    if(src) return src;
  }
  return '';
}

let imageSyncId=0;
async function syncImages() {
  const extraBossNames = [];
  if (historyLog.config.zeron) extraBossNames.push('零龍');
  if (historyLog.config.dorumagedon) extraBossNames.push('終焉の禁断 ドルマゲドンX');
  const targetNames = [...new Set([...names, ...extraBossNames])];
  const missing = targetNames.filter(name=>!images.has(name));
  const multiSideCodes = [...new Set(metadata.filter(m=>m.kind==='spatial' && m.codes?.length>1).flatMap(m=>m.codes.slice(1)))]
    .filter(code=>!codeImages.has(code));
  if(!missing.length && !multiSideCodes.length) return;
  const syncId=++imageSyncId;
  const found=missing.length ? await ImageStore.loadFor(missing) : new Map();
  if(syncId!==imageSyncId) return;
  let applied=0;
  for(const [name,blob] of found){
    if(images.has(name) || !targetNames.includes(name)) continue;
    const url=URL.createObjectURL(blob);
    const img=new Image();
    img.src=url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      continue;
    }
    if(syncId!==imageSyncId || images.has(name) || !targetNames.includes(name)){
      URL.revokeObjectURL(url);
      continue;
    }
    setImage(name,url);
    applied++;
  }
  const stillMissing = targetNames.filter(name=>!images.has(name));
  if(stillMissing.length){
    const localHits=await Promise.all(stillMissing.map(async name=>[name,await probeLocalCard(name)]));
    if(syncId!==imageSyncId) return;
    for(const [name,src] of localHits){
      if(src && !images.has(name) && targetNames.includes(name)){
        setImage(name,src);
        applied++;
      }
    }
  }
  if(multiSideCodes.length){
    const sideHits=await Promise.all(multiSideCodes.map(async code=>[code,await probeImageFile(code)]));
    if(syncId!==imageSyncId) return;
    for(const [code,src] of sideHits){
      if(src){ codeImages.set(code,src); applied++; }
    }
  }
  if(!applied) return;
  const prev=selected;
  render();
  if(prev) choose(prev);
  if(popup.open && $('#imageList')?.isConnected) showImages();
}

async function updateSavedNote() {
  const n=await ImageStore.count();
  const hasBlob=[...images.values()].some(u=>u.startsWith('blob:'));
  if($('#savedNote')) {
    $('#savedNote').textContent='cards/ 内のカード番号画像やブラウザ保存画像は自動で表示されます'+
      (n?'（ブラウザ保存中 '+n+'種類）。':'。');
  }
  if($('#clearSaved')) $('#clearSaved').disabled=!n && !hasBlob;
}

async function readImages(files,opts={}) {
  const list=[...files];
  const {assignedName=null,fromFolder=false}= typeof opts==='string' ? {assignedName:opts} : opts;
  const panel=$('#imageList');
  const failures=[];
  let count=0, skipped=0;
  const matchItems = [...metadata];
  if (historyLog.config.zeron) matchItems.push({name:'零龍'});
  if (historyLog.config.dorumagedon) matchItems.push({name:'終焉の禁断 ドルマゲドンX'});
  const matchName=Recipe.nameMatcher(matchItems);
  for(const file of list){
    const name=assignedName??matchName(file.name);
    const type=mediaType(file);
    if(!name || !type){
      if(fromFolder) skipped++;
      else failures.push(file.name);
      continue;
    }
    let bytes;
    try {
      bytes=await file.arrayBuffer();
    } catch {
      failures.push(file.name);
      continue;
    }
    const url=URL.createObjectURL(new Blob([bytes],{type}));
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
    imageSyncId++;
    setImage(name,url);
    await ImageStore.put(name,bytes,type);
    count++;
  }
  render();
  if(!panel.isConnected) return;
  showImages();
  if(fromFolder){
    $('#imageStatus').textContent=count+'件を読み込みました'+(skipped?'（デッキ外 '+skipped+'件をスキップ）':'')+'。';
    $('#error').textContent=failures.length?'読み込めない画像を確認してください。 '+failures.join('、'):
      (!count?'このデッキのカード名に一致する画像が見つかりませんでした。':'');
  } else {
    $('#imageStatus').textContent=count+'件を読み込みました。';
    $('#error').textContent=failures.length?'名前または形式を確認してください。 '+failures.join('、'):'';
  }
}

function showImages() {
  const list=$('#imageList');
  list.replaceChildren();
  const displayNames = [...new Set(names)];
  if (historyLog.config.zeron && !displayNames.includes('零龍')) displayNames.push('零龍');
  if (historyLog.config.dorumagedon && !displayNames.includes('終焉の禁断 ドルマゲドンX')) displayNames.push('終焉の禁断 ドルマゲドンX');
  for (const name of displayNames) {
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
    const info=metadata.find(m=>m.name===name);
    const code=info?.codes?.[0]?.replace(/\.[^.]+$/,'');
    const tag=info?.kind==='gr'?' [GR]':info?.kind==='spatial'?' [超次元]':'';
    if(code || tag){
      const sub=document.createElement('small');
      sub.textContent=(tag||'')+(code?' ('+code+')':'');
      caption.append(sub);
    }
    const input=document.createElement('input');
    input.type='file';
    input.accept=$('#batch').accept;
    input.hidden=true;
    input.onchange=()=>readImages(input.files,{assignedName:name});
    row.append(thumb,caption,input,makeButton(images.has(name)?'変更':'選択',()=>input.click()));
    if(images.has(name)) row.append(makeButton('外す',async()=>{
      imageSyncId++;
      setImage(name,null);
      $('#imageStatus').textContent='';
      render();
      showImages();
      await ImageStore.remove(name);
      updateSavedNote();
    }));
    list.append(row);
  }
  updateSavedNote();
}
$('#images').onclick=()=>{
  openPanel('カード画像',`
    <p><code>cards/</code> 内のカード番号画像（例：<code>card73712493_1.jpg</code>）はURL読込時に自動反映されます。手動でファイルやフォルダを選ぶ場合も、カード番号またはカード名で照合できます。</p>
    <label>一括選択（JPEG・PNG・WebP）<input type="file" id="batch" accept="image/jpeg,image/png,image/webp" multiple></label>
    <input type="file" id="folder" webkitdirectory multiple hidden>
    <div class="row">
      <button id="pickFolder" type="button">フォルダから一括読込</button>
      <button id="clearSaved" type="button" disabled>保存画像を全消去</button>
    </div>
    <small id="savedNote">画像はこの端末のブラウザ内にのみ保存され、再読み込み後も維持されます。</small>
    <output id="imageStatus"></output>
    <div id="imageList"></div>`,[['完了',()=>popup.close(),true]]);
  $('#batch').onchange=e=>{ readImages(e.target.files); e.target.value=''; };
  $('#folder').onchange=e=>{ readImages(e.target.files,{fromFolder:true}); e.target.value=''; };
  $('#pickFolder').onclick=()=>$('#folder').click();
  $('#clearSaved').onclick=async()=>{
    imageSyncId++;
    for(const name of [...images.keys()]) setImage(name,null);
    $('#imageStatus').textContent='このブラウザの保存画像を消去しました。';
    $('#error').textContent='';
    render();
    showImages();
    await ImageStore.clear();
    updateSavedNote();
  };
  showImages();
};
$('#help').onclick=()=>openPanel('操作方法',`
  <p><b>マナ</b>　多色カードはタップして置かれ、色帯に各文明が表示されます。「全てアンタップ」でマナだけをまとめて起こせます。1列に収まらないときは一覧に切り替わり、タップ中は点線と金色の矢印で示します。左のメニューで表示を固定できます。</p>
  <p><b>山札の上から移動</b>　1〜5枚のボタンでどこでもないゾーンに直接移動します。枚数入力と移動先の指定もできます。</p>
  <p><b>EXライフ</b>　登場時に山札の上から通常は1枚、エクストラEXライフは2枚まで、裏向きでシールドに追加します。対応する番号がクリーチャーにも付きます。手動で目印を設定・解除することもできます。</p>
  <p><b>移動・タップ</b>　カードをドラッグするか、カードと移動先を順にクリックします。バトルゾーンとマナゾーンのカード（および卍誕後の零龍など）は2連打でもタップ・アンタップできます。</p>
  <p><b>アドバンス（零龍・超GR・超次元）</b>　零龍は4つの「儀」をクリックしてリンクすると零龍卍誕します。超GRゾーンの「GR召喚」で上から1枚をバトルゾーンに出せ、場を離れたGR・超次元カードはルール通り元の外部ゾーンへ戻ります。</p>
  <p><b>並べ替え</b>　手札やどこでもないゾーンでは、移したい位置のカードにドラッグします。「複数選択」ではクリックした順にまとめて移動できます。</p>
  <p><b>カードの確認</b>　表向きのカードにカーソルを合わせると効果が表示されます。カード選択後の「詳細」で全文の確認や編集ができます。</p>
  <p><b>カード画像</b>　<code>cards/</code> フォルダの画像や「カード画像」で設定した手元の画像を表示でき、表向きのカードを選ぶと「拡大」で確認できます。</p>
  <p><b>重ねる・束から抜く</b>　シールドやバトルゾーンのカードに別のカードを置けます。右下の枚数から1枚だけ選んで移動することもできます。</p>
  <p><b>墓地・山札・超GRの確認</b>　「一覧を見る」「全部見る」ではクリックした順に複数枚を選んでまとめて移動できます。</p>
  <p><b>取り消し</b>　Ctrl / ⌘ + Z で元に戻し、Shift を加えるとやり直せます。</p>`);
document.addEventListener('pointerdown',e=>{
  if(lastTap){
    const bossBtn = e.target.closest('[data-boss-card]');
    if (lastTap.boss) {
      if (!bossBtn || bossBtn.dataset.bossCard !== lastTap.boss) lastTap = null;
    } else {
      const d=locationOf(e.target);
      if(!e.target.closest('.card') || !d || d.from!==lastTap.from || d.index!==lastTap.index) lastTap=null;
    }
  }
  if(popup.open && popup.classList.contains('floating') && !popup.contains(e.target)) {
    if(!locationOf(e.target) && !e.target.closest('#bar')) choose(null);
    popup.close();
  }
},true);
document.addEventListener('keydown',e=>{
  if(popup.open && popup.classList.contains('floating') && e.key==='Escape') {
    choose(null);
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
