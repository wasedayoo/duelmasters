// Cards are identified by their original position, even when names repeat.
// The first pile is the top of the deck. Within each pile, index 0 is on top.
const Table = (() => {
  const zones = ['deck', 'hand', 'shield', 'battle', 'mana', 'grave', 'temp', 'gr', 'spatial'];
  const mainOnlyZones = ['deck', 'hand', 'shield', 'mana', 'grave'];
  const stackable = ['shield', 'battle'];
  const zeronRites = ['hand', 'grave', 'destroy', 'revive'];
  const pile = cards => ({ cards, tapped: false });
  const single = card => pile([card]);
  const manaColors = info => ['光','水','闇','火','自然'].filter(color => info?.colors?.includes(color));

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }

  function normalizeConfig(cfg = {}) {
    const main = Number.isInteger(cfg.main) && cfg.main >= 40 && cfg.main <= 60 ? cfg.main : 40;
    const gr = Number.isInteger(cfg.gr) && cfg.gr >= 0 && cfg.gr <= 12 ? cfg.gr : 0;
    const spatial = Number.isInteger(cfg.spatial) && cfg.spatial >= 0 && cfg.spatial <= 8 ? cfg.spatial : 0;
    return { main, gr, spatial, zeron: Boolean(cfg.zeron), dorumagedon: Boolean(cfg.dorumagedon) };
  }

  function deal(rawCfg = {}) {
    const cfg = normalizeConfig(rawCfg);
    const state = Object.fromEntries(zones.map(z => [z, []]));
    state.extraLife = [];
    state.total = cfg.main + cfg.gr + cfg.spatial;
    state.deck = Array.from({length: cfg.main}, (_, id) => single({id, down: true}));
    shuffle(state.deck);
    state.shield = state.deck.splice(0, 5);
    state.hand = state.deck.splice(0, 5);
    for (const p of state.hand) p.cards[0].down = false;
    if (cfg.gr) {
      state.gr = Array.from({length: cfg.gr}, (_, i) => single({id: cfg.main + i, down: true, kind: 'gr'}));
      shuffle(state.gr);
    }
    if (cfg.spatial) {
      const base = cfg.main + cfg.gr;
      state.spatial = Array.from({length: cfg.spatial}, (_, i) =>
        single({id: base + i, down: false, kind: 'spatial', side: 0}));
    }
    state.zeron = cfg.zeron
      ? {hand: false, grave: false, destroy: false, revive: false, bantan: false, tapped: false}
      : null;
    if (cfg.dorumagedon) {
      const seals = state.deck.splice(0, 4).map(p => ({...p.cards[0], down: true}));
      state.dorumagedon = {seals, exploded: seals.length === 0, tapped: false};
    } else {
      state.dorumagedon = null;
    }
    return state;
  }

  function validate(state) {
    const total = state.total ?? 40;
    const seen = new Set();
    const checkCard = c => {
      if (seen.has(c.id) || !Number.isInteger(c.id) || c.id < 0 || c.id >= total)
        throw Error('カードが重複しています');
      seen.add(c.id);
    };
    for (const z of zones) {
      for (const p of state[z] || []) {
        if (!p.cards.length || (!stackable.includes(z) && p.cards.length > 1))
          throw Error('束の構成が不正です');
        for (const c of p.cards) {
          if (c.kind === 'gr' && (mainOnlyZones.includes(z) || z === 'spatial'))
            throw Error('GRカードの配置が不正です');
          if (c.kind === 'spatial' && (mainOnlyZones.includes(z) || z === 'gr'))
            throw Error('超次元カードの配置が不正です');
          if (!c.kind && (z === 'gr' || z === 'spatial'))
            throw Error('メインデッキのカードは外部ゾーンに置けません');
          checkCard(c);
        }
      }
    }
    for (const c of state.dorumagedon?.seals || []) {
      if (c.kind) throw Error('封印の構成が不正です');
      checkCard(c);
    }
    if (seen.size !== total) throw Error('カード枚数が合いません');
  }

  function placeInPileDeck(dst, cards, position) {
    if (position === 'shuffle') {
      dst.push(...cards.map(single));
      shuffle(dst);
    } else if (position === 'shuffleTop') {
      shuffle(dst);
      dst.unshift(...cards.map(single));
    } else {
      if (!Number.isInteger(position) || position < 1 || position > dst.length + 1)
        throw Error('位置を確認してください');
      dst.splice(position - 1, 0, ...cards.map(single));
    }
  }

  // Link individual cards, not their positions. Stacking and removing unrelated
  // cards must not transfer a marker to a different shield or creature.
  function contains(groups, id) {
    return groups.some(p => p.cards.some(c => c.id === id));
  }

  function extraLifeCount(text) {
    // Only a keyword at the start of an ability counts. Other effects can
    // mention EX life shields without granting the ability to this card.
    const abilities = String(text ?? '').normalize('NFKC').split(/[\n\r■◆●•]/);
    let count = 0;
    for (const line of abilities) {
      const match = line.trim().match(/^(?:・\s*)?(エクストラ\s*)?EX\s*ライフ(?=$|\s|[(:])/i);
      if (match?.[1]) return 2;
      if (match) count = 1;
    }
    return count;
  }

  function setExtraLife(state, action, limit = 1) {
    const links = state.extraLife;
    const battleId = action.battleId ?? null;
    let shieldId = action.shieldId;
    if (battleId !== null && !contains(state.battle, battleId))
      throw Error('バトルゾーンのカードを選んでください');
    if (action.fromDeck) {
      if (battleId === null || !state.deck.length) throw Error('山札から追加できません');
      const top = state.deck.shift();
      top.cards[0].down = true;
      shieldId = top.cards[0].id;
      state.shield.push(top);
    }
    if (!contains(state.shield, shieldId)) throw Error('シールドを選んでください');
    const existing = links.find(link => link.shieldId === shieldId);
    if (battleId !== null && links.filter(link => link !== existing && link.battleId === battleId).length >= limit)
      throw Error('このカードにはすでにEXライフがあります');
    if (existing) {
      existing.battleId = battleId;
    } else {
      let number = 1;
      while (links.some(link => link.number === number)) number++;
      links.push({number, shieldId, battleId});
    }
  }

  function apply(state, action, cfg, cardInfo) {
    const {type, from, index, part, count = 1, to, target, bottom, position, down} = action;
    if (type === 'deal') return deal(cfg);
    const next = structuredClone(state);
    if (type === 'untapMana') {
      for (const group of next.mana) group.tapped = false;
      return next;
    }
    if (type === 'extraLife' || type === 'clearExtraLife') {
      if (type === 'extraLife') setExtraLife(next, action);
      else next.extraLife = next.extraLife.filter(link => link.shieldId !== action.shieldId);
      validate(next);
      return next;
    }
    if (type === 'shuffle') {
      const zone = action.zone || 'deck';
      if (!['deck', 'gr'].includes(zone)) throw Error('この操作はできません');
      shuffle(next[zone]);
      return next;
    }
    if (type === 'zeronRite') {
      if (!next.zeron || !zeronRites.includes(action.rite)) throw Error('零龍は使用していません');
      if (next.zeron.bantan) {
        next.zeron[action.rite] = false;
        next.zeron.bantan = false;
        next.zeron.tapped = false;
      } else {
        next.zeron[action.rite] = !next.zeron[action.rite];
        if (zeronRites.every(r => next.zeron[r])) {
          next.zeron.bantan = true;
          next.zeron.tapped = false;
        }
      }
      return next;
    }
    if (type === 'zeronTap') {
      if (!next.zeron?.bantan) throw Error('零龍はまだ卍誕していません');
      next.zeron.tapped = !next.zeron.tapped;
      return next;
    }
    if (type === 'dorumagedonUnseal') {
      if (!next.dorumagedon || !next.dorumagedon.seals.length) throw Error('外せる封印がありません');
      const idx = Number.isInteger(action.sealIndex) ? action.sealIndex : 0;
      if (!next.dorumagedon.seals[idx]) throw Error('封印を選んでください');
      const [seal] = next.dorumagedon.seals.splice(idx, 1);
      seal.down = false;
      next.grave.push(single(seal));
      if (!next.dorumagedon.seals.length) {
        next.dorumagedon.exploded = true;
        next.dorumagedon.tapped = false;
      }
      validate(next);
      return next;
    }
    if (type === 'dorumagedonSeal') {
      if (!next.dorumagedon || !next.deck.length) throw Error('山札がありません');
      const [top] = next.deck.splice(0, 1);
      next.dorumagedon.seals.unshift({...top.cards[0], down: true});
      next.dorumagedon.exploded = false;
      next.dorumagedon.tapped = false;
      validate(next);
      return next;
    }
    if (type === 'dorumagedonTap') {
      if (!next.dorumagedon?.exploded) throw Error('まだ禁断爆発していません');
      next.dorumagedon.tapped = !next.dorumagedon.tapped;
      return next;
    }

    const src = next[from];
    const group = src?.[index];
    if (!group || (part != null && !group.cards[part])) throw Error('カードを選んでください');
    if (type === 'reorder' && ['hand', 'temp', 'spatial'].includes(from)) {
      if (!Number.isInteger(target) || !src[target]) throw Error('並べ替える位置を選んでください');
      src.splice(index, 1);
      src.splice(target, 0, group);
    } else if (type === 'tap' && ['battle', 'mana'].includes(from)) {
      group.tapped = !group.tapped;
    } else if (type === 'flip' && ['mana', 'shield', 'battle'].includes(from)) {
      const card = group.cards[part ?? 0];
      card.down = !card.down;
    } else if (type === 'cycleSide' && ['battle', 'spatial'].includes(from)) {
      const card = group.cards[part ?? 0];
      const maxSides = Number.isInteger(action.maxSides) && action.maxSides > 1 ? action.maxSides : 2;
      card.side = ((card.side || 0) + 1) % maxSides;
    } else if (type === 'move' && zones.includes(to)) {
      const dst = next[to];
      // Keep the destination object across removals in the same zone.
      const receiver = target == null ? null : dst[target];
      if (target != null && (!receiver || !stackable.includes(to) || receiver === group))
        throw Error('別の束を選んでください');
      let cards;
      if (action.indices != null) {
        const indices = action.indices;
        const sameZoneAllowed = (from === 'deck' && to === 'deck') || (from === 'gr' && to === 'gr');
        if (!['temp', 'grave', 'deck', 'gr', 'spatial'].includes(from) || (to === from && !sameZoneAllowed) ||
            !Array.isArray(indices) || indices.length === 0 ||
            indices[0] !== index || indices.some(i => !Number.isInteger(i) || !src[i]) ||
            new Set(indices).size !== indices.length) throw Error('移動するカードを確認してください');
        cards = indices.map(i => src[i].cards[0]);
        for (const i of [...indices].sort((a, b) => b - a)) src.splice(i, 1);
      } else if (part != null) {
        cards = group.cards.splice(part, 1);
        if (!group.cards.length) src.splice(index, 1);
      } else {
        if (to === from && !['shield', 'battle', 'deck', 'gr'].includes(from))
          throw Error('移動先を確認してください');
        if (!Number.isInteger(count) || count < 1 || count > src.length - index ||
            (count > 1 && (!['deck', 'gr'].includes(from) || index !== 0))) throw Error('枚数を確認してください');
        cards = src.splice(index, count).flatMap(p => p.cards);
      }
      if (from === 'deck' && to !== 'deck' && action.shuffleDeck) shuffle(src);
      if (from === 'gr' && to !== 'gr' && action.shuffleDeck) shuffle(src);

      // Separate GR and Hyperspatial cards when moving to zones where rules redirect them.
      const grRedirect = [];
      const spatialRedirect = [];
      const normalCards = [];
      for (const c of cards) {
        if (c.kind === 'gr' && !['battle', 'temp', 'gr'].includes(to)) {
          c.down = true;
          grRedirect.push(c);
        } else if (c.kind === 'spatial' && !['battle', 'temp', 'spatial'].includes(to)) {
          c.down = false;
          c.side = 0;
          spatialRedirect.push(c);
        } else if (!c.kind && (to === 'gr' || to === 'spatial')) {
          throw Error('メインデッキのカードは外部ゾーンに置けません');
        } else {
          normalCards.push(c);
        }
      }
      for (const c of grRedirect) next.gr.push(single(c));
      for (const c of spatialRedirect) next.spatial.push(single(c));

      if (normalCards.length) {
        for (const c of normalCards) {
          if (from === 'shield' && to === 'shield' && action.keepFaces) continue;
          if (to === 'spatial') {
            c.down = false;
            c.side = 0;
          } else {
            c.down = (to === 'deck' || to === 'gr') || (to === 'shield' && (down ?? true)) ||
              (to === 'battle' && (down ?? (from === 'battle' && c.down)));
          }
        }
        if (to === 'deck') {
          if (position !== 'shuffle' && position !== 'shuffleTop' &&
              (!Number.isInteger(position) || position < 1 || position > dst.length + 1))
            throw Error('山札の位置を確認してください');
          placeInPileDeck(dst, normalCards, position);
        } else if (to === 'gr') {
          const pos = position ?? (dst.length + 1);
          placeInPileDeck(dst, normalCards, pos);
        } else if (receiver) {
          if (bottom) receiver.cards.push(...normalCards);
          else receiver.cards.unshift(...normalCards);
        } else if (stackable.includes(to) && stackable.includes(from) && normalCards.length > 1) {
          dst.push(pile(normalCards));
        } else if (to === 'mana') {
          for (const card of normalCards) {
            const group = single(card);
            group.tapped = manaColors(cardInfo(card.id)).length > 1;
            dst.push(group);
          }
        } else {
          dst.push(...normalCards.map(single));
        }
        // All selected cards have already left their source. Only the new
        // face-up tops of battle piles enter play, never seals or cards below.
        if (to === 'battle' && from !== 'battle') {
          for (const card of normalCards) {
            if (!next.deck.length) break;
            if (card.down || !dst.some(p => p.cards[0] === card)) continue;
            const count = extraLifeCount(cardInfo(card.id)?.text);
            for (let i = 0; i < count && next.deck.length; i++) {
              setExtraLife(next, {battleId: card.id, fromDeck: true}, count);
            }
          }
        }
      }
    } else throw Error('この操作はできません');
    if (type === 'move' && (from === 'shield' || from === 'battle')) {
      next.extraLife = next.extraLife.filter(link =>
        contains(next.shield, link.shieldId) &&
        (link.battleId === null || contains(next.battle, link.battleId)));
    }
    validate(next);
    return next;
  }

  class History {
    constructor(cfg = {}, cardInfo = () => undefined) {
      this.cardInfo = cardInfo;
      this.config = normalizeConfig(cfg);
      this.state = deal(this.config);
      this.past = [];
      this.future = [];
    }
    run(action) {
      const next = apply(this.state, action, this.config, this.cardInfo);
      this.past.push(this.state);
      this.state = next;
      this.future.length = 0;
    }
    undo() {
      if (!this.past.length) return;
      this.future.push(this.state);
      this.state = this.past.pop();
    }
    redo() {
      if (!this.future.length) return;
      this.past.push(this.state);
      this.state = this.future.pop();
    }
  }
  return {History, zones, stackable, zeronRites, validate, extraLifeCount, manaColors};
})();

if (typeof module !== 'undefined') module.exports = Table;
