import { $, esc, set, reduceMotion } from '../../core/dom.js';
import { t, tr } from '../../core/i18n.js';
import { faceArt } from './decks.js';
import { detailsFor } from './reading-slots.js';

import { cards, citation, keywords, name } from './catalog.js';
import { hint, keyOf, orientation, position, verdict } from './rules.js';

// Fly the already decoded thumbnail in the dialog's top layer, not through the page layout.
function lift(dialog, source) {
  if (reduceMotion.matches || !source) return () => {};
  const target = dialog.querySelector('.aiCardArt');
  const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
  if (!from.width || !to.width) return () => {};
  const ghost = document.createElement('div');
  ghost.className = 'flyingCard';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.append(source.cloneNode());
  dialog.append(ghost);
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const zoom = Math.min(1.75, innerWidth * .58 / to.width, innerHeight * .58 / to.height);
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
  const pose = (cx, cy, scale) => `translate3d(${cx-tx}px, ${cy-ty}px, 0) scale(${scale})`;
  source.style.visibility = target.style.visibility = 'hidden';
  const motion = ghost.animate([
    { transform: pose(x, y, from.width / to.width), easing: 'cubic-bezier(.22,.65,.35,1)' },
    { transform: pose(x, y-24, from.width / to.width * 1.22), offset: .19, easing: 'cubic-bezier(.25,.6,.3,1)' },
    { transform: pose(innerWidth / 2, innerHeight / 2 - 12, zoom), offset: .56, easing: 'cubic-bezier(.32,0,.12,1)' },
    { transform: pose(tx, ty, 1) },
  ], {duration: 790, fill:'both'});
  const panel = dialog.querySelector('.cardPanel').animate([
    {opacity:0, clipPath:'inset(0 47% 0 47% round 20px)'},
    {opacity:1, clipPath:'inset(0 0 0 0 round 20px)'},
  ], {duration:420, delay:370, easing:'cubic-bezier(.22,.7,.25,1)', fill:'backwards'});
  const words = dialog.querySelector('article').animate([
    { opacity:0, transform:'translateX(-24px)' }, { opacity:1, transform:'none' },
  ], {duration:340, delay:535, fill:'backwards', easing:'ease-out'});
  function finish() {
    source.style.visibility = target.style.visibility = '';
    ghost.remove();
  }
  motion.onfinish = finish;
  return () => { motion.cancel(); panel.cancel(); words.cancel(); finish(); };
}

function openCard(reading, index, trigger) {
  const rows = detailsFor(reading);
  const { picks } = reading;
  if (!picks[index]) return;
  let stop = () => {};
  const labels = t().ai;
  const dialog = $('aiCardDialog');
  const content = $('aiCardContent');
  const prev = $('aiCardPrev');
  const next = $('aiCardNext');
  const close = $('aiCardClose');
  function show(i) {
    if (!picks[i]) return;
    stop();
    const direction = Math.sign(i - index);
    index = i;
    const pick = picks[i], key = keyOf(reading);
    const local = key === 'yn' ? null : citation(pick);
    const row = rows?.[i] || {
      position: position(reading, i), card: name(cards[pick.id]), orientation: orientation(pick),
    };
    const title = `${row.card} ${row.orientation}`;
    set('aiCardPosition', `${String(i + 1).padStart(2, '0')} · ${row.position}`);
    set('aiCardIndex', `${i + 1} / ${picks.length}`);
    prev.disabled = i === 0;
    next.disabled = i === picks.length - 1;
    const sections = [
      [labels.meaning, row.meaning],
      [labels.signal, row.signal],
      [labels.context, row.interpretation],
      [tr('☽ 星盘呼应|☽ Astrological echo'), row.astro_note],
      [labels.reflection, row.reflection],
    ];
    const reference = local
      ? `<section><h3>${tr('牌面关键词|Keywords')}</h3><p>${esc(keywords(pick))}</p></section>
         <section><h3>${esc(local.label)}</h3><p>${esc(local.body)}</p></section>`
      : `<section><h3>${tr('回答|Answer')}</h3><p>${esc(verdict(pick.id))}</p></section>`;
    const explanation = `${reference}<section><h3>${tr('牌位提示|Position prompt')}</h3><p>${esc(hint(key, i))}</p></section>`;
    content.innerHTML = `
      <div class="aiCardArt">${faceArt(picks[i], true)}</div>
      <article>
        <h2 id="aiCardTitle"><span>${esc(title)}</span>${row.headline ? ` <b>${esc(row.headline)}</b>` : ''}</h2>
        ${sections.filter(([, value]) => value).map(([label, value]) =>
          `<section><h3>${esc(label)}</h3><p>${esc(value)}</p></section>`).join('')}
        ${rows ? `<details class="readingLocal"><summary>${tr('查看本地牌义|Local card notes')}</summary>${explanation}</details>` : explanation}
      </article>`;
    if (direction && !reduceMotion.matches) {
      for (const child of content.children) child.animate([
        {opacity:0, transform:`translateX(${direction*26}px)`}, {opacity:1, transform:'none'},
      ], {duration:280, easing:'ease-out'});
    }
    content.scrollTop = 0;
    if (document.activeElement?.disabled) close.focus();
  }
  close.textContent = labels.close + ' ×';
  prev.textContent = '← ' + labels.previous;
  next.textContent = labels.next + ' →';
  $('aiCardNav').hidden = picks.length === 1;
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  close.onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) dialog.close();
  };
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    stop();
    content.replaceChildren();
    prev.onclick = next.onclick = dialog.onkeydown = null;
  };
  show(index);
  if (!dialog.open) dialog.showModal();
  stop = lift(dialog, trigger?.querySelector('img'));
}

function journalCards(reading) {
  const grid = document.createElement('div');
  const rows = detailsFor(reading);
  if (!rows) return grid;
  grid.className = 'aiJournalCards';
  reading.picks.forEach((pick, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = faceArt(pick) + `<span>${esc(rows[index].position)}</span>`;
    button.onclick = () => openCard(reading, index, button);
    grid.append(button);
  });
  return grid;
}

export { journalCards, openCard };
