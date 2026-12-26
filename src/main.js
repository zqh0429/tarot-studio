import { suggestRotation } from './features/wide-draw.js';
import { runOpeningRitual } from './features/opening.js';
import { get } from './core/storage.js';
import { $, set } from './core/dom.js';
import { lang, t, tr, toggleLanguage } from './core/i18n.js';
import { state } from './core/state.js';
import { CosmosBridge as Cosmos } from './features/astrology/bridge.js';
import { cards, ensureNotes, loadDeck } from './features/tarot/catalog.js';
import { renderResults, synthesis } from './features/tarot/results.js';
import {
  renderControls,
  begin,
  renderDeck,
  reveal,
  save,
  setAICanceller,
} from './features/tarot/table.js';
import { drawStyles } from './features/tarot/decks.js';
import { labelPalette } from './theme.js';

const views = ['read', 'pair', 'answers', 'guide', 'daily', 'sky', 'journal', 'profile'];

function unlockDeferredStyles() {
  const link = document.getElementById('viewsCss');
  if (link && link.media !== 'all') link.media = 'all';
}

// Share concurrent imports without permanently caching a failed network request.
function lazy(load) {
  let pending;
  return () => (pending ??= load().catch((error) => {
    pending = null;
    throw error;
  }));
}
let pairInstance, aiInstance;
const loadPair = lazy(async () => (pairInstance = (await import('./features/pair/pair.js')).Pair));
const loadBook = lazy(async () => {
  const { AnswerBook } = await import('./features/answers/book.js');
  AnswerBook.init(navigate);
  return AnswerBook;
});
const loadDaily = lazy(() => import('./features/daily.js'));
const loadJournal = lazy(() => import('./features/journal.js'));
const loadLibrary = lazy(async () => {
  const library = await import('./features/tarot/library.js');
  library.initLibrary(navigate);
  return library;
});
const loadAI = lazy(async () => (aiInstance = (await import('./features/tarot/reading-ai.js')).ArcanaAI));
setAICanceller(() => aiInstance?.cancel());

let viewVersion = 0;
const loadingError = () => tr('加载失败，请检查网络后重试。|Could not load. Check your connection and retry.');
async function action(button, load, open, status = 'viewStatus') {
  if (button.getAttribute('aria-busy') === 'true') return;
  const version = viewVersion, session = state.session;
  button.setAttribute('aria-busy', 'true');
  const current = () => version === viewVersion && (status !== 'aiStatus' || session === state.session);
  const hint = tr('正在打开…|Opening…');
  set(status, hint);
  try {
    const feature = await load();
    if (current() && !document.querySelector('dialog[open]:not(#tour)')) {
      if ($(status).textContent === hint) set(status, '');
      await open(feature);
    }
  } catch {
    if (current()) set(status, loadingError());
  } finally {
    button.removeAttribute('aria-busy');
    if (current() && $(status).textContent === hint) set(status, '');
  }
}

const bar = $('menuToggle').parentElement;
function fitMenu() {
  const nav = $('siteMenu'),
    logo = $('menuToggle');
  const keepOpen = !nav.hidden && !logo.disabled;
  nav.hidden = false;
  bar.classList.add('roomy');
  const css = getComputedStyle(bar);
  const fits =
    innerWidth > 850 &&
    logo.offsetWidth +
      nav.scrollWidth + $('deskLinks').offsetWidth +
      2 * parseFloat(css.columnGap) +
      parseFloat(css.paddingLeft) +
      parseFloat(css.paddingRight) <=
      bar.clientWidth;
  bar.classList.toggle('roomy', fits);
  logo.disabled = fits;
  menu(keepOpen);
}
let menuWidth = innerWidth,
  menuFrame;
window.addEventListener('resize', () => {
  if (menuWidth === innerWidth) return;
  menuWidth = innerWidth;
  cancelAnimationFrame(menuFrame);
  menuFrame = requestAnimationFrame(fitMenu);
});
document.fonts.ready.then(fitMenu);
function menu(open) {
  open ||= bar.classList.contains('roomy');
  $('siteMenu').hidden = !open;
  $('menuToggle').setAttribute('aria-expanded', String(open));
}
$('menuToggle').onclick = () => menu($('siteMenu').hidden);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('siteMenu').hidden && !document.querySelector('dialog[open]')) {
    menu(false);
    $('menuToggle').focus();
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('#siteMenu,#menuToggle') && !$('tour').open) menu(false);
});

