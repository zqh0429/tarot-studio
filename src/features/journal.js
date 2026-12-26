import { $, esc } from '../core/dom.js';
import { lang, t, tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { entries as bookEntries } from './answers/pages.js';
import { journalItem } from './answers/diary.js';
import { CosmosBridge as Cosmos } from './astrology/bridge.js';
import { cards, name } from './tarot/catalog.js';
import { Weave } from './tarot/interactions.js';
import { Reasoning } from './tarot/reasoning.js';
import { ArcanaAI } from './tarot/reading-ai.js';
import { journalCards } from './tarot/reading-detail.js';
import { cardHTML, synthesis } from './tarot/results.js';
import { orientation, titleOf } from './tarot/rules.js';

let editHandler = null;
function renderJournal(onEditAnswer = editHandler) {
  editHandler = onEditAnswer;
  const e = [...get('journal', []), ...bookEntries()].sort(
      (a, b) => Date.parse(b.createdAt || b.date) - Date.parse(a.createdAt || a.date),
    ),
    el = $('entries');
  el.replaceChildren();
  if (!e.length) {
    const p = document.createElement('p');
    p.className = 'sub';
    p.textContent = t().empty;
    el.append(p);
    return;
  }
  e.forEach((r) => {
    if (r.type === 'answer') {
      el.append(journalItem(r, (entry) => editHandler?.(entry)));
      return;
    }
    const item = document.createElement('article');
    item.className = 'entry';
    let when = new Date(r.date).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    item.innerHTML = `<div class="entryhead"><b>${esc(t().topics[r.topic])} · ${esc(when)}</b><button class="ghost delete">${t().delete}</button></div><p>${esc(titleOf(r))} · ${esc(r.question || '')}</p><p>${esc(r.picks.map((p) => name(cards[p.id]) + orientation(p)).join(' · '))}</p><div class="returnLinks"><button class="ghost open">${t().open}</button><button class="shareSaved">${tr("分享牌阵 ↗|Share spread ↗")}</button><button class="letterSaved">${tr("当日来信 ↗|Day’s letter ↗")}</button></div><div class="detail hidden"></div>`;
    item.querySelector('.delete').onclick = () => {
      if (confirm(t().deleteConfirm)) {
        put(
          'journal',
          get('journal', []).filter((x) => x.id !== r.id),
        );
        renderJournal();
      }
    };
    item.querySelector('.shareSaved').onclick=async()=>{
      const {showShare}=await import('./tarot/share.js');
      showShare(r,synthesis(r));
    };
    item.querySelector('.letterSaved').onclick=async()=>{
      const {history,dateKey}=await import('./daily-calendar.js');
      const {openLetter}=await import('./letter/letter.js');
      const day=r.drawDay||dateKey(new Date(r.date));
      openLetter(day,history()[day]);
    };
    item.querySelector('.open').onclick = async () => {
      const d = item.querySelector('.detail');
      d.classList.toggle('hidden');
      if (d.classList.contains('hidden')) return;
      if (r.cosmic) await Cosmos.ensure();
      const local =
        Cosmos.reflection(r) +
        Weave.render(r) +
        Reasoning.render(r) +
        r.picks.map((p, i) => cardHTML(p, i, r.picks.length, false, r)).join('') +
        `<div class="synthesis"><p>${esc(synthesis(r))}</p><p>${esc(t().actions[r.topic])}</p></div>`;
      d.innerHTML = r.ai
        ? ArcanaAI.render(r.ai) +
          `<details class="readingLocal"><summary>${t().ai.local}</summary>${local}</details>`
        : local;
      if (r.ai?.card_readings) d.prepend(journalCards(r));
    };
    el.append(item);
  });
}

export { renderJournal };
