import { $, reduceMotion, set } from '../../core/dom.js';
import { lang, t } from '../../core/i18n.js';
import { state } from '../../core/state.js';
import { books, cover, paperTexture } from './art.js';
import { createFeedback } from './feedback.js';
import { createDiary } from './diary.js';
import {
  bookmarkKey,
  createDraw,
  dateKey,
  entries,
  entryTitle,
  localPage,
  number,
  readLocal,
  readMarks,
  snapshot,
  volumes,
  writeLocal,
} from './pages.js';

const draw = createDraw();
const text = () => t().answers;
let library,
  loadPromise = null,
  loading = false,
  feedback,
  diary,
  navigate,
  notice;
let volume = 'classic',
  id = null,
  readDate,
  expanded = false,
  browsing = false,
  busy = false;
let panel = 'bookReading',
  notes = false,
  painted = '',
  returnToJournal = false;
const previous = new Map();
const index = () => volumes.indexOf(volume);
const current = () => localPage(library, volume, id, text(), lang);
const effect = (type) => feedback.effect(type, index());
const visible = () => state.view === 'answers';
const marks = () => readMarks(readLocal('answerBookmarks'), library);
function say(s) {
  clearTimeout(notice);
  set('pageStatus', s);
  notice = setTimeout(() => set('pageStatus', ''), 4200);
}
async function load() {
  if (library) return library;
  if (loadPromise) return loadPromise;
  loading = true;
  render();
  loadPromise = (async () => {
    try {
      const response = await fetch('./data/answers.json', { credentials: 'omit' });
      if (!response.ok) throw Error('Book pages unavailable');
      const data = await response.json();
      if (
        !volumes.every(
          (v) =>
            data[v]?.length > 1 &&
            data[v].every((p, i) => p?.id === i + 1 && p.prompt?.en && p.prompt?.zh),
        )
      )
        throw Error('Invalid pages');
      library = data;
      return data;
    } catch (error) {
      console.warn(error);
      return null;
    } finally {
      loading = false;
      loadPromise = null;
      render();
    }
  })();
  return loadPromise;
}
function warm() {
  const dataReady = load();
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      if (!painted) {
        $('answersView').style.setProperty('--wine', books[index()].shade);
        paperTexture();
      }
      requestAnimationFrame(() => {
        if (painted !== volume + lang) {
          cover(index());
          painted = volume + lang;
        }
        dataReady.finally(resolve);
      });
    });
  });
}
function shelf() {
  const a = text();
  $('bookReading').classList.toggle('browsing', browsing);
  $('bookShelf').hidden = !browsing;
  $('bookClassic').hidden = volume === 'classic';
  $('bookBrowse').setAttribute('aria-expanded', String(browsing));
  set('bookInvitation', browsing ? a.hide : volume === 'classic' ? a.browse : a.switch);
  if (browsing && !$('bookChoices').childElementCount) {
    volumes.slice(1).forEach((v, k) => {
      const btn = document.createElement('button'),
        thumb = document.createElement('canvas');
      thumb.width = 216;
      thumb.height = 288;
      thumb.setAttribute('aria-hidden', 'true');
      cover(k + 1, thumb, true);
      const x = (k - 2.5) / 2.5;
      const vars = {
        light: books[k + 1].light,
        shade: books[k + 1].shade,
        from: -x * 210 + '%',
        dy: Math.round(48 * (1 - x * x)) + 'px',
        angle: x * 13 + 'deg',
        delay: Math.round(Math.abs(x) * 175) + 'ms',
      };
      for (const [key, val] of Object.entries(vars)) btn.style.setProperty('--' + key, val);
      btn.append(thumb, document.createElement('span'));
      btn.onclick = () => select(v);
      $('bookChoices').append(btn);
    });
  }
  Array.from($('bookChoices').children).forEach((el, j) => {
    el.setAttribute('aria-pressed', String(j + 1 === index()));
    el.lastChild.textContent = a.volumes[j + 1];
  });
}
function paint() {
  const b = index(),
    a = text();
  if (painted !== volume + lang) {
    $('answersView').style.setProperty('--wine', books[b].shade);
    if (!painted) paperTexture();
    cover(b);
    painted = volume + lang;
  }
  set('folioTitle', a.volumes[b]);
  set('bookRoman', b ? 'VOL. ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][b] : 'CLASSIC');
  set('folioHint', a.hint);
  set('bookOpen', library ? a.openings[b] : loading ? a.wait : a.retry);
  $('folio').setAttribute(
    'aria-label',
    library ? a.reading + ' ' + a.volumes[b] : loading ? a.wait : a.retry,
  );
}
function counts() {
  const a = text(),
    saved = library ? marks() : new Map();
  const on = saved.has(bookmarkKey(volume, id));
  set('bookSavedPages', a.marks + ' · ' + saved.size);
  set('bookStories', a.journal + ' · ' + entries().length);
  $('pageMark').setAttribute('aria-pressed', String(on));
  $('pageMark').setAttribute('aria-label', on ? a.remove : a.bookmark);
}
function renderPage() {
  const a = text(),
    open = id !== null;
  $('bookVolume').classList.toggle('open', open);
  $('bookHinge').querySelector('.left').setAttribute('aria-hidden', String(!open));
  $('folio').disabled = open || busy || loading;
  $('folio').setAttribute('aria-hidden', String(open));
  $('bookRitual').hidden = open;
  $('bookControls').hidden = !open;
  $('bookOpen').disabled = loading || busy;
  $('bookSavedPages').disabled = !library || busy;
  $('bookBrowse').disabled = !library || busy;
  $('pageMark').hidden = !open;
  $('pageMark').disabled = busy;
  $('bookMarginal').hidden = !expanded;
  $('bookReflect').setAttribute('aria-expanded', String(expanded));
  set('bookReflect', expanded ? a.unfold : a.reflect);
  $('bookSource').hidden = !open;
  if (!open) return;
  const p = current();
  set('pageWords', p.quote);
  set('bookPrompt', p.prompt);
  set('bookOrigin', p.origin);
  set('pageNumber', '—  ' + number(id) + '  —');
  const orig = $('bookSource').querySelector('p');
  orig.hidden = !p.original;
  orig.lang = p.originalLang || lang;
  orig.textContent = p.original;
  $('bookSource').querySelector('small').textContent = p.source;
  $('bookSource').querySelector('summary').textContent = p.original ? a.more : a.source;
  $('bookVolume').classList.toggle(
    'compact',
    expanded && (lang === 'en' || p.quote.length > 17 || p.prompt.length > 20),
  );
}
function render() {
  set('answersNav', text().title);
  if (!visible()) return;
  for (const node of $('answersView').querySelectorAll('[data-book]'))
    node.textContent = text()[node.dataset.book];
  for (const name of ['bookReading', 'marks', 'bookDiary']) $(name).hidden = panel !== name;
  $('pageNote').hidden = panel !== 'bookReading';
  set('bookWhere', panel === 'bookReading' && index() ? ' / ' + text().volumes[index()] : '');
  counts();
  if (panel === 'bookDiary') {
    diary.labels();
    return;
  }
  if (panel === 'marks') {
    list();
    return;
  }
  paint();
  shelf();
  renderPage();
}
function show(name) {
  panel = name;
  render();
  $('answersView').scrollIntoView({ block: 'start' });
  if (name !== 'bookReading') $(name).querySelector('.bookBack').focus({ preventScroll: true });
}
function collection(journal) {
  if (busy) return;
  notes = journal;
  show('marks');
}
function list() {
  const a = text(),
    root = $('pageList');
  set('marksHeading', notes ? a.journal : a.marks);
  root.replaceChildren();
  const data = notes ? entries() : [...marks().values()].reverse();
  if (!data.length) root.textContent = notes ? a.emptyNotes : a.emptyShelf;
  for (const d of data) {
    const btn = document.createElement('button'),
      title = document.createElement('small'),
      q = document.createElement('p');
    btn.append(title, q);
    if (notes) {
      title.textContent = entryTitle(d, a) + ' · ' + a.edit + ' ›';
      q.textContent = d.quote;
      const detail = document.createElement('em');
      detail.textContent = [d.doubt, d.mood, d.thought, d.later].filter(Boolean).join(' / ');
      btn.append(detail);
      btn.onclick = () => diary.open(d, false, () => collection(true));
    } else {
      title.textContent = a.volumes[volumes.indexOf(d.volume)] + ' · ' + a.num + ' ' + number(d.id);
      q.textContent = localPage(library, d.volume, d.id, a, lang).quote;
      btn.onclick = () => {
        volume = d.volume;
        id = d.id;
        readDate = dateKey();
        expanded = browsing = false;
        $('bookSource').open = false;
        show('bookReading');
        $('pageClose').focus({ preventScroll: true });
      };
    }
    root.append(btn);
  }
}
function select(v) {
  if (busy) return;
  volume = v;
  id = null;
  expanded = browsing = false;
  $('bookSource').open = false;
  const el = $('bookVolume');
  el.style.transition = $('bookHinge').style.transition = 'none';
  show('bookReading');
  void el.offsetWidth;
  el.style.transition = $('bookHinge').style.transition = '';
  if (!reduceMotion.matches) {
    const start = [
      { transform: 'translateY(15px)' },
      { filter: 'brightness(2)', transform: 'translateY(28px)' },
      { transform: 'rotateY(95deg) rotateZ(14deg)' },
      { clipPath: 'inset(0 0 95% 0)' },
      { transform: 'rotate(-36deg) scale(.82)' },
      { transform: 'rotate(-13deg) translate(-24px,25px)' },
      { clipPath: 'inset(45% 0)', filter: 'brightness(.4)' },
    ];
    // Animate the artwork only. A clipped or rotating button can miss a quick tap.
    $('bookBinding').animate?.(
      [
        { opacity: 0.1, ...start[index()] },
        { opacity: 1, clipPath: 'inset(0)' },
      ],
      { duration: 650, easing: 'cubic-bezier(.21,.7,.16,1)' },
    );
  }
  effect('tap');
  feedback.touch(10);
  $('folio').focus({ preventScroll: true });
}
function turn() {
  if (busy) return;
  if (!library) {
    load();
    return;
  }
  const first = id === null,
    reduce = reduceMotion.matches,
    el = $('bookVolume');
  for (const animation of $('bookBinding').getAnimations?.() ?? []) animation.cancel();
  id = draw(volume, library[volume], previous.get(volume));
  previous.set(volume, id);
  readDate = dateKey();
  expanded = browsing = false;
  busy = true;
  shelf();
  $('bookSource').open = false;
  effect(first ? 'open' : 'again');
  feedback.touch(first ? [15, 62, 8, 72, 12] : [9, 42, 8]);
  el.style.setProperty('--wait', first ? '.32s' : '0s');
  el.classList.add('turning', 'open');
  for (const key of ['pageWords', 'bookOrigin', 'pageNumber']) set(key, '');
  $('bookMarginal').hidden = true;
  $('pageMark').disabled = true;
  setTimeout(
    () => {
      renderPage();
      counts();
    },
    reduce ? 0 : first ? 460 : 120,
  );
  setTimeout(
    () => {
      el.classList.remove('turning');
      busy = false;
      renderPage();
      if (visible() && panel === 'bookReading') {
        if (first) $('pageClose').focus({ preventScroll: true });
        feedback.touch(14);
      }
    },
    reduce ? 0 : first ? 1190 : 875,
  );
}
function close() {
  if (busy || id === null) return;
  busy = true;
  expanded = false;
  id = null;
  effect('close');
  feedback.touch(18);
  renderPage();
  setTimeout(
    () => {
      busy = false;
      renderPage();
      if (visible() && panel === 'bookReading') $('folio').focus({ preventScroll: true });
    },
    reduceMotion.matches ? 0 : 970,
  );
}
function bindCover() {
  const el = $('folio');
  let held, pressId;
  function release() {
    clearTimeout(held);
    pressId = null;
    $('bookVolume').classList.remove('holding');
    set('folioHint', text().hint);
  }
  el.oncontextmenu = (e) => e.preventDefault();
  el.onpointerdown = (e) => {
    if (busy || id !== null || e.button !== 0 || !e.isPrimary) return;
    pressId = e.pointerId;
    el.setPointerCapture(pressId);
    feedback.ready();
    $('bookVolume').classList.add('holding');
    held = setTimeout(() => {
      effect('press');
      feedback.touch(12);
      set('folioHint', text().held);
    }, 270);
  };
  el.onpointercancel = el.onlostpointercapture = release;
  el.onpointerup = (e) => {
    if (e.pointerId === pressId) release();
  };
  el.onclick = turn;
}
function editFromJournal(entry) {
  if (diary.active()) {
    navigate('answers');
    say(text().finish);
    return;
  }
  returnToJournal = true;
  navigate('answers');
  diary.open(entry, false, () => {
    returnToJournal = false;
    panel = 'bookReading';
    navigate('journal');
  });
}
function init(go) {
  navigate = go;
  feedback = createFeedback(say);
  diary = createDiary({
    show,
    say,
    finish: (ok) => {
      feedback.touch(12);
      effect('tap');
      if (returnToJournal && ok) {
        returnToJournal = false;
        panel = 'bookReading';
        navigate('journal');
      } else {
        returnToJournal = false;
        collection(true);
      }
    },
  });
  bindCover();
  $('bookBrowse').onclick = () => {
    if (busy) return;
    browsing = !browsing;
    shelf();
    if (browsing)
      $('bookShelf').scrollIntoView({
        block: 'nearest',
        behavior: reduceMotion.matches ? 'instant' : 'smooth',
      });
  };
  $('bookClassic').onclick = () => select('classic');
  $('bookHome').onclick = () => {
    if (diary.active()) {
      say(text().finish);
      return;
    }
    if (volume === 'classic' && id !== null && panel === 'bookReading') {
      browsing = false;
      shelf();
      close();
    } else select('classic');
  };
  $('bookOpen').onclick = $('pageNext').onclick = turn;
  $('pageClose').onclick = close;
  $('bookReflect').onclick = () => {
    if (busy) return;
    expanded = !expanded;
    renderPage();
    effect('tap');
    feedback.touch(8);
  };
  $('pageMark').onclick = () => {
    if (!id || busy) return;
    const saved = marks(),
      k = bookmarkKey(volume, id),
      removing = saved.has(k);
    if (removing) saved.delete(k);
    else saved.set(k, { volume, id });
    const ok = writeLocal('answerBookmarks', [...saved.keys()]);
    say(ok ? (removing ? text().removed : text().marked) : text().storageError);
    counts();
    effect('tap');
    feedback.touch(12);
  };
  $('bookWrite').onclick = () => {
    if (busy || !id) return;
    diary.open(snapshot(current(), readDate, lang), true, () => show('bookReading'));
  };
  $('bookSavedPages').onclick = () => collection(false);
  $('bookStories').onclick = () => collection(true);
  $('marks').querySelector('.bookBack').onclick = () => show('bookReading');
}
export const AnswerBook = { init, load, warm, render, editFromJournal };
