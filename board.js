// Cards are identified by their original position, even when names repeat.
// The first pile is the top of the deck. Within each pile, index 0 is on top.
const Table = (() => {
  const zones = ['deck', 'hand', 'shield', 'battle', 'mana', 'grave', 'temp'];
  const stackable = ['shield', 'battle'];
  const pile = cards => ({ cards, tapped: false });
  const single = card => pile([card]);

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }

  function deal() {
    const state = Object.fromEntries(zones.map(z => [z, []]));
    state.deck = Array.from({length: 40}, (_, id) => single({id, down: true}));
    shuffle(state.deck);
    state.shield = state.deck.splice(0, 5);
    state.hand = state.deck.splice(0, 5);
    for (const p of state.hand) p.cards[0].down = false;
    return state;
  }

  function validate(state) {
    const seen = new Set();
    for (const z of zones) {
      for (const p of state[z]) {
        if (!p.cards.length || (!stackable.includes(z) && p.cards.length > 1))
          throw Error('束の構成が不正です');
        for (const c of p.cards) {
          if (seen.has(c.id) || !Number.isInteger(c.id) || c.id < 0 || c.id >= 40)
            throw Error('カードが重複しています');
          seen.add(c.id);
        }
      }
    }
    if (seen.size !== 40) throw Error('カード枚数が合いません');
  }

  function apply(state, action) {
    const {type, from, index, part, count = 1, to, target, bottom, position, down} = action;
    if (type === 'deal') return deal();
    const next = structuredClone(state);
    if (type === 'shuffle') {
      shuffle(next.deck);
      return next;
    }
    const src = next[from];
    const group = src?.[index];
    if (!group || (part != null && !group.cards[part])) throw Error('カードを選んでください');
    if (type === 'reorder' && ['hand','temp'].includes(from)) {
      if (!Number.isInteger(target) || !src[target]) throw Error('並べ替える位置を選んでください');
      src.splice(index,1);
      src.splice(target,0,group);
    } else if (type === 'tap' && ['battle', 'mana'].includes(from)) {
      group.tapped = !group.tapped;
    } else if (type === 'flip' && ['mana','shield','battle'].includes(from)) {
      const card = group.cards[part ?? 0];
      card.down = !card.down;
    } else if (type === 'move' && zones.includes(to)) {
      const dst = next[to];
      // Keep the destination object across removals in the same zone.
      const receiver = target == null ? null : dst[target];
      if (target != null && (!receiver || !stackable.includes(to) || receiver === group))
        throw Error('別の束を選んでください');
      if (from === 'deck' && index !== 0) throw Error('山札の上から移動してください');
      let cards;
      if (action.indices != null) {
        const indices = action.indices;
        if (from !== 'temp' || to === from || !Array.isArray(indices) || indices.length === 0 ||
            indices[0] !== index || indices.some(i => !Number.isInteger(i) || !src[i]) ||
            new Set(indices).size !== indices.length) throw Error('移動するカードを確認してください');
        cards = indices.map(i => src[i].cards[0]);
        for (const i of [...indices].sort((a,b)=>b-a)) src.splice(i,1);
      } else if (part != null) {
        cards = group.cards.splice(part, 1);
        if (!group.cards.length) src.splice(index, 1);
      } else {
        if (!Number.isInteger(count) || count < 1 || count > src.length - index ||
            (count > 1 && from !== 'deck')) throw Error('枚数を確認してください');
        cards = src.splice(index, count).flatMap(p => p.cards);
      }

      for (const c of cards) {
        if (from === 'shield' && to === 'shield' && action.keepFaces) continue;
        c.down = to === 'deck' || (to === 'shield' && (down ?? true)) ||
          (to === 'battle' && (down ?? (from === 'battle' && c.down)));
      }
      if (to === 'deck') {
        if (position === 'shuffle') {
          dst.push(...cards.map(single));
          shuffle(dst);
        } else {
          if (!Number.isInteger(position) || position < 1 || position > dst.length + 1)
            throw Error('山札の位置を確認してください');
          dst.splice(position - 1, 0, ...cards.map(single));
        }
      } else if (receiver) {
        if (bottom) receiver.cards.push(...cards);
        else receiver.cards.unshift(...cards);
      } else if (stackable.includes(to) && stackable.includes(from) && cards.length > 1) {
        dst.push(pile(cards));
      } else {
        dst.push(...cards.map(single));
      }
    } else throw Error('この操作はできません');
    validate(next);
    return next;
  }

  class History {
    constructor() {
      this.state = deal();
      this.past = [];
      this.future = [];
    }
    run(action) {
      const next = apply(this.state, action);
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
  return {History, zones, stackable, validate};
})();

if (typeof module !== 'undefined') module.exports = Table;
