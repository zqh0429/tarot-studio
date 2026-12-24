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
  const [deck, meanings] = await Promise.all(['cards', 'waite'].map(async key => {
    const response = await fetch(`./data/${key}.json`, { credentials: 'omit' });
    if (!response.ok) throw Error('Deck unavailable');
    return response.json();
  }));
  const base = valid(deck);
  notes = validateNotes(base, meanings);
  cards = base;
}
function name(c) {
  return c[lang];
}
function keywords(p) {
  const c = cards[p.id];
  return c[lang === 'zh' ? (p.rev ? 'zrev' : 'zup') : p.rev ? 'rev' : 'up'];
}
export { cards, citation, keywords, loadDeck, name, noteBlock, notes };
