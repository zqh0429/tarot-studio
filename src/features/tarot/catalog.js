import { $, esc } from '../../core/dom.js';
import { lang } from '../../core/i18n.js';
import { get } from '../../core/storage.js';

let cards = [];
const defaultURL = 'https://raw.githubusercontent.com/zqh0429/tarot-studio/main/data/cards.json';
const checkURL = (u) =>
  /^https:\/\/raw\.githubusercontent\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_/.-]+\.json$/.test(
    u,
  );
let sourceURL = defaultURL;
let originLabel = '';
function valid(a) {
  if (
    !Array.isArray(a) ||
    a.length !== 78 ||
    a.some(
      (c, i) =>
        c.id !== i ||
        ['en', 'zh', 'num', 'art', 'up', 'rev', 'zup', 'zrev'].some(
          (k) => typeof c[k] !== 'string' || !c[k].trim() || c[k].length > 220,
        ),
    )
  )
    throw Error('Invalid deck');
  return a;
}
let notes = [],
  notesSource = '';
async function loadNotes(base) {
  function parse(obj) {
    if (
      obj.cards.length !== 78 ||
      obj.cards.some(
        (c, i) =>
          c.id !== i ||
          c.en !== base[i].en ||
          ['upright', 'reversed'].some(
            (k) =>
              !c[k].zh ||
              !c[k].en ||
              !Number.isInteger(c[k].pdf_page) ||
              !['3.2', '3.3', '3.4'].includes(c[k].section),
          ),
      )
    )
      throw Error('Edition mismatch');
    return obj.cards;
  }
  try {
    const response = await fetch(defaultURL.replace('cards.json', 'waite.json'), {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw Error();
    notes = parse(await response.json());
    notesSource = 'GitHub';
  } catch {
    notes = parse(await (await fetch('./waite.json')).json());
    notesSource = '81202b0';
  }
}
function citation(p) {
  const n = notes[p.id][p.rev ? 'reversed' : 'upright'];
  return {
    label:
      (lang === 'zh' ? '韦特牌义摘要' : 'Waite · paraphrase') +
      ' · §' +
      n.section +
      ' · PDF ' +
      n.pdf_page,
    body: n[lang],
  };
}
function noteBlock(p) {
  const n = citation(p);
  return '<div class="waite"><div>' + esc(n.label) + '</div>' + esc(n.body) + '</div>';
}
async function loadDeck() {
  const custom = get('deckURL', '');
  if (checkURL(custom)) sourceURL = custom;
  $('remote').value = sourceURL;
  const local = valid(await (await fetch('./cards.json')).json());
  cards = local;
  originLabel = 'Site';
  const pending = loadNotes(local);
  if (sourceURL) {
    try {
      const res = await fetch(sourceURL, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) throw Error('Unavailable');
      const data = valid(await res.json());
      if (data.some((c, i) => c.en !== local[i].en || c.zh !== local[i].zh))
        throw Error('IDs changed');
      cards = data;
      originLabel = 'GitHub';
    } catch {
      originLabel = 'backup';
    }
  }
  await pending;
}
function name(c) {
  return c[lang];
}
function keywords(p) {
  const c = cards[p.id];
  return c[lang === 'zh' ? (p.rev ? 'zrev' : 'zup') : p.rev ? 'rev' : 'up'];
}
export {
  cards,
  checkURL,
  citation,
  keywords,
  loadDeck,
  name,
  noteBlock,
  notes,
  notesSource,
  originLabel,
  sourceURL,
};
