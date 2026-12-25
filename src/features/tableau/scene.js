import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { cards, name } from '../tarot/catalog.js';
import { openAlbumCard } from '../tarot/reading-detail.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let layoutPromise = null;

export function loadTableauLayout() {
  return (layoutPromise ??= fetch('./data/tableau-layout.json', { credentials: 'omit' }).then((r) => {
    if (!r.ok) throw Error('tableau-layout');
    return r.json();
  }));
}

function activeTone() {
  const t = document.documentElement.dataset.tone;
  return t === 'blue' || t === 'sand' ? t : 'rose';
}

export function createTableauScene(host) {
  let layout = null;
  let albumEntries = [];
  let unlockedEntries = [];
  let unlockedMap = new Map();
  let periodLabel = '';
  let tone = activeTone();
  let hoveredId = null;

  // Pan & zoom state (1.0 = full hall view)
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let activeZone = 'all';
  let drag = null;
  let didDrag = false;

  host.innerHTML = `
    <div class="tableauControls">
      <div class="tableauZones" role="group" aria-label="${tr('区域聚焦|Focus zone')}"></div>
      <div class="tableauZoom">
        <button type="button" class="ghost" data-zoom="out" aria-label="${tr('缩小|Zoom out')}">−</button>
        <button type="button" class="ghost" data-zoom="reset">${tr('全景|Fit')}</button>
        <button type="button" class="ghost" data-zoom="in" aria-label="${tr('放大|Zoom in')}">+</button>
      </div>
    </div>
    <div class="tableauViewport">
      <div class="tableauCanvasWrap">
        <div class="tableauHallLayer"></div>
        <img class="tableauFrameImg" alt="" aria-hidden="true" draggable="false" />
      </div>
      <div class="tableauTooltip" hidden role="status"></div>
    </div>
    <p class="tableauHint">${tr('✦ 彩色为已解锁、灰稿为未解锁 · 悬停已解锁人物发光，点击展开完整卡面与牌义，滚轮或双指可缩放细看|✦ Color = unlocked, monochrome = locked · Hover unlocked figures to glow, click to inspect full card & meaning')}</p>
  `;

  const zonesEl = host.querySelector('.tableauZones');
  const viewport = host.querySelector('.tableauViewport');
  const canvasWrap = host.querySelector('.tableauCanvasWrap');
  const hallLayer = host.querySelector('.tableauHallLayer');
  const frameImg = host.querySelector('.tableauFrameImg');
  const tooltip = host.querySelector('.tableauTooltip');

  function clampTransform() {
    const maxPanX = ((scale - 1) * viewport.clientWidth) / 2;
    const maxPanY = ((scale - 1) * viewport.clientHeight) / 2;
    tx = Math.max(-maxPanX, Math.min(maxPanX, tx));
    ty = Math.max(-maxPanY, Math.min(maxPanY, ty));
  }

  function applyTransform(animate = false) {
    clampTransform();
    canvasWrap.classList.toggle('smooth', animate);
    canvasWrap.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    viewport.classList.toggle('zoomed', scale > 1.03);
  }

  function focusZone(zoneId) {
    if (!layout) return;
    activeZone = zoneId;
    zonesEl.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.zone === zoneId));
    });
    if (zoneId === 'all') {
      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform(true);
      return;
    }
    const z = layout.zones.find((item) => item.id === zoneId);
    if (!z) return;
    const win = layout.window;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    if (!vw || !vh) return;
    // Map zone center from hall viewBox (0..1000, 0..750) into outer frame space (0..1, 0..1)
    const cxNorm = win.left + ((z.x + z.w / 2) / layout.viewBox.w) * win.width;
    const cyNorm = win.top + ((z.y + z.h / 2) / layout.viewBox.h) * win.height;
    const targetScale = Math.min(
      2.4,
      Math.max(1.45, Math.min(layout.viewBox.w / (z.w * 1.12), layout.viewBox.h / (z.h * 1.15))),
    );
    scale = targetScale;
    tx = (0.5 - cxNorm) * vw * scale;
    ty = (0.5 - cyNorm) * vh * scale;
    applyTransform(true);
  }

  host.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.zoom;
      if (action === 'reset') return focusZone('all');
      scale = Math.max(1, Math.min(2.6, scale * (action === 'in' ? 1.32 : 1 / 1.32)));
      if (scale <= 1.02) {
        scale = 1;
        tx = 0;
        ty = 0;
      }
      applyTransform(true);
    };
  });

  viewport.addEventListener(
    'wheel',
    (e) => {
      if (!layout) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
      const nextScale = Math.max(1, Math.min(2.6, scale * factor));
      if (nextScale === scale) return;
      const rect = viewport.getBoundingClientRect();
      const px = e.clientX - rect.left - rect.width / 2;
      const py = e.clientY - rect.top - rect.height / 2;
      const ratio = nextScale / scale;
      tx = px - (px - tx) * ratio;
      ty = py - (py - ty) * ratio;
      scale = nextScale;
      if (scale <= 1.02) {
        scale = 1;
        tx = 0;
        ty = 0;
      }
      applyTransform(false);
    },
    { passive: false },
  );

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || scale <= 1.02) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx, ty };
    didDrag = false;
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) didDrag = true;
    tx = drag.tx + dx;
    ty = drag.ty + dy;
    applyTransform(false);
  });
  const endDrag = (e) => {
    if (drag && e.pointerId === drag.id) {
      drag = null;
      setTimeout(() => {
        didDrag = false;
      }, 40);
    }
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  function positionTooltip(clientX, clientY, html, isLit) {
    const rect = viewport.getBoundingClientRect();
    tooltip.innerHTML = html;
    tooltip.className = `tableauTooltip ${isLit ? 'lit' : 'unlit'}`;
    tooltip.hidden = false;
    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;
    const x = Math.max(10, Math.min(rect.width - tw - 10, clientX - rect.left - tw / 2));
    const y = Math.max(10, clientY - rect.top - th - 16);
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function clearHover() {
    hoveredId = null;
    tooltip.hidden = true;
    const pop = hallLayer.querySelector('.tableauHoverLayer');
    if (pop) pop.replaceChildren();
    hallLayer.classList.remove('hasHover');
  }

  function showHover(item, clientX, clientY) {
    const entry = unlockedMap.get(item.id);
    const card = cards[item.id];
    if (!entry) {
      clearHover();
      positionTooltip(
        clientX,
        clientY,
        `<span class="ttLock">?? · ${tr('尚未解锁|Locked')}</span>`,
        false,
      );
      return;
    }
    const when = entry.first?.day ? entry.first.day.slice(5).replace('-', '/') : '';
    positionTooltip(
      clientX,
      clientY,
      `<strong>${card.num ? esc(card.num) + ' · ' : ''}${esc(name(card))}</strong><small>✦ ${esc(when)} · ${tr('点击看卡面详解|Click for details')}</small>`,
      true,
    );
    if (hoveredId === item.id) return;
    hoveredId = item.id;
    hallLayer.classList.add('hasHover');

    const pop = hallLayer.querySelector('.tableauHoverLayer');
    if (!pop) return;
    pop.replaceChildren();

    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'tableauHoverPop');
    g.style.transformOrigin = `${item.cx}px ${item.cy}px`;

    // Glowing clipped figure cutout from full-color master painting
    const imgWrap = document.createElementNS(SVG_NS, 'g');
    imgWrap.setAttribute('filter', 'url(#tableauRimGlow)');
    const img = document.createElementNS(SVG_NS, 'image');
    img.setAttribute('href', './art/tableau/hall-master.webp');
    img.setAttribute('width', String(layout.viewBox.w));
    img.setAttribute('height', String(layout.viewBox.h));
    img.setAttribute('clip-path', `url(#tclip-${item.id})`);
    imgWrap.append(img);

    // Subtle luminous golden Mucha contour ring around figure
    const ring = document.createElementNS(SVG_NS, 'ellipse');
    ring.setAttribute('class', 'tableauGlowRing');
    ring.setAttribute('cx', String(item.cx));
    ring.setAttribute('cy', String(item.cy));
    ring.setAttribute('rx', String(item.rx));
    ring.setAttribute('ry', String(item.ry));

    g.append(imgWrap, ring);
    pop.append(g);
  }

  function renderSVG() {
    if (!layout) return;
    const win = layout.window;
    Object.assign(hallLayer.style, {
      left: (win.left * 100).toFixed(2) + '%',
      top: (win.top * 100).toFixed(2) + '%',
      width: (win.width * 100).toFixed(2) + '%',
      height: (win.height * 100).toFixed(2) + '%',
    });

    const sorted = [...layout.cards].sort((a, b) => (a.z || 0) - (b.z || 0));
    const maskEllipses = sorted
      .filter((item) => unlockedMap.has(item.id))
      .map(
        (item) =>
          `<ellipse cx="${item.cx}" cy="${item.cy}" rx="${(item.rx * 1.06).toFixed(1)}" ry="${(item.ry * 1.06).toFixed(1)}" fill="#fff"/>`,
      )
      .join('');
    const clipDefs = sorted
      .map(
        (item) =>
          `<clipPath id="tclip-${item.id}"><ellipse cx="${item.cx}" cy="${item.cy}" rx="${item.rx}" ry="${item.ry}"/></clipPath>`,
      )
      .join('');
    const hitNodes = sorted
      .map((item) => {
        const lit = unlockedMap.has(item.id);
        const card = cards[item.id];
        const label = lit
          ? `${card.num ? card.num + ' · ' : ''}${name(card)}`
          : tr('未解锁卡牌|Locked card');
        return `<ellipse class="tableauHit ${lit ? 'lit' : 'unlit'}" data-id="${item.id}" cx="${item.cx}" cy="${item.cy}" rx="${item.rx}" ry="${item.ry}" ${
          lit ? `tabindex="0" role="button" aria-label="${esc(label)}"` : 'aria-hidden="true"'
        }/>`;
      })
      .join('');

    hallLayer.innerHTML = `<svg class="tableauSvg" viewBox="0 0 ${layout.viewBox.w} ${layout.viewBox.h}" preserveAspectRatio="none">
      <defs>
        <filter id="tableauGray">
          <feColorMatrix type="saturate" values="0.06"/>
          <feComponentTransfer>
            <feFuncR type="linear" slope="0.88" intercept="0.1"/>
            <feFuncG type="linear" slope="0.86" intercept="0.1"/>
            <feFuncB type="linear" slope="0.83" intercept="0.1"/>
          </feComponentTransfer>
        </filter>
        <filter id="tableauFeather" x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="5.5"/>
        </filter>
        <filter id="tableauRimGlow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.5" flood-color="#fff8d6" flood-opacity="0.95"/>
          <feDropShadow dx="0" dy="0" stdDeviation="9" flood-color="#d89d3e" flood-opacity="0.9"/>
        </filter>
        <mask id="tableauLitMask">
          <rect width="${layout.viewBox.w}" height="${layout.viewBox.h}" fill="#000"/>
          <g filter="url(#tableauFeather)">${maskEllipses}</g>
        </mask>
        ${clipDefs}
      </defs>
      <image class="tableauGrayBase" href="./art/tableau/hall-master.webp" width="${layout.viewBox.w}" height="${layout.viewBox.h}" filter="url(#tableauGray)" opacity="0.62"/>
      <image class="tableauColorLit" href="./art/tableau/hall-master.webp" width="${layout.viewBox.w}" height="${layout.viewBox.h}" mask="url(#tableauLitMask)"/>
      <g class="tableauHoverLayer" pointer-events="none"></g>
      <g class="tableauHits">${hitNodes}</g>
    </svg>`;

    const byId = new Map(layout.cards.map((c) => [c.id, c]));
    hallLayer.querySelectorAll('.tableauHit').forEach((el) => {
      const item = byId.get(Number(el.dataset.id));
      el.addEventListener('pointerenter', (e) => {
        if (!drag) showHover(item, e.clientX, e.clientY);
      });
      el.addEventListener('pointermove', (e) => {
        if (!drag) showHover(item, e.clientX, e.clientY);
      });
      el.addEventListener('pointerleave', clearHover);
      el.addEventListener('focus', () => {
        const rect = el.getBoundingClientRect();
        showHover(item, rect.left + rect.width / 2, rect.top + rect.height / 2);
      });
      el.addEventListener('blur', clearHover);
      const activate = () => {
        if (didDrag || !unlockedMap.has(item.id)) return;
        const idx = unlockedEntries.findIndex((entry) => entry.id === item.id);
        if (idx < 0) return;
        const rect = el.getBoundingClientRect();
        openAlbumCard(unlockedEntries, idx, { originRect: rect, period: periodLabel });
      };
      el.addEventListener('click', activate);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  function setTheme(nextTone = activeTone()) {
    tone = nextTone === 'blue' || nextTone === 'sand' ? nextTone : 'rose';
    frameImg.src = `./art/tableau/frame-${tone}.webp`;
    host.dataset.tone = tone;
  }

  async function update(entries, period) {
    albumEntries = entries;
    periodLabel = period || '';
    unlockedEntries = entries.filter((e) => e.first);
    unlockedMap = new Map(unlockedEntries.map((e) => [e.id, e]));
    setTheme(activeTone());
    if (!layout) {
      layout = await loadTableauLayout();
      zonesEl.innerHTML = layout.zones
        .map(
          (z) =>
            `<button type="button" class="ghost" data-zone="${z.id}" aria-pressed="${z.id === activeZone}">${esc(tr(z.label))}</button>`,
        )
        .join('');
      zonesEl.querySelectorAll('button').forEach((b) => {
        b.onclick = () => focusZone(b.dataset.zone);
      });
    }
    clearHover();
    renderSVG();
    applyTransform(false);
  }

  return {
    update,
    setTheme,
    resetView: () => focusZone('all'),
    getTone: () => tone,
    destroy: clearHover,
  };
}
