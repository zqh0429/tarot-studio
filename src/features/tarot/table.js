import { collectCards } from '../card-album.js';
import { dateKey } from '../archive-data.js';
import { handset, wideDraw } from '../wide-draw.js';
import { cardPath, nearestCard, stackedDeck } from '../card-path.js';
import { $, reduceMotion, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { rand } from '../../core/random.js';
import { getReading, state } from '../../core/state.js';
import { get, put } from '../../core/storage.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, name } from './catalog.js';
import { renderControls as drawControls } from './controls.js';
import { faceArt } from './decks.js';
import { Weave } from './interactions.js';
import { Reasoning } from './reasoning.js';
import { renderResults } from './results.js';
import { ArcanaAI } from './reading-ai.js';
import { openCard } from './reading-detail.js';
import { orientation, pool, position, shuffled } from './rules.js';
import { maxSlots, plans } from './spreads.js';

function selectPlan(id) {
  state.plan = id;
  state.spread = plans[id][2].length;
  renderControls();
  renderDeck();
}
function renderControls() {
  drawControls(selectPlan);
}
const table = $('deck');
const startDraw = document.createElement('button');
startDraw.className = 'primary';
startDraw.hidden = true;
table.after(startDraw);
startDraw.onclick = () => wideDraw(lang === 'en', state.selected, state.spread, choose);
handset.addEventListener('change', () => { if (leaves.length) renderDeck(); });
const leaves = [],
  places = [],
  legends = [];
let mixing = false,
  hot = -1,
  radius = 0,
  centerY = 0,
  angleLimit = 0,
  revealTimer;
let path, activePointer = null;
const hit = document.createElement('button');
hit.className = 'arc-hit';
// Only the number floats above the fan. Cards retain their original paint order.
const badge = document.createElement('span');
badge.className = 'fanNumber';
badge.setAttribute('aria-hidden', 'true');
function updateBadge() {
  badge.hidden = hot < 0;
  if (badge.hidden) return;
  const leaf = leaves[hot];
  badge.dataset.number = leaf.dataset.number;
  badge.style.setProperty('--pose', leaf.style.getPropertyValue('--pose'));
}
const confirmTouch = document.createElement('button');
confirmTouch.className = 'touchConfirm';
confirmTouch.hidden = true;
confirmTouch.onclick = () => choose(hot);
const choiceRow = document.createElement('div');
choiceRow.className = 'choiceRow';
table.before(choiceRow);
choiceRow.append($('spreadName'),confirmTouch);
let touch = null, lastTouch = null;
function pose(x, y, angle = 0, scale = 1) {
  return `translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})`;
}
function layoutFan(resizing = false) {
  const w = table.clientWidth;
  if (!w || !leaves.length) return;
  if (resizing) table.classList.add('resizing');
  const width = Math.min(115, w * 0.18),
    height = width * 31 / 18,
    zoom =
      state.plan === 'repair'
        ? Math.min(w * 0.148, 68) / width
        : state.spread > 6
          ? Math.min(1.15, 70 / width)
          : state.spread > 3
            ? Math.min(1.22, 80 / width)
            : Math.min(1.32, 110 / width);
  angleLimit = 0.78;
  radius = (w * 0.49 - width * 0.97) / Math.sin(angleLimit);
  centerY = radius + height * 0.78;
  const stack = handset.matches && leaves.length === 78 && state.plan !== 'triangle';
  path = stack ? stackedDeck(w) : cardPath(w, leaves.length, matchMedia('(any-pointer: coarse)').matches);
  startDraw.hidden = !stack || !state.session || mixing || state.revealed || state.selected.length >= state.spread;
  startDraw.textContent = state.selected.length ? tr('继续抽牌|Continue') : tr('开始抽牌|Start drawing');
  hit.hidden = stack;
  const edge = path?.extent ??
    centerY -
    radius * Math.cos(angleLimit) +
    (height * Math.cos(angleLimit) + width * Math.sin(angleLimit)) / 2;
  const points = plans[state.plan][2].map((p) => p.slice());
  const cross = state.plan === 'breakthrough' ? 0 : state.plan === 'trust' ? 6 : -1;
  if (cross >= 0 && state.revealed) {
    points[cross][0] = -0.52;
    points[cross + 1] = [0.52, points[cross][1]];
    if (state.plan === 'trust') for (const i of [0, 1, 2, 3]) points[i][1] = i % 2 ? 2.3 : 0;
  }
  if (state.revealed && state.plan === 'repair') points.forEach((p) => (p[2] = 0));
  const pitch = height * zoom + (state.plan === 'repair' ? 50 : 44),
    dx =
      state.plan === 'repair' ? Math.min(w * 0.35, 170) : Math.min(w * 0.32, width * zoom * 1.52);
  const row = edge + 18 + (height * zoom) / 2,
    depth = Math.max(...points.map((p) => p[1]));
  table.style.setProperty('--w', width + 'px');
  table.style.setProperty('--h', height + 'px');
  table.classList.toggle('stacked', stack);
  const showSlots = state.session && (!stack || state.selected.length > 0);
  table.style.height = (showSlots ? edge + 18 + (depth + 1) * pitch : edge + 12) + 'px';
  hit.style.height = edge + 5 + 'px';
  const slot = (i) =>
    pose(points[i][0] * dx, row + points[i][1] * pitch - height / 2, points[i][2] || 0, zoom);
  places.forEach((el, i) => {
    const show = showSlots && i < state.spread,
      label = legends[i];
    el.style.display = label.style.display = show ? '' : 'none';
    if (!show) return;
    el.style.setProperty('--pose', slot(i));
    el.classList.toggle('next', state.selected.length === i);
    label.style.left = w / 2 + points[i][0] * dx + 'px';
    label.style.width = (state.plan === 'repair' ? dx * 0.51 : dx) - 2 + 'px';
    if (cross >= 0 && !state.revealed && i === cross + 1) label.style.display = 'none';
    label.style.top = row + points[i][1] * pitch + (height * zoom) / 2 + 5 + 'px';
    label.textContent =
      cross >= 0 && !state.revealed && i === cross
        ? `${i + 1}/${i + 2} · ${position(state.session, i)} / ${position(state.session, i + 1)}`
        : `${i + 1} · ${position(state.session, i)}`;
  });
  leaves.forEach((el, i) => {
    const n = state.selected.indexOf(i),
      a = ((2 * i) / (leaves.length - 1) - 1) * angleLimit;
    const point = path?.points[i];
    const arc = point ? pose(point.x - w / 2, point.y - height / 2, point.angle * 180 / Math.PI, path.width / width) : pose(
      radius * Math.sin(a),
      centerY - radius * Math.cos(a) - height / 2,
      (a * 180) / Math.PI,
    );
    el.style.setProperty('--pose', n < 0 ? arc : slot(n));
  });
  updateBadge();
  if (resizing) {
    void table.offsetWidth;
    table.classList.remove('resizing');
  }
}
new ResizeObserver(() => layoutFan(true)).observe(table);
function focusLeaf(i) {
  if (hot >= 0) leaves[hot].classList.remove('hot');
  hot = i;
  if (i < 0 || lastTouch?.index !== i) {
    lastTouch = null;
    confirmTouch.hidden = true;
  }
  if (i >= 0) leaves[i].classList.add('hot');
  updateBadge();
  hit.setAttribute(
    'aria-label',
    lang === 'zh'
      ? `左右键选牌，回车抽取${i < 0 ? '' : '，第 ' + (i + 1) + ' 张'}`
      : `Arrows to browse, Enter to draw${i < 0 ? '' : ', card ' + (i + 1)}`,
  );
}
function available(i, step = 1) {
  while (state.selected.includes(i)) i = (i + step + leaves.length) % leaves.length;
  return i;
}
function target(e) {
  if (hit.disabled || !radius) return -1;
  const rect = table.getBoundingClientRect(),
    x = e.clientX - rect.left - rect.width / 2,
    y = centerY - (e.clientY - rect.top);
  if (path) return nearestCard(path, e.clientX - rect.left, e.clientY - rect.top, state.selected);
  const a = Math.atan2(x, y),
    i = Math.round(((a / angleLimit + 1) * (leaves.length - 1)) / 2);
  const nearest = Math.max(0, Math.min(leaves.length - 1, i));
  if (Math.abs(Math.hypot(x, y) - radius) > parseFloat(table.style.getPropertyValue('--h')) * 0.73)
    return -1;
  return available(nearest, nearest > leaves.length / 2 ? -1 : 1);
}
function choose(i) {
  if (!cards.length || mixing || state.revealed || i < 0) return;
  if (!state.session) {
    if (state.plan === 'triangle') return begin();
    createSession();
    renderControls();
  }
  if (state.selected.includes(i)) state.selected = state.selected.filter((n) => n !== i);
  else if (state.selected.length < state.spread) state.selected.push(i);
  focusLeaf(-1);
  if (state.spread === 1 && state.selected.length === 1) return reveal();
  renderDeck();
}
// One continuous hit area lets touch users scrub across narrow overlapping edges.
hit.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || hit.disabled) return;
  const rect = hit.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  const r=lastTouch && leaves[hot]?.getBoundingClientRect();
  const again = r && lastTouch.index===hot && (Math.hypot(x-lastTouch.x,y-lastTouch.y)<10 ||
    (e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom));
  const i = again ? hot : target(e);
  if (i < 0) return;
  touch = { x, y, again, moved:false };
  activePointer = e.pointerId;
  hit.setPointerCapture(e.pointerId);
  focusLeaf(i);
};
hit.onpointermove = (e) => {
  if (hit.disabled || (e.pointerId !== activePointer && (activePointer !== null || e.pointerType !== 'mouse'))) return;
  if(lastTouch && activePointer===null)return;
  if (touch && !touch.moved) {
    const rect = hit.getBoundingClientRect();
    if (Math.hypot(e.clientX-rect.left-touch.x,e.clientY-rect.top-touch.y) < 9) return;
    touch.moved = true;
  }
  const i = target(e);
  if (i !== hot && (i >= 0 || activePointer === null)) focusLeaf(i);
};
hit.onpointerleave = () => { if (activePointer === null && !lastTouch) focusLeaf(-1); };
hit.onpointercancel = hit.onlostpointercapture = (e) => {
  if (activePointer !== e.pointerId) return;
  activePointer = null;
  touch = null;
  focusLeaf(-1);
};
hit.onpointerup = (e) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  const press = touch;
  touch = null;
  const rect = hit.getBoundingClientRect();
  if (hit.disabled || e.clientX < rect.left - 16 || e.clientX > rect.right + 16 ||
      e.clientY < rect.top - 16 || e.clientY > rect.bottom + 16) return focusLeaf(-1);
  if (hot<0)return;
  if ((press?.again && !press.moved) || state.plan === 'triangle') return choose(hot);
  set('drawSub',tr('就是它了吗？再轻点一次，选定它。|Is this the one? Tap again to choose.'));
  lastTouch = { index:hot, x:e.clientX-rect.left, y:e.clientY-rect.top };
  confirmTouch.textContent = lang === 'zh' ? `确认抽取第 ${hot+1} 张` : `Draw card #${hot+1}`;
  confirmTouch.hidden = false;
};
hit.onclick = (e) => {
  if (e.detail === 0 && !hit.disabled && !lastTouch) choose(hot < 0 ? available(0) : hot);
};
hit.onblur = () => { if (!lastTouch && !touch) focusLeaf(-1); };
hit.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const step = ['ArrowLeft', 'End'].includes(e.key) ? -1 : 1;
  const n = leaves.length,
    start = hot < 0 || ['Home', 'End'].includes(e.key);
  focusLeaf(available(start ? (step < 0 ? n - 1 : 0) : (hot + step + n) % n, step));
};
function renderDeck() {
  const zh = lang === 'zh';
  const size = pool().length;
  if (size !== leaves.length) {
    table.replaceChildren();
    leaves.length = places.length = legends.length = 0;
    hot = -1;
    for (let i = 0; i < maxSlots; i++) {
      const label = document.createElement('span');
      label.className = 'legend';
      legends.push(label);
      table.append(label);
      const space = document.createElement('span');
      space.className = 'place';
      space.textContent = i + 1;
      space.setAttribute('aria-hidden', 'true');
      places.push(space);
      table.append(space);
    }
    table.append(hit, badge);
    pool().forEach((_, i) => {
      const el = document.createElement('button');
      el.className = 'leaf';
      el.dataset.number = String(i + 1).padStart(2, '0');
      el.disabled = true;
      el.innerHTML = `<span class="tarot-inner"><span class="face back"></span><span class="face front"></span></span>`;
      el.onclick = () => {
        const slot = state.selected.indexOf(i);
        if (slot < 0) return;
        if (state.revealed) openCard(getReading(), slot, el);
        else choose(i);
      };
      leaves.push(el);
      table.append(el);
    });
  }
  activePointer = null;
  hit.disabled =
    !cards.length ||
    (state.plan === 'triangle' && !!state.session) ||
    mixing ||
    state.revealed ||
    state.selected.length >= state.spread;
  focusLeaf(-1);
  $('reset').classList.toggle('hidden', !state.session);
  $('reveal').classList.toggle(
    'hidden',
    !state.session || state.revealed || state.selected.length !== state.spread,
  );
  table.classList.toggle('done', state.revealed);
  leaves.forEach((el, i) => {
    const n = state.selected.indexOf(i),
      picked = n >= 0;
    el.style.zIndex = picked ? String(100 + n) : String(i + 1);
    el.classList.toggle('drawn', picked);
    el.classList.toggle('turned', state.revealed && picked);
    el.classList.toggle('dealing', state.plan === 'triangle' && picked);
    el.disabled = !picked || (!state.revealed && state.plan === 'triangle');
    el.removeAttribute('aria-haspopup');
    el.setAttribute('aria-hidden', String(!picked));
    if (!picked) {
      el.removeAttribute('aria-label');
      el.querySelector('.front').replaceChildren();
      return;
    }
    el.style.setProperty('--delay', n * 160 + 'ms');
    el.setAttribute('aria-label', zh ? `放回第 ${n + 1} 张牌` : `Return card ${n + 1}`);
    if (state.revealed) {
      const p = state.session.offered[i],
        c = cards[p.id];
      const label = name(c) + orientation(p);
      el.setAttribute('aria-haspopup', 'dialog');
      el.setAttribute('aria-label', `${t().ai.detail} · ${position(state.session, n)} · ${label}`);
      el.querySelector('.front').innerHTML = faceArt(p);
    } else el.querySelector('.front').replaceChildren();
  });
  layoutFan();
  set(
    'drawSub',
    !state.session
      ? state.plan === 'triangle' ? tr('轻点牌组，自动抽取三张牌。|Tap the deck to deal three cards.')
        : state.spread === 1 ? tr('静下心来，感受塔罗牌的能量。|Feel the energy of the cards.')
        : tr('按顺序点选，抽齐后揭晓。|Pick cards in order, then reveal.')
      : mixing
        ? zh
          ? '正在洗牌…'
          : 'Shuffling…'
        : state.revealed
          ? t().revealed
          : matchMedia('(any-pointer: coarse)').matches
            ? tr('轻点预选，再点确认 · 点已抽的牌放回|Tap to preview, tap again to confirm. Tap drawn cards to return them.')
            : zh
            ? '轻点预选，再点确认 · 点下方的牌放回'
            : 'Click to preview, click again to draw. Tap a drawn card to return it.',
  );
  set(
    'spreadName',
    tr(plans[state.plan][0]) +
      ' · ' +
      (state.spread > 6
        ? tr(plans[state.plan][1])
        : plans[state.plan].slice(3).map(tr).join(' / ')),
  );
  if (state.session && !mixing && !state.revealed) {
    if (state.plan === 'triangle') set('drawSub', tr(plans.triangle[1]));
    else if (state.selected.length === state.spread)
      set('drawSub', tr('点牌放回，或揭晓牌面。|Tap a card to return it, or reveal.'));
    else if (state.plan === 'body' && state.selected.length === 3)
      set(
        'drawSub',
        tr(
          '点击剩余牌组的任意位置切牌，取切口处的建议牌。|Cut the remaining fan at any point for advice.',
        ),
      );
    else
      set(
        'drawSub',
        `${state.selected.length + 1}/${state.spread} · ${position(state.session, state.selected.length)} · ` +
          $('drawSub').textContent,
      );
  }
  if (path?.stack && !mixing && !state.revealed && state.selected.length < state.spread)
    set('drawSub', state.session ? tr('牌已洗好，跟随直觉选牌。|Ready to draw.') : tr('先洗牌，再跟随直觉选牌。|Shuffle to begin.'));
  set(
    'status',
    !state.session
      ? tr('可直接抽牌，也可以先选主题和牌阵。|Draw now or choose a topic and spread first.')
      : state.revealed
        ? t().ai.hint
        : t().ready.replace('{n}', state.selected.length).replace('{total}', state.spread),
  );
}
function createSession() {
  state.session = {
    plan: state.plan,
    id: Date.now() + '-' + rand(100000),
    topic: state.topic,
    spread: state.spread,
    question: $('question').value.trim(),
    date: new Date().toISOString(),
    offered: shuffled().map((id) => ({ id, rev: state.plan === 'yn' ? null : rand(2) === 1 })),
  };
  Cosmos.start();
  state.selected = [];
  state.revealed = false;
  state.saved = false;
}
async function begin() {
  if (!cards.length || (state.session && !state.revealed)) return;
  if (state.revealed) clearRound();
  createSession();
  const current = state.session;
  mixing = true;
  table.classList.add('mixing');
  renderControls();
  renderDeck();
  if (window.innerWidth <= 850)
    $('drawSub').scrollIntoView({
      behavior: reduceMotion.matches ? 'instant' : 'smooth',
      block: 'start',
    });
  if (!reduceMotion.matches) {
    const h = parseFloat(table.style.getPropertyValue('--h')),
      stack = path?.stack ? path.extent / 2 - h / 2 : centerY - radius - h / 2;
    const motions = leaves.map((el, i) => {
      const side = i % 2 ? 1 : -1,
        offset = i / leaves.length,
        near = pose(0, stack - offset * 5, side * 2);
      const packet = pose(side * h * 0.72, stack + side * h * 0.09, side * 13);
      const arc = el.style.getPropertyValue('--pose');
      return el.animate(
        [
          { transform: arc },
          { transform: near, offset: 0.2 },
          { transform: packet, offset: 0.36 },
          { transform: near, offset: 0.5 + offset * 0.1 },
          { transform: near, offset: 0.61 + offset * 0.2 },
          { transform: arc },
        ],
        { duration: 1620, easing: 'ease-in-out' },
      ).finished;
    });
    await Promise.allSettled(motions);
  }
  if (state.session !== current) return;
  if (state.plan === 'triangle') state.selected = [6, 13, 20];
  mixing = false;
  table.classList.remove('mixing');
  renderDeck();
}
function reset() {
  if (state.revealed && !state.saved && !confirm(t().resetConfirm)) return;
  clearRound();
  if (window.innerWidth > 850) $('question').focus();
  else $('drawTitle').scrollIntoView({block:'start'});
}
function clearRound() {
  clearTimeout(revealTimer);
  ArcanaAI.cancel();
  Cosmos.reset();
  state.session = null;
  mixing = false;
  leaves.forEach((el) => el.getAnimations().forEach((anim) => anim.cancel()));
  table.classList.remove('mixing');
  state.selected = [];
  state.revealed = false;
  state.saved = false;
  $('results').classList.add('hidden');
  set('toast', '');
  renderControls();
  renderDeck();
}
function reveal() {
  if (!state.session || state.revealed || state.selected.length !== state.spread) return;
  state.revealed = true;
  // Only the completed spread increments the anonymous daily counter.
  const now = new Date(), day = dateKey(now);
  state.session.date = now.toISOString();
  const counts = get('drawCounts', {}) || {};
  counts[day] = (Number(counts[day]) || 0) + 1;
  put('drawCounts', counts);
  state.session.drawDay = day;
  collectCards(day,now.getTime(),getReading().picks);
  Weave.capture();
  Reasoning.capture();
  Cosmos.capture();
  renderControls();
  renderDeck();
  renderResults();
  set('toast', '');
  revealTimer = setTimeout(
    () => {
      if (state.view === 'read' && !$('tour').open && !$('readingDialog').open && !$('aiCardDialog').open)
        $('results').scrollIntoView({
          behavior: reduceMotion.matches ? 'instant' : 'smooth',
          block: 'nearest',
        });
    },
    reduceMotion.matches ? 0 : 780 + 160 * (state.spread - 1),
  );
}
function save() {
  if (!state.revealed || state.saved) return;
  let entries = get('journal', []);
  const r = getReading();
  const index = entries.findIndex((e) => e.id === r.id);
  if (index === -1) entries.unshift(r);
  else entries[index] = r;
  if (put('journal', entries)) {
    state.saved = true;
    set('toast', t().saved);
    renderResults();
  } else set('toast', t().saveFail);
}

export { selectPlan, renderControls, begin, renderDeck, reset, reveal, save };
