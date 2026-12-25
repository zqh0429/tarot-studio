import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { cards, name } from '../tarot/catalog.js';
import { openAlbumCard } from '../tarot/reading-detail.js';
import { buildHallComposite, loadTableauImage, loadTableauLayout } from './export.js';

export function createTableauScene(host) {
  let layout = null;
  let hallImg = null;
  let composite = null;
  let hitList = [];
  let unlockedEntries = [];
  let unlockedMap = new Map();
  let periodLabel = '';
  let hovered = null;

  // Camera state: baseScale fills the viewport completely (no outer frame in live viewer!)
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let targetZoom = 1;
  let targetPanX = 0;
  let targetPanY = 0;
  let animFrame = 0;
  let activeZone = 'all';

  let vw = 800;
  let vh = 520;
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  let pointerDown = null;
  let isDragging = false;
  let suppressClick = false;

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
      <canvas class="tableauStageCanvas"></canvas>
      <div class="tableauTooltip" hidden role="status"></div>
    </div>
    <p class="tableauHint">${tr('✦ 彩色为已解锁、灰稿为未解锁 · 悬停已解锁人物描边发光，点击展开单张卡面与详解，滚轮可放大拖拽|✦ Color = unlocked, monochrome = locked · Hover unlocked figures to glow, click to inspect full card & meaning')}</p>
  `;

  const zonesEl = host.querySelector('.tableauZones');
  const viewport = host.querySelector('.tableauViewport');
  const canvas = host.querySelector('.tableauStageCanvas');
  const tooltip = host.querySelector('.tableauTooltip');
  const ctx = canvas.getContext('2d');

  // Always fill 100% of the viewport edge-to-edge (true cover) with zero borders!
  function baseMetrics() {
    const imgW = 1000;
    const imgH = 750;
    const base = Math.max(vw / imgW, vh / imgH);
    return { base, imgW, imgH };
  }

  function clampPan(z, px, py) {
    const { base, imgW, imgH } = baseMetrics();
    const drawnW = imgW * base * z;
    const drawnH = imgH * base * z;
    const maxX = Math.max(0, (drawnW - vw) / 2);
    const maxY = Math.max(0, (drawnH - vh) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, px)),
      y: Math.max(-maxY, Math.min(maxY, py)),
    };
  }

  function hallToScreen(hx, hy) {
    const { base, imgW, imgH } = baseMetrics();
    const s = base * zoom;
    return {
      x: vw / 2 + panX + (hx - imgW / 2) * s,
      y: vh / 2 + panY + (hy - imgH / 2) * s,
      s,
    };
  }

  function screenToHall(sx, sy) {
    const { base, imgW, imgH } = baseMetrics();
    const s = base * zoom;
    return {
      hx: (sx - vw / 2 - panX) / s + imgW / 2,
      hy: (sy - vh / 2 - panY) / s + imgH / 2,
    };
  }

  function draw() {
    if (!vw || !vh) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, vw, vh);
    if (!composite || !layout) {
      ctx.restore();
      return;
    }

    const { base, imgW, imgH } = baseMetrics();
    const s = base * zoom;
    const drawW = imgW * s;
    const drawH = imgH * s;
    const ox = vw / 2 + panX - drawW / 2;
    const oy = vh / 2 + panY - drawH / 2;

    // 1) Single GPU-accelerated blit of the entire pre-composited Grand Hall (~0.3ms!)
    ctx.drawImage(composite, ox, oy, drawW, drawH);

    // 2) Hover glow highlight: ONLY redraw the single hovered figure/prop locally (60fps!)
    if (hovered && unlockedMap.has(hovered.id) && hallImg) {
      // Subtle stage vignette so the hovered character pops vividly
      ctx.fillStyle = 'rgba(26, 12, 20, 0.16)';
      ctx.fillRect(ox, oy, drawW, drawH);

      const cx = ox + hovered.cx * s;
      const cy = oy + hovered.cy * s;
      const rx = hovered.rx * s * 1.08;
      const ry = hovered.ry * s * 1.08;

      // Soft luminous outer golden aura + rim glow
      ctx.save();
      ctx.shadowColor = '#f4c055';
      ctx.shadowBlur = 20;
      ctx.strokeStyle = '#fff9df';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Slight 1.06x pop-out of the crisp full-color character clipped smoothly to its contour
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      const pop = 1.06;
      const pOx = cx - hovered.cx * s * pop;
      const pOy = cy - hovered.cy * s * pop;
      ctx.drawImage(hallImg, pOx, pOy, drawW * pop, drawH * pop);
      ctx.restore();

      // Delicate inner gilded double rim ring
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 246, 210, 0.92)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function animateCamera() {
    cancelAnimationFrame(animFrame);
    const step = () => {
      const dz = targetZoom - zoom;
      const dx = targetPanX - panX;
      const dy = targetPanY - panY;
      if (Math.abs(dz) < 0.004 && Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
        zoom = targetZoom;
        panX = targetPanX;
        panY = targetPanY;
        animFrame = 0;
        draw();
        return;
      }
      zoom += dz * 0.24;
      panX += dx * 0.24;
      panY += dy * 0.24;
      draw();
      animFrame = requestAnimationFrame(step);
    };
    animFrame = requestAnimationFrame(step);
  }

  function setCamera(z, px, py, smooth = false) {
    const nextZ = Math.max(1, Math.min(2.8, z));
    const clamped = clampPan(nextZ, px, py);
    targetZoom = nextZ;
    targetPanX = clamped.x;
    targetPanY = clamped.y;
    viewport.classList.toggle('zoomed', nextZ > 1.02);
    if (smooth) {
      animateCamera();
    } else {
      cancelAnimationFrame(animFrame);
      animFrame = 0;
      zoom = targetZoom;
      panX = targetPanX;
      panY = targetPanY;
      draw();
    }
  }

  function resize() {
    const rect = viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    vw = Math.round(rect.width);
    vh = Math.round(rect.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    const clamped = clampPan(zoom, panX, panY);
    panX = targetPanX = clamped.x;
    panY = targetPanY = clamped.y;
    draw();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(viewport);

  function hitTest(clientX, clientY) {
    if (!hitList.length) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const { hx, hy } = screenToHall(clientX - rect.left, clientY - rect.top);
    let fallbackLocked = null;
    // Prefer unlocked items when ellipses slightly touch so clickable figures are effortless to hit
    for (const item of hitList) {
      const nx = (hx - item.cx) / (item.rx * 1.06);
      const ny = (hy - item.cy) / (item.ry * 1.06);
      if (nx * nx + ny * ny <= 1) {
        if (unlockedMap.has(item.id)) return item;
        if (!fallbackLocked) fallbackLocked = item;
      }
    }
    return fallbackLocked;
  }

  function updateTooltip(item, clientX, clientY) {
    if (!item) {
      tooltip.hidden = true;
      return;
    }
    const rect = viewport.getBoundingClientRect();
    const entry = unlockedMap.get(item.id);
    const card = cards[item.id];
    if (entry) {
      const when = entry.first?.day ? entry.first.day.slice(5).replace('-', '/') : '';
      tooltip.className = 'tableauTooltip lit';
      tooltip.innerHTML = `<strong>${card.num ? esc(card.num) + ' · ' : ''}${esc(name(card))}</strong><small>✦ ${esc(when)} · ${tr('点击查看卡面与详解|Click for card details')}</small>`;
    } else {
      tooltip.className = 'tableauTooltip unlit';
      tooltip.innerHTML = `<span class="ttLock">?? · ${tr('尚未解锁|Locked')}</span>`;
    }
    tooltip.hidden = false;
    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;
    const x = Math.max(10, Math.min(rect.width - tw - 10, clientX - rect.left - tw / 2));
    const y = Math.max(10, clientY - rect.top - th - 16);
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function clearHover() {
    const hadHover = Boolean(hovered);
    hovered = null;
    tooltip.hidden = true;
    canvas.style.cursor = '';
    if (hadHover) draw();
  }

  function openCardAt(item, clientX, clientY) {
    if (!item || !unlockedMap.has(item.id)) return;
    const idx = unlockedEntries.findIndex((entry) => entry.id === item.id);
    if (idx < 0) return;
    const rect = canvas.getBoundingClientRect();
    const pt = hallToScreen(item.cx, item.cy);
    const w = Math.max(44, item.rx * pt.s * 1.6);
    const h = Math.max(68, item.ry * pt.s * 1.8);
    const originRect = {
      left: rect.left + pt.x - w / 2,
      top: rect.top + pt.y - h / 2,
      width: w,
      height: h,
    };
    openAlbumCard(unlockedEntries, idx, { originRect, period: periodLabel });
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pointerDown = { id: e.pointerId, x: e.clientX, y: e.clientY, panX, panY };
    isDragging = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointerDown && e.pointerId === pointerDown.id) {
      const dx = e.clientX - pointerDown.x;
      const dy = e.clientY - pointerDown.y;
      if (!isDragging && Math.hypot(dx, dy) > 7) {
        isDragging = true;
        clearHover();
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {}
      }
      if (isDragging) {
        setCamera(zoom, pointerDown.panX + dx, pointerDown.panY + dy, false);
        return;
      }
    }
    const hit = hitTest(e.clientX, e.clientY);
    const isLit = Boolean(hit && unlockedMap.has(hit.id));
    canvas.style.cursor = isLit ? 'pointer' : zoom > 1.02 ? 'grab' : 'default';
    if (hit !== hovered) {
      hovered = isLit ? hit : null;
      draw();
    }
    updateTooltip(hit, e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDown || e.pointerId !== pointerDown.id) return;
    suppressClick = isDragging;
    pointerDown = null;
    isDragging = false;
  });

  canvas.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit && unlockedMap.has(hit.id)) {
      openCardAt(hit, e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('pointercancel', () => {
    pointerDown = null;
    isDragging = false;
  });
  canvas.addEventListener('pointerleave', clearHover);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!composite) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const nextZoom = Math.max(1, Math.min(2.8, zoom * factor));
      if (nextZoom === zoom) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left - vw / 2;
      const py = e.clientY - rect.top - vh / 2;
      const ratio = nextZoom / zoom;
      const nextPanX = px - (px - panX) * ratio;
      const nextPanY = py - (py - panY) * ratio;
      setCamera(nextZoom, nextZoom <= 1.02 ? 0 : nextPanX, nextZoom <= 1.02 ? 0 : nextPanY, false);
    },
    { passive: false },
  );

  function focusZone(zoneId) {
    if (!layout) return;
    activeZone = zoneId;
    zonesEl.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.zone === zoneId));
    });
    if (zoneId === 'all') {
      setCamera(1, 0, 0, true);
      return;
    }
    const z = layout.zones.find((item) => item.id === zoneId);
    if (!z || !vw || !vh) return;
    const { base, imgW, imgH } = baseMetrics();
    const targetZ = Math.min(2.5, Math.max(1.45, Math.min(vw / (z.w * base * 1.08), vh / (z.h * base * 1.1))));
    const zcx = z.x + z.w / 2;
    const zcy = z.y + z.h / 2;
    const s = base * targetZ;
    setCamera(targetZ, (imgW / 2 - zcx) * s, (imgH / 2 - zcy) * s, true);
  }

  host.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.zoom;
      if (action === 'reset') return focusZone('all');
      const next = Math.max(1, Math.min(2.8, zoom * (action === 'in' ? 1.35 : 1 / 1.35)));
      setCamera(next, next <= 1.02 ? 0 : panX, next <= 1.02 ? 0 : panY, true);
    };
  });

  async function update(entries, period) {
    periodLabel = period || '';
    unlockedEntries = entries.filter((e) => e.first);
    unlockedMap = new Map(unlockedEntries.map((e) => [e.id, e]));
    hovered = null;
    tooltip.hidden = true;

    if (!layout || !hallImg) {
      [layout, hallImg] = await Promise.all([
        loadTableauLayout(),
        loadTableauImage('./art/tableau/hall-master.webp'),
      ]);
      // Sort descending by z so front props hit first
      hitList = [...layout.cards].sort((a, b) => (b.z || 0) - (a.z || 0));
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

    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f5e2dc';
    composite = buildHallComposite(layout, hallImg, new Set(unlockedMap.keys()), { bg, showLocked: true });
    resize();
    draw();
  }

  return {
    update,
    resetView: () => focusZone('all'),
    destroy() {
      cancelAnimationFrame(animFrame);
      clearHover();
    },
  };
}
