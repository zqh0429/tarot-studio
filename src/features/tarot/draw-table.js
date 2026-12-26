import { fanCrown, watchArtwork } from '../illumination.js';
import { fanLayer } from '../fan-order.js';
import { fanAngle, fanIndex } from '../card-path.js';
import { reduceMotion } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { cards, name } from './catalog.js';
import { faceArt } from './decks.js';
import { orientation, pool, position } from './rules.js';
import { maxSlots, plans, triangleDeal } from './spreads.js';

const slotLabel = (state,i) => state.duet ? tr(state.duet[3+i]) : position(state.session,i);

function pose(x, y, angle = 0, scale = 1) {
  return `translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})`;
}
function makeLeaf() {
  const el = document.createElement('button');
  el.className = 'leaf';
  el.disabled = true;
  el.innerHTML = `<span class="tarot-inner"><span class="face back"></span><span class="face front"></span></span>`;
  return el;
}

function dimensions(table, state) {
  const w = table.clientWidth;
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
  table.style.setProperty('--w', width + 'px');
  table.style.setProperty('--h', height + 'px');
  return { w, width, height, zoom };
}

function layoutSpread(table, state, size, edge, legends, places = []) {
  const { w, width, height, zoom } = size;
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
  const showSlots = state.session && state.selected.length > 0;
  table.style.height = (showSlots ? edge + 18 + (depth + 1) * pitch : edge + 12) + 'px';
  const slot = (i) =>
    pose(points[i][0] * dx, row + points[i][1] * pitch - height / 2, points[i][2] || 0, zoom);
  legends.forEach((label, i) => {
    const show = showSlots && i < state.spread;
    label.style.display = show ? '' : 'none';
    const place = places[i];
    if (place) {
      place.style.display = label.style.display;
      place.classList.toggle('next', state.selected.length === i);
      if (show) place.style.setProperty('--pose', slot(i));
    }
    if (!show) return;
    label.style.left = w / 2 + points[i][0] * dx + 'px';
    label.style.width = (state.plan === 'repair' ? dx * 0.51 : dx) - 2 + 'px';
    if (cross >= 0 && !state.revealed && i === cross + 1) label.style.display = 'none';
    label.style.top = row + points[i][1] * pitch + (height * zoom) / 2 + 5 + 'px';
    label.textContent =
      cross >= 0 && !state.revealed && i === cross
        ? `${i + 1}/${i + 2} · ${position(state.session, i)} / ${position(state.session, i + 1)}`
        : `${i + 1} · ${slotLabel(state, i)}`;
  });
  return slot;
}

export function showSpread(table, plan, picks, animate = false, duet = null) {
  const selected = plans[plan][2].map((_,i) => i);
  const state = { plan, duet, spread: selected.length, selected, session: { plan }, revealed: !!picks };
  const legends = selected.map(() => {
    const label = document.createElement('span');
    label.className = 'legend';
    table.append(label);
    return label;
  });
  const leaves = selected.map(i => {
    const el = makeLeaf();
    el.classList.add('drawn');
    el.style.setProperty('--delay', i * 160 + 'ms');
    el.setAttribute('aria-hidden','true');
    if (picks) el.querySelector('.front').innerHTML = faceArt(picks[i]);
    table.append(el);
    return el;
  });
  function layout() {
    if (!table.clientWidth) return;
    const slot = layoutSpread(table, state, dimensions(table, state), 0, legends);
    leaves.forEach((el,i) => el.style.setProperty('--pose', slot(i)));
  }
  layout();
  if (picks) {
    if (animate && !reduceMotion.matches) {
      void table.offsetWidth;
      leaves.forEach(el => el.querySelector('.tarot-inner').addEventListener('transitionend', () => {
        el.style.transitionDelay = '0s';
      }, { once: true }));
    } else table.classList.add('instant');
    leaves.forEach(el => el.classList.add('turned'));
  }
  const observer = new ResizeObserver(layout);
  observer.observe(table);
  return () => observer.disconnect();
}

