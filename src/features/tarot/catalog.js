import { esc } from '../../core/dom.js';
import { lang } from '../../core/i18n.js';

let cards = [], notes = [];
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
function validateNotes(base, obj) {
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
function citation(p) {
  const entry = notes[p.id];
  if (!entry) {
    return {
      label: lang === 'zh' ? '韦特牌义摘要' : 'Waite · paraphrase',
      body: keywords(p),
    };
  }
  const n = entry[p.rev ? 'reversed' : 'upright'];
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
let notesPromise = null;
function ensureNotes() {
  if (notes.length) return Promise.resolve(notes);
  if (!cards.length) return loadDeck().then(ensureNotes);
  return (notesPromise ??= fetch('./data/waite.json', { credentials: 'omit' })
    .then((res) => {
      if (!res.ok) throw Error('Notes unavailable');
      return res.json();
    })
    .then((meanings) => {
      notes = validateNotes(cards, meanings);
      return notes;
    })
    .catch((err) => {
      notesPromise = null;
      throw err;
    }));
}
let deckPromise = null;
async function loadDeck() {
  if (cards.length) return cards;
  return (deckPromise ??= fetch('./data/cards.json', { credentials: 'omit' })
    .then((response) => {
      if (!response.ok) throw Error('Deck unavailable');
      return response.json();
    })
    .then((deck) => {
      cards = valid(deck);
      return cards;
    })
    .catch((err) => {
      deckPromise = null;
      throw err;
    }));
}
function name(c) {
  return c[lang];
}
function keywords(p) {
  const c = cards[p.id];
  return c[lang === 'zh' ? (p.rev ? 'zrev' : 'zup') : p.rev ? 'rev' : 'up'];
}
export { cards, citation, ensureNotes, keywords, loadDeck, name, noteBlock, notes };
