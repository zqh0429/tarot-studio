import { $, set } from './core/dom.js';
import { lang, t, toggleLanguage } from './core/i18n.js';
import { state } from './core/state.js';
import { AnswerBook } from './features/answers/book.js';
import { Cosmos } from './features/astrology/cosmos.js';
import { renderDaily } from './features/daily.js';
import { renderJournal } from './features/journal.js';
import { loadDeck, notes } from './features/tarot/catalog.js';
import { Weave } from './features/tarot/interactions.js';
import { initLibrary, renderLibrary, showGuide } from './features/tarot/library.js';
import { Reasoning } from './features/tarot/reasoning.js';
import { ArcanaAI } from './features/tarot/reading-ai.js';
import { copy, renderResults, synthesis } from './features/tarot/results.js';
import { renderControls, begin, renderDeck, reset, reveal, save } from './features/tarot/table.js';

const views = ['read', 'answers', 'guide', 'daily', 'journal', 'profile'];

import { drawStyles } from './features/tarot/decks.js';
import { labelPalette } from './theme.js';
import { quickFooter, renderQuick, showAdvanced, initQuick } from './features/tarot/quick.js';
initQuick();
function renderLabels() {
  drawStyles();
  labelPalette(lang === 'zh');
  if (notes.length) showGuide();
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  const a = t();
  const map = {
    readNav: 'read',
    dailyNav: 'daily',
    journalNav: 'journal',
    eyebrow: 'eyebrow',
    heroTitle: 'hero',
    heroSub: 'heroSub',
    step1: 'step1',
    intentTitle: 'intent',
    intentSub: 'intentSub',
    qLabel: 'qLabel',
    spreadLabel: 'spreadLabel',
    shuffle: 'shuffle',
    privateNote: 'privateNote',
    step2: 'step2',
    drawTitle: 'drawTitle',
    drawSub: 'drawSub',
    reveal: 'reveal',
    reset: 'reset',
    step3: 'step3',
    resultsTitle: 'results',
    copy: 'copy',
    journalStep: 'journalStep',
    journalTitle: 'journalTitle',
    journalSub: 'journalSub',
    footer: 'footer',
  };
  Object.entries(map).forEach(([id, key]) => set(id, a[key]));
  heading();
  renderQuick();
  set('lang', lang === 'en' ? '中文' : 'EN');
  $('question').placeholder = a.qPlaceholder;
  set('prompt', t().settings.copyPrompt);
  set('save', state.saved ? a.saved : a.save);
  renderControls();
  renderDeck();
  if (state.revealed) renderResults();
  if (state.view === 'daily') renderDaily();
  if (state.view === 'journal') renderJournal();
}
function heading() {
  const readingBook = state.view === 'answers';
  document.querySelector('.hero').classList.toggle('hidden', readingBook || state.view === 'daily' || state.view === 'read');
  $('footer').classList.toggle('hidden', readingBook || state.view === 'daily');
  AnswerBook.render();

  const guide = state.view === 'guide';
  set('guideNav', t().guideNav);
  set('profileNav', t().profileNav);
  if (readingBook) return;
  Cosmos.render();
  if (state.view === 'profile') {
    set('eyebrow', 'MY COSMIC PROFILE');
    set('heroTitle', t().profileTitle);
    set('heroSub', t().profileDescription);
    return;
  }
  set('eyebrow', guide ? t().libraryEyebrow : t().eyebrow);
  set('heroTitle', guide ? t().libraryTitle : t().hero);
  set('heroSub', guide ? t().libraryDescription : t().heroSub);
  if (guide) renderLibrary();
}
function navigate(v) {
  state.view = v;
  heading();
  views.forEach((n) => {
    $(n + 'View').classList.toggle('hidden', n !== v);
    $(n + 'Nav').classList.toggle('active', n === v);
    $(n + 'Nav').setAttribute('aria-pressed', String(n === v));
  });
  if (v === 'read') renderQuick();
  else quickFooter();
  if (v === 'daily') renderDaily();
  if (v === 'journal') renderJournal();
}
function navigateFromTools(view) {
  if (view === 'read') showAdvanced(true);
  navigate(view);
}
initLibrary(navigateFromTools);
$('lang').onclick = () => {
  toggleLanguage();
  set('toast', '');
  renderLabels();
};
$('shuffle').onclick = begin;
$('reveal').onclick = reveal;
$('reset').onclick = reset;
$('save').onclick = save;
$('copy').onclick = copy;
views.forEach((n) => ($(n + 'Nav').onclick = () => navigate(n)));
renderLabels();
$('shuffle').disabled = true;
$('dailyNav').disabled = true;
$('journalNav').disabled = true;
$('lang').disabled = true;
AnswerBook.init(navigate);
$('aiSettings').onclick = ArcanaAI.openSettings;
$('aiRead').onclick = () => ArcanaAI.interpret({ synthesis, renderDeck, renderResults, save });
Cosmos.init({ navigate: navigateFromTools, renderResults, cancelReading: () => { ArcanaAI.cancel(); renderDeck(); } });
Weave.load(renderResults);
Reasoning.load(renderResults);
loadDeck()
  .then(() => {
    renderLabels();
    navigate(state.view);
    for (const id of ['guideNav', 'dailyNav', 'journalNav', 'profileNav', 'lang'])
      $(id).disabled = false;
  })
  .catch(() => {
    $('quickCard').disabled = true;
    for (const id of ['status', 'quickHint']) set(id, 'Deck unavailable · 请刷新重试');
  });
