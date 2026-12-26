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

// On-demand feature chunks keep initial homepage JS ~75% smaller.
let pairReady, pairInstance;
const loadPair = () =>
  (pairReady ??= import('./features/pair/pair.js').then((m) => (pairInstance = m.Pair)));

let bookReady, bookInstance;
const loadBook = () =>
  (bookReady ??= import('./features/answers/book.js').then((m) => {
    bookInstance = m.AnswerBook;
    bookInstance.init(navigate);
    return bookInstance;
  }));

let dailyReady, dailyInstance;
const loadDaily = () =>
  Promise.all([
    ensureNotes(),
    (dailyReady ??= import('./features/daily.js').then((m) => (dailyInstance = m))),
  ]).then(([, m]) => m);

let journalReady;
const loadJournal = () =>
  Promise.all([ensureNotes(), (journalReady ??= import('./features/journal.js'))]).then(
    ([, m]) => m,
  );

let libraryReady, libraryInstance;
const loadLibrary = () =>
  Promise.all([
    ensureNotes(),
    (libraryReady ??= import('./features/tarot/library.js').then((m) => {
      m.initLibrary(navigate);
      return (libraryInstance = m);
    })),
  ]).then(([, m]) => m);

let aiReady, aiInstance;
const loadAI = () =>
  (aiReady ??= import('./features/tarot/reading-ai.js').then((m) => {
    aiInstance = m.ArcanaAI;
    return aiInstance;
  }));
setAICanceller(() => aiInstance?.cancel());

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
  import('./features/tarot/tour.js').then((m) => m.startTour());
};
$('browse').onclick = () => {
  unlockDeferredStyles();
  loadLibrary().then((lib) => {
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
  if (state.view === 'daily') dailyInstance?.renderDaily();
  if (state.view === 'journal')
    loadJournal().then((m) =>
      m.renderJournal((entry) => loadBook().then((b) => b.editFromJournal(entry))),
    );
}
function heading(openingPair = false) {
  suggestRotation(lang === 'en');
  const readingBook = state.view === 'answers' || state.view === 'pair';
  set('pairNav', tr('双人合盘|Paired tarot'));
  if (state.view === 'pair' && !openingPair) pairInstance?.render();
  document
    .querySelector('.hero')
    .classList.toggle('hidden', readingBook || state.view === 'daily' || state.view === 'read');
  $('footer').classList.toggle('hidden', readingBook || state.view === 'daily');
  set('answersNav', t().answers.title);
  if (state.view === 'answers') {
    loadBook().then((book) => {
      book.load();
      book.render();
    });
  }

  const guide = state.view === 'guide';
  set('guideNav', t().guideNav);
  set('profileNav', t().profileNav);
  set('skyNav', tr('星盘|Birth chart'));
  set('personalLabel', tr('个人信息|Personal details'));
  if (readingBook) return;
  if (['profile', 'sky'].includes(state.view)) {
    Cosmos.ensure().then((c) => c.render());
  } else if (state.view === 'read') {
    Cosmos.render();
  }
  if (state.view === 'profile') {
    loadDaily().then((d) => d.renderArchive());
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
  if (guide) {
    if (libraryInstance) libraryInstance.renderLibrary();
    else loadLibrary().then((lib) => lib.renderLibrary());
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
  heading(v === 'pair');
  if (v === 'pair') {
    const id = next === 'link' ? location.hash.slice(6) : '';
    loadPair().then((Pair) => Pair.open(id));
  }
  if (v === 'daily') loadDaily().then((d) => d.renderDaily());
  if (v === 'journal')
    loadJournal().then((m) =>
      m.renderJournal((entry) => loadBook().then((b) => b.editFromJournal(entry))),
    );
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
  button.onclick=async()=>{
    menu(false);
    unlockDeferredStyles();
    button.setAttribute('aria-busy','true');
    try{
      const daily=await loadDaily();
      if(document.querySelector('dialog[open]:not(#tour)'))return;
      if(id==='albumNav')daily.openCollection();
      else await daily.openTodaysLetter();
    }catch{
      alert(tr('加载失败，请刷新后重试。|Could not load. Please refresh and retry.'));
    }finally{button.removeAttribute('aria-busy')}
  };
}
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
  loadAI().then((ai) => ai.openSettings());
};
$('aiRead').onclick = async () => {
  unlockDeferredStyles();
  const [, ai] = await Promise.all([ensureNotes(), loadAI()]);
  ai.interpret({ synthesis, renderDeck, renderResults, save });
};
const deckBoot = loadDeck()
  .then(() => {
    renderLabels();
    $('pairNav').disabled = false;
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

const profileInit = Cosmos.init({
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
    run: () => Promise.all([deckBoot, ensureNotes()]),
  },
  {
    zh: '正在装帧答案之书与星象封面…',
    en: 'Binding the Book of Answers…',
    run: async () => {
      unlockDeferredStyles();
      const book = await loadBook();
      await book.warm();
    },
  },
  {
    zh: '正在联结双人合盘画室…',
    en: 'Attuning Paired Tarot sanctuary…',
    run: async () => {
      const pair = await loadPair();
      await Promise.race([pair.warm(), new Promise((r) => setTimeout(r, 1400))]);
    },
  },
  {
    zh: '正在备齐每日、知识库与星盘…',
    en: 'Preparing Daily, Library & Natal Chart…',
    run: () =>
      Promise.allSettled([
        loadDaily(),
        loadLibrary(),
        loadJournal(),
        Cosmos.ensure(),
        profileInit,
      ]),
  },
]);