export function createDrawTable(root, state, { begin, createSession, reveal, openCard, onPick, onEmpty, onShuffle, initialHint, readyHint }) {
  const table = root.querySelector('.deck');
  const crown = fanCrown();
  const stopWatching = watchArtwork(crown);
  const $ = key => root.querySelector('.' + key);
  const set = (key, value) => { $(key).textContent = value; };
  const pile=document.createElement('button');
  pile.className='miniPile';
  pile.onclick=begin;
  const leaves = [],
    places = [],
    legends = [];
  let mixing = false,
    hot = -1,
    radius = 0,
    centerY = 0,
    angleLimit = 0;
  let activePointer = null;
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
  function layoutFan(resizing = false) {
    const w = table.clientWidth;
    if (!w || !leaves.length) return;
    if (resizing) table.classList.add('resizing');
    const size = dimensions(table, state);
    const { width, height } = size;
    angleLimit = 0.78;
    radius = (w * 0.49 - width * 0.97) / Math.sin(angleLimit);
    centerY = radius + height * 0.91;
    const edge =
      centerY -
      radius * Math.cos(angleLimit) +
      (height * Math.cos(angleLimit) + width * Math.sin(angleLimit)) / 2;
    const slot = layoutSpread(table, state, size, edge + (state.selected.length ? 0 : 36), legends, places);
    hit.style.height = edge + 5 + 'px';
    pile.hidden=mixing || state.selected.length>0;
    pile.style.top=(edge-25)+'px';
    pile.title=tr('轻点牌堆重新洗牌|Tap the pile to shuffle');
    pile.setAttribute('aria-label',pile.title);
    leaves.forEach((el, i) => {
      const n = state.selected.indexOf(i),
        a = fanAngle(i,leaves.length,angleLimit);
      const arc = pose(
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
  let resizeFrame,lastWidth;
  const observer = new ResizeObserver(([entry]) => {
    const width=entry.contentRect.width;
    if(width===lastWidth)return;
    lastWidth=width;
    if(!width)return;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => layoutFan(true));
  });
  observer.observe(table);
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
    const nearest = fanIndex(Math.atan2(x,y), leaves.length, angleLimit);
    if (Math.abs(Math.hypot(x, y) - radius) > parseFloat(table.style.getPropertyValue('--h')) * 0.73)
      return -1;
    return available(nearest, nearest > leaves.length / 2 ? -1 : 1);
  }
  function choose(i) {
    if (!cards.length || mixing || state.revealed || i < 0) return;
    if (!state.session) {
      if (state.plan === 'triangle' && !reveal) return begin();
      createSession();
      if (state.plan === 'triangle') {
        state.selected = [...triangleDeal];
        state.selected.forEach((idx) => onPick?.(idx));
        focusLeaf(-1);
        renderDeck();
        return;
      }
    }
    if (state.selected.includes(i)) {
      state.selected = state.selected.filter((n) => n !== i);
      if (!state.selected.length) onEmpty?.();
    } else if (state.selected.length < state.spread) {
      state.selected.push(i);
      onPick?.(i);
    }
    focusLeaf(-1);
    if (reveal && state.spread === 1 && state.selected.length === 1) return reveal();
    renderDeck();
  }
  // One continuous hit area lets touch users scrub across narrow overlapping edges.
  hit.onpointerdown = (e) => {
    clearMove();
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
  let moveFrame,latestMove;
  function clearMove(){
    cancelAnimationFrame(moveFrame);
    moveFrame=0;latestMove=null;
  }
  hit.onpointermove = (e) => {
    latestMove=e;
    if(!moveFrame)moveFrame=requestAnimationFrame(()=>{
      moveFrame=0;
      handleMove(latestMove);
      latestMove=null;
    });
  };
  function handleMove(e){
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
  hit.onpointerleave = () => { if (activePointer === null) {clearMove();if(!lastTouch)focusLeaf(-1)} };
  hit.onpointercancel = hit.onlostpointercapture = (e) => {
    if (activePointer !== e.pointerId) return;
    clearMove();
    activePointer = null;
    touch = null;
    focusLeaf(-1);
  };
  hit.onpointerup = (e) => {
    if (e.pointerId !== activePointer) return;
    if(latestMove)handleMove(latestMove);
    clearMove();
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
    clearMove();
    const zh = lang === 'zh';
    const size = pool(state.plan).length;
    if (size !== leaves.length) {
      table.replaceChildren(crown);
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
      table.append(hit, badge, pile);
      pool(state.plan).forEach((_, i) => {
        const el = makeLeaf();
        // Animate a representative packet while keeping every card selectable at rest.
        if(size>40 && i%3 && i!==size-1)el.classList.add('packetGap');
        el.dataset.number = String(i + 1).padStart(2, '0');
        el.onclick = () => {
          const slot = state.selected.indexOf(i);
          if (slot < 0) return;
          if (state.revealed) openCard(slot, el);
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
    $('shuffle').disabled=mixing || !cards.length;
    if (initialHint) $('reset').disabled=mixing || state.selected.length===0;
    $('reveal').classList.toggle(
      'hidden',
      !state.session || state.revealed || state.selected.length !== state.spread,
    );
    table.classList.toggle('done', state.revealed);
    leaves.forEach((el, i) => {
      const n = state.selected.indexOf(i),
        picked = n >= 0;
      if(!picked && el.hasAttribute('aria-hidden') && !el.classList.contains('drawn'))return;
      el.style.zIndex = fanLayer(i, picked ? n : -1);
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
      mixing
        ? zh
          ? '正在洗牌…'
          : 'Shuffling…'
        : !state.session
          ? state.plan === 'triangle' ? tr('轻点牌组，自动抽取三张牌。|Tap the deck to deal three cards.')
            : state.spread === 1 ? tr('静下心来，感受塔罗牌的能量。|Feel the energy of the cards.')
            : tr('按顺序点选，抽齐后揭晓。|Pick cards in order, then reveal.')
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
      tr((state.duet || plans[state.plan])[0]) +
        ' · ' +
        (state.spread > 6
          ? tr(plans[state.plan][1])
          : (state.duet || plans[state.plan]).slice(3).map(tr).join(' / ')),
    );
    if (state.session && !mixing && !state.revealed) {
      if (state.plan === 'triangle') set('drawSub', tr(plans.triangle[1]));
      else if (state.selected.length === state.spread)
        set('drawSub', readyHint?.() || tr('点牌放回，或揭晓牌面。|Tap a card to return it, or reveal.'));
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
          `${state.selected.length + 1}/${state.spread} · ${slotLabel(state, state.selected.length)} · ` +
            $('drawSub').textContent,
        );
    }
    set(
      'status',
      !state.session
        ? initialHint?.() || tr('可直接抽牌，也可以先选主题和牌阵。|Draw now or choose a topic and spread first.')
        : state.revealed
          ? t().ai.hint
          : t().ready.replace('{n}', state.selected.length).replace('{total}', state.spread),
    );
  }
  async function shuffle() {
    const current = state.session;
    mixing = true;
    table.classList.add('mixing');
    onShuffle?.();
    renderDeck();
    if (window.innerWidth <= 850)
      $('drawSub').scrollIntoView({
        behavior: reduceMotion.matches ? 'instant' : 'smooth',
        block: 'start',
      });
    if (!reduceMotion.matches) {
      const h = parseFloat(table.style.getPropertyValue('--h')),
        stack = centerY - radius - h / 2;
      const motions = leaves.flatMap((el, i) => {
        if(el.classList.contains('packetGap'))return [];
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
          { duration: 700, easing: 'ease-in-out' },
        ).finished;
      });
      await Promise.allSettled(motions);
    }
    if (state.session !== current) return;
    if (state.session && state.plan === 'triangle') state.selected = [...triangleDeal];
    mixing = false;
    table.classList.remove('mixing');
    renderDeck();
  }
  function cancel() {
    mixing = false;
    leaves.forEach((el) => el.getAnimations().forEach((anim) => anim.cancel()));
    table.classList.remove('mixing');
  }
  function destroy() {
    stopWatching();
    clearMove();
    observer.disconnect();
    cancelAnimationFrame(resizeFrame);
    state.session = null;
    cancel();
  }
  return { renderDeck, shuffle, cancel, destroy, get mixing() { return mixing; } };
}
