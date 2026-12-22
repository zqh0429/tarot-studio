import { $, set } from '../../core/dom.js';
import { t } from '../../core/i18n.js';
import { entries, entryTitle, number, volumes, writeLocal } from './pages.js';

const fields = ['date', 'num', 'quote', 'thought', 'doubt', 'mood', 'later'];
const input = (name) => $('book' + name[0].toUpperCase() + name.slice(1));

export function createDiary({ show, finish, say }) {
  const form = $('bookDiary');
  let draft = null,
    isNew = false,
    back;
  const dirty = () => draft && fields.some((k) => input(k).value !== draft[k]);
  function labels() {
    if (!draft) return;
    const a = t().answers,
      p = draft.original;
    set('bookWhich', a.volumes[volumes.indexOf(p.volume)]);
    set('bookAsk', a.reflect + ' · ' + p.prompt);
    $('bookOriginal').querySelector('p').textContent = [
      p.date + ' · ' + a.num + ' ' + number(p.id),
      p.quote,
      p.original !== p.quote ? p.original : '',
      p.source,
    ]
      .filter(Boolean)
      .join('\n');
    $('bookThought').placeholder = a.thoughtHint;
    $('bookDoubt').placeholder = $('bookMood').placeholder = a.optional;
    $('bookLater').placeholder = a.laterHint;
    set('bookSave', isNew ? a.saveEntry : a.update);
    set('bookDelete', t().delete);
    $('bookDelete').hidden = isNew;
  }
  function open(d, newEntry, onBack) {
    draft = d;
    isNew = newEntry;
    back = onBack;
    fields.forEach((k) => (input(k).value = d[k]));
    $('bookExtras').open = !!(d.doubt || d.mood || d.later);
    $('bookOriginal').open = false;
    labels();
    show('bookDiary');
  }
  function reset() {
    draft = null;
    form.reset();
    set('bookAsk', '');
    $('bookOriginal').querySelector('p').textContent = '';
  }
  form.querySelector('.bookBack').onclick = () => {
    if (dirty() && !confirm(t().answers.discard)) return;
    reset();
    back();
  };
  function commit(remove) {
    const a = t().answers;
    const records = entries();
    const index = records.findIndex((d) => d.id === draft.id);
    if (!isNew && index === -1) {
      say(a.deletedElsewhere);
      return;
    }
    if (remove) records.splice(index, 1);
    else {
      const d = { ...draft };
      for (const k of fields) d[k] = input(k).value;
      if (!d.num.trim() || !d.quote.trim()) {
        say(a.invalid);
        return;
      }
      if (isNew) records.unshift(d);
      else records[index] = d;
    }
    const ok = writeLocal('answerJournal', records);
    reset();
    finish(ok);
    say(ok ? (remove ? a.deleted : a.savedEntry) : a.storageError);
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    commit(false);
  };
  $('bookDelete').onclick = () => {
    if (!isNew && confirm(t().deleteConfirm)) commit(true);
  };
  return { open, labels, active: () => !!draft };
}

export function journalItem(d, onEdit) {
  const el = document.createElement('article');
  el.className = 'entry bookEntry';
  const title = document.createElement('b'),
    quote = document.createElement('p'),
    button = document.createElement('button');
  title.textContent = entryTitle(d, t().answers);
  quote.textContent = d.quote;
  button.className = 'ghost';
  button.textContent = t().answers.edit;
  button.onclick = () => onEdit(d);
  el.append(title, quote);
  for (const k of ['doubt', 'mood', 'thought', 'later']) {
    if (!d[k]) continue;
    const p = document.createElement('p');
    p.textContent = t().answers[k] + ' · ' + d[k];
    el.append(p);
  }
  el.append(button);
  return el;
}
