// Public recipe and card lookups only. No images or deck contents are cached here.
const Recipe = (() => {
  const base = 'https://firestore.googleapis.com/v1/projects/prod-deckmaker-8345f/databases/(default)/documents/version/2/dm_decks/';
  const catalogue = 'https://d23r8jlqp3e2gc.cloudfront.net/api/v1/dm/cards?main-card-ids=';
  const civilizations = [['light','光'],['water','水'],['dark','闇'],['fire','火'],['nature','自然'],['zero','無色']];
  const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
  const docIdPattern = /^[A-Za-z\d]{16,32}$/;

  function deckId(value) {
    const cleaned = String(value).replace(/^[\s\u200b-\u200f\u2060\ufeff]+|[\s\u200b-\u200f\u2060\ufeff]+$/g, '');
    let url;
    try { url = new URL(cleaned); } catch { throw Error('ガチまとめのデッキレシピURLを入力してください。'); }
    if (url.origin !== 'https://gachi-matome.com' || !/^\/deckrecipe-detail-dm\/?$/.test(url.pathname)
        || url.username || url.password) throw Error('ガチまとめのデュエマ用デッキレシピURLを指定してください。');
    const ids = url.searchParams.getAll('tcgrevo_deck_maker_deck_id');
    if (ids.length !== 1) throw Error('URLのデッキIDを確認してください。');
    const raw = ids[0];
    if (uuidPattern.test(raw)) return raw.toLowerCase();
    if (docIdPattern.test(raw)) return raw;
    throw Error('URLのデッキIDを確認してください。');
  }

  function codeFile(value) {
    if (typeof value !== 'string') return '';
    const baseName = value.trim();
    return /^[\w-]+\.(?:jpe?g|png|webp)$/i.test(baseName) ? baseName : '';
  }

  function parseZoneEntries(entries) {
    if (!Array.isArray(entries) || !entries.length) return {ids: [], codes: []};
    const ids = entries.map(e => Number(e?.mapValue?.fields?.main_card_id?.integerValue));
    if (ids.some(id => !Number.isSafeInteger(id) || id < 1)) throw Error('カードIDを確認できませんでした。');
    const codes = entries.map(e => {
      const mf = e?.mapValue?.fields;
      return [...new Set([mf?.large_image_url?.stringValue, mf?.thumbnail_url?.stringValue].map(codeFile).filter(Boolean))];
    });
    return {ids, codes};
  }

  function parseDeck(data) {
    const f = data?.fields;
    if (f?.publish_status?.stringValue !== 'public' || f.deleted_at?.nullValue !== null)
      throw Error('公開中のデッキを指定してください。非公開・削除済みのデッキは読み込めません。');
    const mainEntries = f.main_cards?.arrayValue?.values;
    const hyperRaw = f.hyper_spatial_cards?.arrayValue?.values || [];
    const grRaw = f.gr_cards?.arrayValue?.values || [];
    const maxMain = Array.isArray(hyperRaw) && hyperRaw.length > 0 ? 60 : 40;
    if (!Array.isArray(mainEntries) || mainEntries.length < 40 || mainEntries.length > maxMain)
      throw Error('メインデッキが' + (mainEntries?.length ?? 0) + '枚です。40枚のレシピを指定してください。');
    if (Array.isArray(grRaw) && grRaw.length > 12)
      throw Error('超GRゾーンが' + grRaw.length + '枚です（上限12枚）。');
    if (Array.isArray(hyperRaw) && hyperRaw.length > 8)
      throw Error('超次元ゾーンが' + hyperRaw.length + '枚です（上限8枚）。');
    const main = parseZoneEntries(mainEntries);
    const gr = parseZoneEntries(grRaw);
    const spatial = parseZoneEntries(hyperRaw);
    return {
      ids: main.ids,
      codes: main.codes,
      gr,
      spatial,
      zeron: f.zeron?.booleanValue === true,
      dorumagedon: f.dorumagedon?.booleanValue === true,
      title: f.name?.stringValue?.trim() || '公開デッキ'
    };
  }

  function resolveZone(zone, byId, kind = '') {
    if (!zone?.ids?.length) return [];
    return zone.ids.map((id, index) => {
      const r = byId.get(id);
      if (typeof r?.name !== 'string' || !r.name.trim())
        throw Error('カード名を取得できませんでした（ID ' + id + '）。');
      const extra = Array.isArray(r.image_paths) ? r.image_paths.map(codeFile).filter(Boolean) : [];
      const fileCodes = [...new Set([...(zone.codes?.[index] || []), ...extra])];
      return {
        name: r.name.trim(),
        text: typeof r.card_text === 'string' ? r.card_text.replace(/<br\s*\/?>/gi, '\n').trim() : '',
        colors: civilizations.filter(([k]) => r['is_'+k] === true).map(([,label]) => label),
        cost: r.cost == null ? '' : String(r.cost),
        power: r.power == null ? '' : String(r.power),
        ...(fileCodes.length ? {codes: fileCodes} : {}),
        ...(kind ? {kind} : {}),
        cardId: String(id)
      };
    });
  }

  function resolve({ids, codes = [], gr = {ids: [], codes: []}, spatial = {ids: [], codes: []}, zeron = false, dorumagedon = false, title}, records) {
    if (!Array.isArray(records)) throw Error('カード情報の形式が変わりました。');
    const byId = new Map(records.map(r => [Number(r.main_card_id), r]));
    return {
      title,
      cards: resolveZone({ids, codes}, byId),
      grCards: resolveZone(gr, byId, 'gr'),
      spatialCards: resolveZone(spatial, byId, 'spatial'),
      zeron: Boolean(zeron),
      dorumagedon: Boolean(dorumagedon)
    };
  }

  async function read(url, signal) {
    const response = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'});
    if (response.status === 404 || response.status === 403) throw Error('公開データが見つからないか、アクセスできません。');
    if (!response.ok) throw Error('公開データの取得に失敗しました。時間をおいて再試行してください。');
    return response.json();
  }

  async function load(value, signal) {
    const url = new URL(base + deckId(value));
    for (const key of ['publish_status','deleted_at','name','main_cards','gr_cards','hyper_spatial_cards','zeron','dorumagedon'])
      url.searchParams.append('mask.fieldPaths',key);
    const deck = parseDeck(await read(url,signal));
    const allIds = [...new Set([...deck.ids, ...deck.gr.ids, ...deck.spatial.ids])].join(',');
    return resolve(deck, await read(catalogue + allIds,signal));
  }

  function parseLines(input, maxLimit) {
    const cards = [];
    for (const line of String(input || '').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [raw, ...body] = line.split('\t');
      const match = raw.trim().match(/^(\d+)\s*[x×]\s+(.+)$/i);
      const name = (match ? match[2] : raw).trim();
      const count = match ? Number(match[1]) : 1;
      if (!name || count < 1 || count > maxLimit) throw Error('カード名と枚数を確認してください。');
      const text = body.join(' ').replaceAll('\\n','\n').trim();
      for (let i=0;i<count;i++) cards.push({name,text,colors:[],cost:'',power:''});
    }
    return cards;
  }

  function manual(input, allowExtended = false) {
    const maxMain = allowExtended ? 60 : 40;
    const cards = parseLines(input, maxMain);
    if (cards.length < 40 || cards.length > maxMain)
      throw Error('現在'+cards.length+'枚です。40枚を入力してください。');
    return cards;
  }

  function manualExtra(input, maxCount, label, kind) {
    const cards = parseLines(input, maxCount).map(c => ({...c, kind}));
    if (cards.length > maxCount)
      throw Error(label + 'が現在' + cards.length + '枚です。' + maxCount + '枚以下で入力してください。');
    return cards;
  }

  function imageKey(value) {
    const normalized = String(value).normalize('NFKC').trim().toLowerCase()
      .replace(/[\u301c\uff5e~]/g, '~');
    return normalized.replace(/[\\/:*?"<>|“”‘’'`\s_\-]+/g, '') || normalized;
  }

  function codeVariants(code) {
    const stem = String(code).replace(/\.[^.]+$/, '').trim().toLowerCase().replace(/-/g, '_');
    if (!stem) return [];
    const baseStem = stem.replace(/_\d+$/, '');
    return [...new Set([stem, baseStem, stem.replace(/^card_?/, ''), baseStem.replace(/^card_?/, '')].filter(Boolean))];
  }

  function nameMatcher(deckItems) {
    const items = deckItems.map(item => typeof item === 'string' ? {name: item} : item);
    const unique = [...new Set(items.map(item => item.name))];
    const exact = new Map(unique.map(name => [name.normalize('NFC'), name]));
    const byKey = new Map();
    const ambiguous = new Set();
    const byCode = new Map();
    const ambiguousCode = new Set();
    const register = (map, blocked, key, name) => {
      if (!key || blocked.has(key)) return;
      if (map.has(key) && map.get(key) !== name) {
        map.delete(key);
        blocked.add(key);
      } else map.set(key, name);
    };
    for (const name of unique) register(byKey, ambiguous, imageKey(name), name);
    for (const item of items) {
      for (const code of item.codes || []) {
        for (const variant of codeVariants(code)) register(byCode, ambiguousCode, variant, item.name);
      }
      if (item.cardId) register(byCode, ambiguousCode, String(item.cardId).trim().toLowerCase(), item.name);
    }
    const fullKeys = new Set([...byKey.keys(), ...ambiguous]);
    for (const name of unique) {
      const parts = name.normalize('NFKC').split(/\s*\/\s*/);
      if (parts.length < 2) continue;
      for (const part of parts) {
        const key = imageKey(part);
        if (key && !fullKeys.has(key)) register(byKey, ambiguous, key, name);
      }
    }
    return filename => {
      const baseName = String(filename).split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
      if (!baseName) return null;
      const codeLookup = baseName.trim().toLowerCase().replace(/-/g, '_');
      return exact.get(baseName.normalize('NFC')) ?? byCode.get(codeLookup) ?? byKey.get(imageKey(baseName)) ?? null;
    };
  }

  return {deckId, parseDeck, resolve, load, manual, manualExtra, imageKey, nameMatcher};
})();
if (typeof module !== 'undefined') module.exports = Recipe;
