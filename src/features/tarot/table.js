import { collectCards } from '../card-album.js';
import { dateKey } from '../archive-data.js';

import { createDrawTable } from './draw-table.js';
import { $, reduceMotion, set } from '../../core/dom.js';
import { t, tr } from '../../core/i18n.js';
import { rand } from '../../core/random.js';
import { getReading, state } from '../../core/state.js';
import { get, put } from '../../core/storage.js';
import { CosmosBridge as Cosmos } from '../astrology/bridge.js';
import { cards, ensureNotes } from './catalog.js';
import { renderControls as drawControls } from './controls.js';
import { prewarmCard } from './decks.js';
import { Weave } from './interactions.js';
import { Reasoning } from './reasoning.js';
import { renderResults } from './results.js';
import { shuffled } from './rules.js';
import { plans } from './spreads.js';

let cancelActiveAI = () => {};
function setAICanceller(fn) {
  cancelActiveAI = fn;
}

function selectPlan(id) {
  state.plan = id;
  state.spread = plans[id][2].length;
  renderControls();
  renderDeck();
}
let readingSources;
function ensureMultiSources() {
  // Both analyses require at least two cards; defer 101 KB JSON until actually needed.
  if (state.spread > 1 && !readingSources) {
    readingSources = Promise.all([Weave.load(renderResults), Reasoning.load(renderResults)]);
  }
}
function confirmRestart(message) {
  if (!state.session) return true;
  const unsaved =
    state.revealed && !state.saved
      ? tr(' 未保存的解读将丢失。| Unsaved reading will be lost.')
      : '';
  return confirm(message + unsaved);
}
function restartWith({ topic, plan, shuffle = true } = {}) {
  clearRound(true);
  if (topic !== undefined) state.topic = topic;
  if (plan !== undefined) selectPlan(plan);
  else renderControls();
  if (shuffle && cards.length && !drawTable.mixing) drawTable.shuffle();
}
function handleQuestionChange(e) {
  if (e?.isComposing || !state.session) return;
  const next = $('question').value.trim();
  if (next === (state.session.question || '')) return;
  if (
    confirmRestart(
      tr('更换问题将重新开始本次抽牌，是否继续？|Changing your question will start a new draw. Continue?'),
    )
  ) {
    restartWith({ shuffle: true });
  } else {
    $('question').value = state.session.question || '';
    $('question').blur();
  }
}
$('question').addEventListener('input', handleQuestionChange);
$('question').addEventListener('compositionend', handleQuestionChange);

function renderControls() {
  drawControls({ selectPlan, confirmRestart, restartWith });
}
let revealTimer;
const drawTable = createDrawTable($('deck').closest('.tabletop'), state, {
  begin, reveal, onShuffle: renderControls,
  createSession() {
    createSession();
    renderControls();
  },
  onEmpty() {
    state.session = null;
    renderControls();
  },
  onPick(index) {
    const picked = state.session?.offered?.[index];
    if (picked) prewarmCard(picked.id);
    ensureNotes().catch(() => {});
    ensureMultiSources();
  },
  async openCard(slot, el) {
    const session = state.session;
    try {
      const detail = await import('./reading-detail.js');
      if (session === state.session && state.view === 'read' && !document.querySelector('dialog[open]'))
        detail.openCard(getReading(), slot, el);
    } catch {
      if (session === state.session) set('status', tr('牌面加载失败，请重试。|Could not load the card. Please retry.'));
    }
  },
});
const { renderDeck } = drawTable;

function createSession() {
  ensureMultiSources();
  state.session = {
    plan: state.plan,
    id: Date.now() + '-' + rand(100000),
    topic: state.topic,
    spread: state.spread,
    question: $('question').value.trim(),
    date: new Date().toISOString(),
    offered: shuffled().map((id) => ({ id, rev: state.plan === 'yn' ? null : rand(2) === 1 })),
  };
  Cosmos.start();
  state.selected = [];
  state.revealed = false;
  state.saved = false;
}
async function begin() {
  if (!cards.length || drawTable.mixing) return;
  if (state.revealed && !state.saved && !confirm(t().resetConfirm)) return;
  clearRound(true);
  await drawTable.shuffle();
}
function clearRound(keepJoint = false) {
  clearTimeout(revealTimer);
  cancelActiveAI();
  if (!keepJoint) Cosmos.reset();
  state.session = null;
  drawTable.cancel();
  state.selected = [];
  state.revealed = false;
  state.saved = false;
  $('results').classList.add('hidden');
  set('toast', '');
  renderControls();
  renderDeck();
}
function reveal() {
  if (!state.session || state.revealed || state.selected.length !== state.spread) return;
  const viewsCss = document.getElementById('viewsCss');
  if (viewsCss && viewsCss.media !== 'all') viewsCss.media = 'all';
  state.revealed = true;
  // Only the completed spread increments the anonymous daily counter.
  const now = new Date(), day = dateKey(now);
  state.session.date = now.toISOString();
  const counts = get('drawCounts', {}) || {};
  counts[day] = (Number(counts[day]) || 0) + 1;
  put('drawCounts', counts);
  state.session.drawDay = day;
  const {id,question,plan,topic,picks}=getReading();
  collectCards(day,now.getTime(),picks);
  if(get('letterAuto',false) && !$('skipLetter').checked){
    const key='letterRows.'+day;
    put(key,[...get(key,[]),{id,question,topic,plan,picks,drawDay:day}]);
  }
  $('skipLetter').checked=false;
  Weave.capture();
  Reasoning.capture();
  Cosmos.capture();
  renderControls();
  renderDeck();
  renderResults();
  set('toast', '');
  revealTimer = setTimeout(
    () => {
      if (state.view === 'read' && !$('tour').open && !$('readingDialog').open && !$('aiCardDialog').open)
        $('results').scrollIntoView({
          behavior: reduceMotion.matches ? 'instant' : 'smooth',
          block: 'nearest',
        });
    },
    reduceMotion.matches ? 0 : 780 + 160 * (state.spread - 1),
  );
}
function save() {
  if (!state.revealed || state.saved) return;
  let entries = get('journal', []);
  const r = getReading();
  const index = entries.findIndex((e) => e.id === r.id);
  if (index === -1) entries.unshift(r);
  else entries[index] = r;
  if (put('journal', entries)) {
    const key='letterRows.'+r.drawDay;
    const auto=get(key,[]);
    if(auto.some(x=>x.id===r.id))put(key,auto.filter(x=>x.id!==r.id));
    state.saved = true;
    set('toast', t().saved);
    renderResults();
  } else set('toast', t().saveFail);
}

export { selectPlan, renderControls, begin, renderDeck, reveal, save, setAICanceller };