function labelTourControls() {
  set('tourStart', tr('✧  新手指引|✧  Take a tour'));
  set('toIntent', tr('主题与牌阵 ↓|Topics & spreads ↓'));
  set('toTable', tr('↑ 回到牌桌|↑ Back to cards'));
}
$('toIntent').onclick = () => $('intent').scrollIntoView({ block: 'start' });
$('toTable').onclick = () => $('drawTitle').scrollIntoView({ block: 'start' });
$('tourStart').onclick = () => {
  unlockDeferredStyles();
  action($('tourStart'), () => import('./features/tarot/tour.js'), (m) => m.startTour());
};
$('browse').onclick = () => {
  unlockDeferredStyles();
  action($('browse'), loadLibrary, (lib) => {
    lib.browseTopic(state.topic, navigate);
    navigate('guide');
    $('guideView').scrollIntoView({ block: 'start' });
  });
};

function renderLabels() {
  drawStyles();
  labelPalette(lang === 'zh');
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  const a = t();
  const map = {
    readNav: 'read',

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
    step3: 'step3',
    resultsTitle: 'results',
    journalStep: 'journalStep',
    journalTitle: 'journalTitle',
    journalSub: 'journalSub',
    footer: 'footer',
  };
  Object.entries(map).forEach(([id, key]) => set(id, a[key]));
  $('deskLinks').setAttribute('aria-label',tr('每日与收藏|Daily & collection'));
  for(const [id,label] of [['dailyNav','每日一牌|Daily'],['letterNav','星月来信|Letters'],['albumNav','塔罗图鉴|Collection']]){
    const text=tr(label);
    $(id).setAttribute('aria-label',text);
    $(id).querySelector('span').textContent=text;
  }
  heading();
  $('skipLetterRow').hidden=!get('letterAuto',false);
  $('skipLetterRow').querySelector('span').textContent=tr('本次不自动记入来信|Skip automatic recording this time');
  labelTourControls();
  set('lang', lang === 'en' ? '中文' : 'EN');
  fitMenu();
  $('question').placeholder = a.qPlaceholder;
  set('save', state.saved ? a.saved : a.save);
  if (cards.length) {
    renderControls();
    renderDeck();
  }
  if (state.revealed) renderResults();
  if (state.view === 'pair') pairInstance?.render();
  else if (state.view !== 'read') activateView(state.view);
}
function heading() {
  suggestRotation(lang === 'en');
  const readingBook = state.view === 'answers' || state.view === 'pair';
  set('pairNav', tr('双人合盘|Paired tarot'));
  set('pairShortcut', tr('双人合盘 · 邀朋友测默契 ↗|Paired tarot · Invite a friend ↗'));
  document
    .querySelector('.hero')
    .classList.toggle('hidden', readingBook || state.view === 'daily' || state.view === 'read');
  $('footer').classList.toggle('hidden', readingBook || state.view === 'daily');
  set('answersNav', t().answers.title);
  const guide = state.view === 'guide';
  set('guideNav', t().guideNav);
  set('profileNav', t().profileNav);
  set('skyNav', tr('星盘|Birth chart'));
  set('personalLabel', tr('个人信息|Personal details'));
  if (readingBook) return;
  if (state.view === 'read') Cosmos.render();
  if (state.view === 'profile') {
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
}

// A slow module must not open a room, start rendering or scroll a view after the user left.
async function activateView(view, next) {
  const version = ++viewVersion;
  const current = () => version === viewVersion && state.view === view;
  set('viewStatus', '');
  if (view === 'read') return;
  if ($('aiStatus').textContent === tr('正在打开…|Opening…')) set('aiStatus', '');
  const timer = setTimeout(() => {
    if (current()) set('viewStatus', tr('正在加载…|Loading…'));
  }, 150);
  try {
    if (['guide', 'journal', 'daily', 'profile'].includes(view)) ensureNotes().catch(() => {});
    if (view === 'pair') {
      const id = next === 'link' ? location.hash.slice(6) : '';
      const pair = await loadPair();
      if (current()) pair.open(id);
    } else if (view === 'answers') {
      const book = await loadBook();
      if (current()) { book.load(); book.render(); }
    } else if (view === 'daily') {
      const daily = await loadDaily();
      if (current()) daily.renderDaily();
    } else if (view === 'journal') {
      const journal = await loadJournal();
      if (current()) journal.renderJournal((entry) => loadBook().then((b) => b.editFromJournal(entry)));
    } else if (view === 'guide') {
      const lib = await loadLibrary();
      if (current()) lib.renderLibrary();
      ensureNotes().then(() => { if (current()) lib.refreshMeaning(); }).catch(() => {});
    } else if (view === 'sky' || view === 'profile') {
      await Promise.all([
        Cosmos.ensure().then((c) => { if (current()) c.render(); }),
        view === 'profile' && loadDaily().then((daily) => { if (current()) daily.renderArchive(); }),
      ]);
    }
    if (current()) set('viewStatus', '');
  } catch {
    if (current()) set('viewStatus', loadingError());
  } finally {
    clearTimeout(timer);
  }
}
const compactProfile = matchMedia('(max-width: 850px)');
function arrangeProfile() {
  $('birthPanel').open = !compactProfile.matches;
}
arrangeProfile();
compactProfile.addEventListener('change', arrangeProfile);
$('birthPanel').querySelector('summary').onclick = (event) => {
  if (!compactProfile.matches) event.preventDefault();
};
function navigate(v, next = 'archive') {
  if (v !== 'read') unlockDeferredStyles();
  if (v === 'profile') $('birthPanel').open = next === 'birth' || !compactProfile.matches;
  menu(false);
  if (state.view === 'pair' && v !== 'pair') pairInstance?.leave();
  state.view = v;
  syncNavigation(v);
  heading();
  activateView(v, next);
  window.scrollTo({top:0,behavior:'instant'});
}
function syncNavigation(v) {
  document.body.dataset.view = v;
  views.forEach((n) => {
    $(n + 'View').classList.toggle('hidden', n !== v);
    $(n + 'Nav').classList.toggle('active', n === v);
    $(n + 'Nav').setAttribute('aria-pressed', String(n === v));
  });
}
syncNavigation(state.view);
$('lang').onclick = () => {
  toggleLanguage();
  set('toast', '');
  renderLabels();
};
$('shuffle').onclick = begin;
$('reveal').onclick = () => {
  unlockDeferredStyles();
  reveal();
};
$('save').onclick = save;
views.forEach((n) => ($(n + 'Nav').onclick = () => navigate(n)));
for(const id of ['letterNav','albumNav']){
  const button=$(id);
  button.onclick = () => {
    menu(false);
    unlockDeferredStyles();
    action(button, loadDaily, (daily) => id === 'albumNav' ? daily.openCollection() : daily.openTodaysLetter());
  };
}
$('pairShortcut').onclick=()=>$('pairNav').click();
$('afterReading').onclick=e=>{
  const link=e.target.closest('button[data-desk]');
  if(link)$(link.dataset.desk).click();
};
renderLabels();
$('shuffle').disabled = true;
$('dailyNav').disabled = true;
$('journalNav').disabled = true;
$('lang').disabled = true;
$('aiSettings').onclick = () => {
  unlockDeferredStyles();
  action($('aiSettings'), loadAI, (ai) => ai.openSettings(), 'aiStatus');
};
$('aiRead').onclick = () => {
  unlockDeferredStyles();
  action($('aiRead'), loadAI, (ai) => {
    ai.interpret({ synthesis, renderResults, save });
  }, 'aiStatus');
};
const deckBoot = loadDeck()
  .then(() => {
    renderLabels();
    $('pairNav').disabled = $('pairShortcut').disabled = false;
    const route = () => {
      if (/^#pair(?:\/|$)/.test(location.hash)) navigate('pair', 'link');
      else if (state.view === 'pair') navigate('read');
    };
    window.addEventListener('hashchange', route);
    route();
    for (const id of [
      'guideNav',
      'dailyNav',
      'albumNav',
      'letterNav',
      'journalNav',
      'skyNav',
      'profileNav',
      'lang',
      'tourStart',
    ])
      $(id).disabled = false;
  })
  .catch(() => {
    set('status', 'Deck unavailable · 请刷新重试');
  });

Cosmos.init({
  navigate,
  renderResults,
  cancelReading: () => {
    aiInstance?.cancel();
    renderDeck();
  },
}).catch(() => {});

runOpeningRitual([
  {
    zh: '正在唤醒经典韦特牌库…',
    en: 'Awakening the Waite tarot deck…',
    run: () => deckBoot,
  },
]);
