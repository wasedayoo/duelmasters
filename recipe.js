// Public recipe and card lookups only. No images or deck contents are cached here.
const Recipe = (() => {
  const base = 'https://firestore.googleapis.com/v1/projects/prod-deckmaker-8345f/databases/(default)/documents/version/2/dm_decks/';
  const catalogue = 'https://d23r8jlqp3e2gc.cloudfront.net/api/v1/dm/cards?main-card-ids=';
  const civilizations = [['light','光'],['water','水'],['dark','闇'],['fire','火'],['nature','自然'],['zero','無色']];

  function deckId(value) {
    let url;
    try { url = new URL(value); } catch { throw Error('ガチまとめのデッキレシピURLを入力してください。'); }
    if (url.origin !== 'https://gachi-matome.com' || !/^\/deckrecipe-detail-dm\/?$/.test(url.pathname)
        || url.username || url.password) throw Error('ガチまとめのデュエマ用デッキレシピURLを指定してください。');
    const ids = url.searchParams.getAll('tcgrevo_deck_maker_deck_id');
    if (ids.length !== 1 || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(ids[0]))
      throw Error('URLのデッキIDを確認してください。');
    return ids[0].toLowerCase();
  }

  function parseDeck(data) {
    const f = data?.fields;
    if (f?.publish_status?.stringValue !== 'public' || f.deleted_at?.nullValue !== null)
      throw Error('公開中のデッキを指定してください。非公開・削除済みのデッキは読み込めません。');
    const entries = f.main_cards?.arrayValue?.values;
    if (!Array.isArray(entries) || entries.length !== 40)
      throw Error('メインデッキが' + (entries?.length ?? 0) + '枚です。40枚のレシピを指定してください。');
    const ids = entries.map(e => Number(e?.mapValue?.fields?.main_card_id?.integerValue));
    if (ids.some(id => !Number.isSafeInteger(id) || id < 1)) throw Error('カードIDを確認できませんでした。');
    return {ids, title: f.name?.stringValue?.trim() || '公開デッキ'};
  }

  function resolve({ids,title}, records) {
    if (!Array.isArray(records)) throw Error('カード情報の形式が変わりました。');
    const byId = new Map(records.map(r => [Number(r.main_card_id), r]));
    const cards = ids.map(id => {
      const r = byId.get(id);
      if (typeof r?.name !== 'string' || !r.name.trim())
        throw Error('カード名を取得できませんでした（ID ' + id + '）。');
      return {
        name: r.name.trim(),
        text: typeof r.card_text === 'string' ? r.card_text.replace(/<br\s*\/?>/gi, '\n').trim() : '',
        colors: civilizations.filter(([k]) => r['is_'+k] === true).map(([,label]) => label),
        cost: r.cost == null ? '' : String(r.cost),
        power: r.power == null ? '' : String(r.power)
      };
    });
    return {title, cards};
  }

  async function read(url, signal) {
    const response = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'});
    if (response.status === 404 || response.status === 403) throw Error('公開データが見つからないか、アクセスできません。');
    if (!response.ok) throw Error('公開データの取得に失敗しました。時間をおいて再試行してください。');
    return response.json();
  }

  async function load(value, signal) {
    const url = new URL(base + deckId(value));
    for (const key of ['publish_status','deleted_at','name','main_cards']) url.searchParams.append('mask.fieldPaths',key);
    const deck = parseDeck(await read(url,signal));
    const ids = [...new Set(deck.ids)].join(',');
    return resolve(deck, await read(catalogue + ids,signal));
  }

  function manual(input) {
    const cards = [];
    for (const line of input.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [raw, ...body] = line.split('\t');
      const match = raw.trim().match(/^(\d+)\s*[x×]\s+(.+)$/i);
      const name = (match ? match[2] : raw).trim();
      const count = match ? Number(match[1]) : 1;
      if (!name || count < 1 || count > 40) throw Error('カード名と枚数を確認してください。');
      const text = body.join(' ').replaceAll('\\n','\n').trim();
      for (let i=0;i<count;i++) cards.push({name,text,colors:[],cost:'',power:''});
    }
    if (cards.length !== 40) throw Error('現在'+cards.length+'枚です。40枚を入力してください。');
    return cards;
  }
  return {deckId, parseDeck, resolve, load, manual};
})();
if (typeof module !== 'undefined') module.exports = Recipe;
