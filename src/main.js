import { suggestRotation } from './features/wide-draw.js';
import { $, set } from './core/dom.js';
import { lang, t, tr, toggleLanguage } from './core/i18n.js';
import { state } from './core/state.js';
import { AnswerBook } from './features/answers/book.js';
import { Cosmos } from './features/astrology/cosmos.js';
import { renderDaily, renderArchive } from './features/daily.js';
import { renderJournal } from './features/journal.js';
import { loadDeck, notes } from './features/tarot/catalog.js';
import { initLibrary, renderLibrary } from './features/tarot/library.js';
import { ArcanaAI } from './features/tarot/reading-ai.js';
import { renderResults, synthesis } from './features/tarot/results.js';
import { renderControls, begin, renderDeck, reset, reveal, save } from './features/tarot/table.js';

import { Pair } from './features/pair/pair.js';
import { suggestPair } from './features/pair/prompt.js';

const views = ['read', 'pair', 'answers', 'guide', 'daily', 'sky', 'journal', 'profile'];

import { drawStyles } from './features/tarot/decks.js';
import { labelPalette } from './theme.js';
import { initTour, labelTour } from './features/tarot/tour.js';
const bar=$('menuToggle').parentElement;
function fitMenu(){
  const nav=$('siteMenu'),logo=$('menuToggle');
  const keepOpen=!nav.hidden && !logo.disabled;
  nav.hidden=false;
  bar.classList.add('roomy');
  const css=getComputedStyle(bar);
  const fits=innerWidth>850 && logo.offsetWidth+nav.scrollWidth+parseFloat(css.columnGap)
    +parseFloat(css.paddingLeft)+parseFloat(css.paddingRight)<=bar.clientWidth;
  bar.classList.toggle('roomy',fits);
  logo.disabled=fits;
  menu(keepOpen);
}
let menuWidth=innerWidth, menuFrame;
window.addEventListener('resize',()=>{
  if(menuWidth===innerWidth)return;
  menuWidth=innerWidth;
  cancelAnimationFrame(menuFrame);
  menuFrame=requestAnimationFrame(fitMenu);
});
document.fonts.ready.then(fitMenu);
function menu(open) {
  open ||= bar.classList.contains('roomy');
  $('siteMenu').hidden=!open;
  $('menuToggle').setAttribute('aria-expanded',String(open));
}
$('menuToggle').onclick=()=>menu($('siteMenu').hidden);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !$('siteMenu').hidden && !document.querySelector('dialog[open]')){
    menu(false);$('menuToggle').focus();
  }
});
document.addEventListener('click',e=>{
  if(!e.target.closest('#siteMenu,#menuToggle') && !$('tour').open)menu(false);
});
initTour();
function renderLabels() {
  drawStyles();
  labelPalette(lang === 'zh');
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
    journalStep: 'journalStep',
    journalTitle: 'journalTitle',
    journalSub: 'journalSub',
    footer: 'footer',
  };
  Object.entries(map).forEach(([id, key]) => set(id, a[key]));
  heading();
  labelTour();
  set('lang', lang === 'en' ? '中文' : 'EN');
  fitMenu();
  $('question').placeholder = a.qPlaceholder;
  set('save', state.saved ? a.saved : a.save);
  if (notes.length) { renderControls(); renderDeck(); }
  if (state.revealed) renderResults();
  if (state.view === 'daily') renderDaily();
  if (state.view === 'journal') renderJournal();
}
function heading(openingPair=false) {
  const readingBook = state.view === 'answers' || state.view === 'pair';
  set('pairNav', tr('双人合盘|Paired tarot'));
  if (state.view === 'pair' && !openingPair) Pair.render();
  document.querySelector('.hero').classList.toggle('hidden', readingBook || state.view === 'daily' || state.view === 'read');
  $('footer').classList.toggle('hidden', readingBook || state.view === 'daily');
  set('answersNav', t().answers.title);
  if (state.view === 'answers') {
    AnswerBook.load();
    AnswerBook.render();
  }

  const guide = state.view === 'guide';
  set('guideNav', t().guideNav);
  set('profileNav', t().profileNav);
  set('skyNav', tr('星盘|Birth chart'));
  set('personalLabel', tr('个人信息|Personal details'));
  if (readingBook) return;
  if (['profile','sky','read'].includes(state.view)) Cosmos.render();
  if (state.view === 'profile') {
    renderArchive();
    set('eyebrow', 'MY PROFILE');
    set('heroTitle', t().profileTitle);
    set('heroSub', t().profileDescription);
    return;
  }
  if (state.view === 'sky') {
    set('eyebrow', 'NATAL CHART');
    set('heroTitle', t().profile.chart);
    set('heroSub', t().profile.zodiac);
    return;
  }
  set('eyebrow', guide ? t().libraryEyebrow : t().eyebrow);
  set('heroTitle', guide ? t().libraryTitle : t().hero);
  set('heroSub', guide ? t().libraryDescription : t().heroSub);
  if (guide) renderLibrary();
}
const compactProfile = matchMedia('(max-width: 850px)');
function arrangeProfile() {
  $('birthPanel').open = !compactProfile.matches;
}
arrangeProfile();
compactProfile.addEventListener('change', arrangeProfile);
$('birthPanel').querySelector('summary').onclick = event => {
  if (!compactProfile.matches) event.preventDefault();
};
function navigate(v, next = 'archive') {
  if (v === 'profile') $('birthPanel').open = next === 'birth' || !compactProfile.matches;
  menu(false);
  if (state.view === 'pair' && v !== 'pair') Pair.leave();
  state.view = v;
  syncNavigation(v);
  heading(v==='pair');
  if (v === 'pair') Pair.open(next === 'link' ? location.hash.slice(6) : '');
  if (v === 'daily') renderDaily();
  if (v === 'journal') renderJournal();
  if (['profile','sky'].includes(v)) window.scrollTo(0,0);
}
function syncNavigation(v) {
  views.forEach((n) => {
    $(n + 'View').classList.toggle('hidden', n !== v);
    $(n + 'Nav').classList.toggle('active', n === v);
    $(n + 'Nav').setAttribute('aria-pressed', String(n === v));
  });
}
syncNavigation(state.view);
initLibrary(navigate);
$('lang').onclick = () => {
  toggleLanguage();
  set('toast', '');
  renderLabels();
};
$('shuffle').onclick = begin;
$('reveal').onclick = reveal;
$('reset').onclick = reset;
$('save').onclick = save;
views.forEach((n) => ($(n + 'Nav').onclick = () => navigate(n)));
renderLabels();
$('shuffle').disabled = true;
$('dailyNav').disabled = true;
$('journalNav').disabled = true;
$('lang').disabled = true;
AnswerBook.init(navigate);
$('aiSettings').onclick = ArcanaAI.openSettings;
$('aiRead').onclick = () => ArcanaAI.interpret({ synthesis, renderDeck, renderResults, save, suggestPair });
const cover = $('cover');
if (cover) {
  cover.addEventListener('animationend', (e) => {
    if (e.target === cover) cover.classList.add('gone');
  });
}
const profileReady = Cosmos.init({ navigate, renderResults, cancelReading: () => { ArcanaAI.cancel(); renderDeck(); } });
profileReady.catch(() => {});

loadDeck()
  .then(() => {
    renderLabels();
    $('pairNav').disabled = false;
    const route = () => {
      if (/^#pair(?:\/|$)/.test(location.hash)) navigate('pair', 'link');
      else if (state.view === 'pair') navigate('read');
    };
    window.addEventListener('hashchange', route);
    route();
    if (state.view !== 'pair') suggestRotation(lang==="en");
    for (const id of ['guideNav', 'dailyNav', 'journalNav', 'skyNav', 'profileNav', 'lang', 'tourStart'])
      $(id).disabled = false;
  })
  .catch(() => {
    set('status', 'Deck unavailable · 请刷新重试');
  });
