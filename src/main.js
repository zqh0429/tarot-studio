import { $, set } from './core/dom.js';
import { lang, t, toggleLanguage } from './core/i18n.js';
import { state } from './core/state.js';
import { AnswerBook } from './features/answers/book.js';
import { Cosmos } from './features/astrology/cosmos.js';
import { dailyDraw, renderDaily } from './features/daily.js';
import { renderJournal } from './features/journal.js';
import { loadDeck, notes } from './features/tarot/catalog.js';
import { initSettings, renderSettings } from './features/tarot/settings.js';
import { drawStyles } from './features/tarot/decks.js';
import { Weave } from './features/tarot/interactions.js';
import { initLibrary, renderLibrary, showGuide } from './features/tarot/library.js';
import { Reasoning } from './features/tarot/reasoning.js';
import { renderResults } from './features/tarot/results.js';
import { reading, renderDemo } from './features/tarot/reading-demo.js';
// import { copy } from './features/tarot/results.js';
// import { renderControls, begin, renderDeck, reset, reveal, save } from './features/tarot/table.js';

const views = ['read', 'answers', 'guide', 'daily', 'journal', 'profile'];

function renderLabels() {
  drawStyles();
  if (notes.length) showGuide();
  renderSettings();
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
    dailyTitle: 'dailyTitle',
    dailySub: 'dailySub',
    journalStep: 'journalStep',
    journalTitle: 'journalTitle',
    journalSub: 'journalSub',
    footer: 'footer',
  };
  Object.entries(map).forEach(([id, key]) => set(id, a[key]));
  heading();
  set('lang', lang === 'en' ? '中文' : 'EN');
  $('question').placeholder = a.qPlaceholder;
  set('prompt', t().settings.copyPrompt);
  set('save', state.saved ? a.saved : a.save);
  // renderControls();
  // renderDeck();
  // if (state.revealed) renderResults();
  renderDemo();
  if (state.view === 'daily') renderDaily();
  if (state.view === 'journal') renderJournal();
}
function heading() {
  const readingBook = state.view === 'answers';
  document.body.classList.toggle('demoView', state.view === 'read');
  document.querySelector('.hero').hidden = readingBook;
  for (const id of ['styles', 'styleNote', 'source', 'footer'])
    $(id).classList.toggle('hidden', readingBook);
  $('source').parentElement.classList.toggle('hidden', readingBook);
  AnswerBook.render();

  const guide = state.view === 'guide';
  set('guideNav', t().guideNav);
  set('profileNav', t().profileNav);
  if (readingBook) return;
  Cosmos.render();
  if (state.view === 'read') {
    set('eyebrow', t().ai.demo);
    set('heroTitle', reading.question);
    set('heroSub', t().ai.hint);
    return;
  }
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
  if (v === 'daily') renderDaily();
  if (v === 'journal') renderJournal();
}
initSettings();
initLibrary(navigate);
$('lang').onclick = () => {
  toggleLanguage();
  set('toast', '');
  renderLabels();
};
// 固定演示版暂停交互抽牌，保留原有选牌和保存流程。
// $('shuffle').onclick = begin;
// $('reveal').onclick = reveal;
// $('reset').onclick = reset;
// $('save').onclick = save;
// $('copy').onclick = copy;
$('dailyDraw').onclick = dailyDraw;
views.forEach((n) => ($(n + 'Nav').onclick = () => navigate(n)));
renderLabels();
$('shuffle').disabled = true;
$('dailyNav').disabled = true;
$('journalNav').disabled = true;
$('lang').disabled = true;
AnswerBook.init(navigate);
Cosmos.init({ navigate, renderResults });
Weave.load(renderResults);
Reasoning.load(renderResults);
loadDeck()
  .then(() => {
    renderLabels();
    navigate(state.view);
    for (const id of ['guideNav', 'dailyNav', 'journalNav', 'profileNav', 'lang'])
      $(id).disabled = false;
  })
  .catch(() => set('status', 'Deck unavailable · 请刷新重试'));
