import { $, esc, set } from '../../core/dom.js';
import { t } from '../../core/i18n.js';
import { faceArt } from './decks.js';
import { detailsFor } from './reading-slots.js';

function openCard(reading, index) {
  const rows = detailsFor(reading);
  const { picks } = reading;
  if (!rows?.[index]) return;
  const labels = t().ai;
  const dialog = $('aiCardDialog');
  const content = $('aiCardContent');
  const prev = $('aiCardPrev');
  const next = $('aiCardNext');
  const close = $('aiCardClose');
  function show(i) {
    if (!picks[i]) return;
    index = i;
    const row = rows[i];
    const title = `${row.card} ${row.orientation}`;
    set('aiCardPosition', `${String(i + 1).padStart(2, '0')} · ${row.position}`);
    set('aiCardIndex', `${i + 1} / ${picks.length}`);
    prev.disabled = i === 0;
    next.disabled = i === picks.length - 1;
    const sections = [
      [labels.meaning, row.meaning],
      [labels.signal, row.signal],
      [labels.context, row.interpretation],
      [labels.reflection, row.reflection],
    ];
    content.innerHTML = `
      <div class="aiCardArt">${faceArt(picks[i], undefined, true, title)}</div>
      <article>
        <h2 id="aiCardTitle"><span>${esc(title)}</span>${row.headline ? ` <b>${esc(row.headline)}</b>` : ''}</h2>
        ${sections.filter(([, value]) => value).map(([label, value]) =>
          `<section><h3>${esc(label)}</h3><p>${esc(value)}</p></section>`).join('')}
      </article>`;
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
    content.replaceChildren();
    prev.onclick = next.onclick = dialog.onkeydown = null;
  };
  show(index);
  if (!dialog.open) dialog.showModal();
}

function spreadCards(reading) {
  const grid = document.createElement('div');
  const rows = detailsFor(reading);
  if (!rows) return grid;
  grid.className = 'aiSpread';
  reading.picks.forEach((pick, index) => {
    const { position, card, orientation } = rows[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', `${t().ai.detail} · ${position} · ${card}${orientation}`);
    button.innerHTML = faceArt(pick, undefined, false, card) +
      `<strong>${esc(position)}</strong><span>${esc(card)} · ${esc(orientation)}</span>`;
    button.onclick = () => openCard(reading, index);
    grid.append(button);
  });
  return grid;
}

export { spreadCards, openCard };
