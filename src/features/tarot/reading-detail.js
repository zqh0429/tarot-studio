import { $, esc, set, reduceMotion } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { faceArt } from './decks.js';
import { detailsFor } from './reading-slots.js';

import { cards, citation, ensureNotes, keywords, name, notes } from './catalog.js';
import { hint, keyOf, orientation, position, verdict } from './rules.js';

let bookTCache = null;
function loadBookT() {
  return (bookTCache ??= fetch('./data/book-t.json', { credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null));
}

// Fly the already decoded thumbnail in the dialog's top layer, not through the page layout.
function lift(dialog, source, originRect = null) {
  if (reduceMotion.matches || (!source && !originRect)) return () => {};
  const target = dialog.querySelector('.aiCardArt');
  const from = originRect || source.getBoundingClientRect(), to = target.getBoundingClientRect();
  if (!from.width || !to.width) return () => {};
  const ghost = document.createElement('div');
  ghost.className = 'flyingCard';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.append((source || target.querySelector('img'))?.cloneNode() || document.createElement('div'));
  dialog.append(ghost);
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const zoom = Math.min(1.75, innerWidth * .58 / to.width, innerHeight * .58 / to.height);
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
  const pose = (cx, cy, scale) => `translate3d(${cx-tx}px, ${cy-ty}px, 0) scale(${scale})`;
  if (source) source.style.visibility = 'hidden';
  target.style.visibility = 'hidden';
  const motion = ghost.animate([
    { transform: pose(x, y, Math.max(0.28, from.width / to.width)), easing: 'cubic-bezier(.22,.65,.35,1)' },
    { transform: pose(x, y-24, Math.max(0.4, from.width / to.width * 1.22)), offset: .19, easing: 'cubic-bezier(.25,.6,.3,1)' },
    { transform: pose(innerWidth / 2, innerHeight / 2 - 12, zoom), offset: .56, easing: 'cubic-bezier(.32,0,.12,1)' },
    { transform: pose(tx, ty, 1) },
  ], {duration: 760, fill:'both'});
  const panel = dialog.querySelector('.cardPanel').animate([
    {opacity:0, clipPath:'inset(0 47% 0 47% round 20px)'},
    {opacity:1, clipPath:'inset(0 0 0 0 round 20px)'},
  ], {duration:420, delay:340, easing:'cubic-bezier(.22,.7,.25,1)', fill:'backwards'});
  const words = dialog.querySelector('article').animate([
    { opacity:0, transform:'translateX(-24px)' }, { opacity:1, transform:'none' },
  ], {duration:340, delay:500, fill:'backwards', easing:'ease-out'});
  function finish() {
    if (source) source.style.visibility = '';
    target.style.visibility = '';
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
         <section class="editionNote"><h3>${esc(local.label)}</h3><p>${esc(local.body)}</p></section>`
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
    if (local && !notes.length) {
      const note = content.querySelector('.editionNote');
      ensureNotes().then(() => {
        if (!note?.isConnected) return;
        const resolved = citation(pick);
        note.querySelector('h3').textContent = resolved.label;
        note.querySelector('p').textContent = resolved.body;
      }).catch(() => {});
    }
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

// Open an unlocked album card immediately (0ms!) with the same fly-out card modal as draw-table cards.
function openAlbumCard(entries, startIndex, { source = null, originRect = null, period = '' } = {}) {
  if (!entries.length || !entries[startIndex]) return;
  let index = startIndex;
  let rev = false;
  let stop = () => {};
  let bookT = null;
  let closed = false;
  const labels = t().ai;
  const dialog = $('aiCardDialog');
  const content = $('aiCardContent');
  const prev = $('aiCardPrev');
  const next = $('aiCardNext');
  const close = $('aiCardClose');

  function show(i, keepOrientation = false) {
    if (!entries[i]) return;
    stop();
    const direction = Math.sign(i - index);
    index = i;
    if (!keepOrientation) rev = false;
    const entry = entries[i];
    const card = cards[entry.id];
    const pick = { id: entry.id, rev };
    const local = citation(pick);
    const bt = bookT?.cards?.[entry.id];
    const when = entry.first?.day ? entry.first.day.slice(5).replace('-', '/') : '';
    set(
      'aiCardPosition',
      `${card.num ? card.num + ' · ' : ''}${tr('图鉴收藏|Collection')}${when ? ' · ✦ ' + when : ''}`,
    );
    set('aiCardIndex', `${i + 1} / ${entries.length}`);
    prev.disabled = i === 0;
    next.disabled = i === entries.length - 1;
    const astroBlock = bt
      ? `<section class="albumAstroBox"><h3>☽ ${tr('传统占星对应 · Book T|Astrological attribution · Book T')}</h3>
           <p><b>${esc(bt.attribution[lang])}</b></p>
           <p>${esc(bt.meaning[lang])}</p></section>`
      : '';
    const footprint = when
      ? `<section><h3>✦ ${tr('遇见足迹|Collection note')}</h3><p>${
          period ? esc(period) + ' · ' : ''
        }${tr('首次抽到于 |First drawn on ')}${esc(entry.first.day)}${
          entry.count > 1 ? tr(` · 共遇见 ${entry.count} 次| · drawn ${entry.count} times`) : ''
        }</p></section>`
      : '';
    content.innerHTML = `
      <div class="aiCardArt">${faceArt(pick, true)}</div>
      <article>
        <h2 id="aiCardTitle"><span>${esc(name(card))}</span> <b>${esc(rev ? t().reversed : t().upright)}</b></h2>
        <div class="albumOrientTabs" role="group" aria-label="${tr('切换正逆位|Switch orientation')}">
          <button type="button" class="ghost" data-rev="0" aria-pressed="${!rev}">${esc(t().upright)}</button>
          <button type="button" class="ghost" data-rev="1" aria-pressed="${rev}">${esc(t().reversed)}</button>
        </div>
        <section><h3>${tr('牌面关键词|Keywords')}</h3><p>${esc(keywords(pick))}</p></section>
        <section><h3>${esc(local.label)}</h3><p>${esc(local.body)}</p></section>
        ${astroBlock}
        ${footprint}
      </article>`;
    content.querySelectorAll('[data-rev]').forEach((btn) => {
      btn.onclick = () => {
        const nextRev = btn.dataset.rev === '1';
        if (nextRev === rev) return;
        rev = nextRev;
        show(index, true);
      };
    });
    if (direction && !reduceMotion.matches) {
      for (const child of content.children)
        child.animate(
          [
            { opacity: 0, transform: `translateX(${direction * 26}px)` },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 260, easing: 'ease-out' },
        );
    }
    content.scrollTop = 0;
    if (document.activeElement?.disabled) close.focus();
  }

  close.textContent = labels.close + ' ×';
  prev.textContent = '← ' + tr('上一张已解锁|Previous unlocked');
  next.textContent = tr('下一张已解锁|Next unlocked') + ' →';
  $('aiCardNav').hidden = entries.length <= 1;
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  close.onclick = () => dialog.close();
  let downOnBackdrop = false;
  dialog.onpointerdown = (event) => {
    downOnBackdrop = event.target === dialog;
  };
  dialog.onclick = (event) => {
    if (downOnBackdrop && event.target === dialog) dialog.close();
    downOnBackdrop = false;
  };
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    closed = true;
    stop();
    content.replaceChildren();
    prev.onclick = next.onclick = dialog.onkeydown = dialog.onpointerdown = null;
  };
  show(index);
  if (!dialog.open) dialog.showModal();
  stop = lift(dialog, source, originRect);

  // Hydrate full Waite notes & Book T asynchronously without ever delaying dialog open!
  Promise.all([ensureNotes().catch(() => null), loadBookT()]).then(([, bt]) => {
    if (closed || !dialog.open) return;
    bookT = bt;
    show(index, true);
  });
}

export { journalCards, openAlbumCard, openCard };
