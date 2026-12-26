import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { state } from '../../core/state.js';
import { CosmosBridge as Cosmos } from '../astrology/bridge.js';
import { cards, keywords, name, citation } from './catalog.js';
import { diagramFor } from './controls.js';
import { selectPlan } from './table.js';
import { portrait } from './decks.js';
import { hint, pool } from './rules.js';
import { allSpreads, categories, plans, themes } from './spreads.js';

function showGuide() {
  const id = Number($('lookup').value) || 0;
  set('guideLabel', t().library.choose);

  $('refPrev').setAttribute('aria-label', t().ai.previous);
  $('refNext').setAttribute('aria-label', t().ai.next);
  if ($('lookup').dataset.lang !== lang || $('lookup').length !== cards.length) {
    $('lookup').replaceChildren(...cards.map((c, i) => new Option(name(c), i)));
    $('lookup').dataset.lang = lang;
  }
  $('lookup').value = id;
  $('guidePortrait').innerHTML = portrait({ id });
  Cosmos.reference();
  refreshMeaning();
}
export function refreshMeaning() {
  if ($('reference').hidden) return;
  const id = Number($('lookup').value) || 0;
  $('both').innerHTML = [false, true].map((rev) => {
    const p = { id, rev };
    return `<section class="refMeaning">
      <h3><span aria-hidden="true">${rev ? '↓' : '↑'}</span>${rev ? t().reversed : t().upright}</h3>
      <p class="keyline">${esc(keywords(p))}</p>
      <p class="refText">${esc(citation(p).body)}</p>
    </section>`;
  }).join('') + `<small class="refCredit">${tr('传统释义 · A. E. 韦特|Traditional meanings · A. E. Waite')}</small>`;
}
$('lookup').onchange = showGuide;
for (const [control, step] of [['refPrev', -1], ['refNext', 1]]) {
  $(control).onclick = () => {
    $('lookup').selectedIndex = ($('lookup').selectedIndex + step + cards.length) % cards.length;
    showGuide();
  };
}
let guideTopic = -1,
  meanings = false,
  wired = false;
let navigate;
function initLibrary(onNavigate) {
  navigate = onNavigate;
  if (wired) return;
  wired = true;
  $('atlasTab').onclick = () => {
    meanings = false;
    renderLibrary();
  };
  $('meaningTab').onclick = () => {
    meanings = true;
    renderLibrary();
  };
  $('browse').onclick = () => {
    guideTopic = state.topic;
    meanings = false;
    navigate('guide');
    $('guideView').scrollIntoView({ block: 'start' });
  };
}
function browseTopic(topic, onNavigate) {
  initLibrary(onNavigate);
  guideTopic = topic;
  meanings = false;
}

function useSpread(id) {
  if (state.session) return;
  state.topic = guideTopic < 0 ? categories.findIndex((c) => c.ids.includes(id)) : guideTopic;
  selectPlan(id);
  navigate('read');
  $('question').focus({ preventScroll: true });
  $('intentTitle').scrollIntoView({ block: 'start' });
}
function renderLibrary() {
  const zh = lang === 'zh';
  set('atlasTab', t().library.spreads);
  set('meaningTab', t().library.meanings);
  $('atlasTab').setAttribute('aria-pressed', String(!meanings));
  $('meaningTab').setAttribute('aria-pressed', String(meanings));
  $('atlas').hidden = meanings;
  $('reference').hidden = !meanings;
  if (meanings) return showGuide();
  const ids = guideTopic < 0 ? allSpreads : themes[guideTopic];
  const filters = $('filters');
  filters.replaceChildren();
  [t().library.all, ...t().topics].forEach((label, index) => {
    const n = index - 1,
      b = document.createElement('button');
    b.className = 'chip' + (n === guideTopic ? ' active' : '');
    b.textContent = label + ' · ' + (n < 0 ? allSpreads : themes[n]).length;
    b.setAttribute('aria-pressed', String(n === guideTopic));
    b.onclick = () => {
      guideTopic = n;
      renderLibrary();
      filters.children[index].focus({ preventScroll: true });
    };
    filters.append(b);
  });
  set('catalogNote', state.session ? t().library.locked : t().library.instructions);
  const grid = $('gallery');
  grid.replaceChildren();
  for (const id of ids) {
    const [title, intro, points, ...labels] = plans[id];
    const item = document.createElement('article');
    item.className = 'spreadTile';
    const category = guideTopic < 0 ? categories.findIndex((c) => c.ids.includes(id)) : guideTopic;
    const count = points.length;
    item.dataset.plan = id;
    item.innerHTML = `<div class="tileArt"><span>${esc(t().topics[category])}</span>${diagramFor(id)}<b>${count} ${zh ? '张' : count === 1 ? 'card' : 'cards'}</b></div>
   <div class="tileBody"><h3>${esc(tr(title))}</h3><p>${esc(tr(intro))}</p>
   <details><summary>${t().library.positions} · ${pool(id).length}${t().library.inDeck}</summary>
   <ol>${labels.map((label, i) => `<li><strong>${esc(tr(label))}</strong> · ${esc(hint(id, i))}</li>`).join('')}</ol></details>
   <button class="ghost" ${state.session ? 'disabled' : ''} aria-label="${esc(t().library.use + ' ' + tr(title))}">${t().library.useSpread} ↗</button></div>`;
    item.querySelector('button').onclick = () => useSpread(id);
    grid.append(item);
  }
}

export { browseTopic, initLibrary, renderLibrary, showGuide };
