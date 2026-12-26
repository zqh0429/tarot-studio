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

  // Camera state: zoom = 1 fits 100% of the 4:3 Grand Hall uncropped inside the viewport.
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let targetZoom = 1;
  let targetPanX = 0;
  let targetPanY = 0;
  let animFrame = 0, drawFrame = 0, hoverFrame = 0;
  let pendingHover, tooltipItem, tooltipWidth, tooltipHeight;
  let revision = 0, compositeKey = '';
  let activeZone = 'all';

  let vw = 800;
  let vh = 520;
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  const activePointers = new Map();
  let pointerDown = null;
  let pinchState = null;
  let isDragging = false;
  let suppressClick = false;

  host.innerHTML = `
    <div class="tableauZones" role="group" aria-label="${tr('区域聚焦|Focus zone')}"></div>
    <div class="tableauViewport">
      <canvas class="tableauStageCanvas"></canvas>
      <div class="tableauZoomFloat" role="group" aria-label="${tr('缩放控制|Zoom controls')}">
        <button type="button" data-zoom="out" aria-label="${tr('缩小|Zoom out')}">−</button>
        <button type="button" data-zoom="reset" class="zoomLabel">${tr('全景|Fit')}</button>
        <button type="button" data-zoom="in" aria-label="${tr('放大|Zoom in')}">+</button>
      </div>
      <div class="tableauTooltip" hidden role="status"></div>
    </div>
    <p class="tableauHint">${tr('✦ 彩色已解锁 · 悬停描边发光，点击展开卡面与详解 · 滚轮/双指可放大拖拽，双击空白处快速缩放|✦ Color = unlocked · Hover to glow, click for card details · Scroll/pinch to zoom & drag')}</p>
  `;

  const zonesEl = host.querySelector('.tableauZones');
  const viewport = host.querySelector('.tableauViewport');
  const canvas = host.querySelector('.tableauStageCanvas');
  const tooltip = host.querySelector('.tableauTooltip');
  const zoomLabelBtn = host.querySelector('.zoomLabel');
  const ctx = canvas.getContext('2d');

  // Contain at zoom = 1 so ALL 78 cards from top dome to bottom Pentacles stairs are visible uncropped!
  function baseMetrics() {
    const imgW = 1000;
    const imgH = 750;
    const base = Math.min(vw / imgW, vh / imgH);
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

  function syncZoomUI(z) {
    const isFit = z <= 1.03;
    viewport.classList.toggle('zoomed', !isFit);
    if (zoomLabelBtn) {
      const label = isFit ? tr('全景|Fit') : `${Math.round(z * 100)}%`;
      if (zoomLabelBtn.textContent !== label) zoomLabelBtn.textContent = label;
    }
    if (isFit && activeZone !== 'all') {
      activeZone = 'all';
      zonesEl.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.zone === 'all'));
      });
    }
  }

  // Pinch and drag can deliver multiple positions between paints.
  function scheduleDraw() {
    if (!drawFrame) drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      draw();
    });
  }

  function draw() {
    if (!vw || !vh) return;
    if (drawFrame) { cancelAnimationFrame(drawFrame); drawFrame = 0; }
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

    // 2) Refined hover glow highlight: ONLY redraw the single hovered figure/prop locally (60fps!)
    if (hovered && unlockedMap.has(hovered.id) && hallImg) {
      ctx.fillStyle = 'rgba(28, 16, 22, 0.12)';
      ctx.fillRect(ox, oy, drawW, drawH);

      const cx = ox + hovered.cx * s;
      const cy = oy + hovered.cy * s;
      const rx = hovered.rx * s * 1.05;
      const ry = hovered.ry * s * 1.05;

      // Soft warm golden radiance halo behind the figure
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx * 1.24, ry * 1.24);
      const aura = ctx.createRadialGradient(0, 0, 0.55, 0, 0, 1);
      aura.addColorStop(0, 'rgba(247, 206, 108, 0.52)');
      aura.addColorStop(0.7, 'rgba(244, 192, 85, 0.22)');
      aura.addColorStop(1, 'rgba(244, 192, 85, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle 1.05x lift of the crisp full-color character clipped cleanly to its contour
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      const pop = 1.05;
      const pOx = cx - hovered.cx * s * pop;
      const pOy = cy - hovered.cy * s * pop;
      ctx.drawImage(hallImg, pOx, pOy, drawW * pop, drawH * pop);
      ctx.restore();

      // Delicate luminous gilded rim
      ctx.save();
      ctx.shadowColor = 'rgba(238, 182, 72, 0.85)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(255, 247, 218, 0.8)';
      ctx.lineWidth = 1.6;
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
        syncZoomUI(zoom);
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
    const nextZ = Math.max(1, Math.min(3.2, z));
    const clamped = clampPan(nextZ, px, py);
    targetZoom = nextZ;
    targetPanX = clamped.x;
    targetPanY = clamped.y;
    syncZoomUI(nextZ);
    if (smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animateCamera();
    } else {
      cancelAnimationFrame(animFrame);
      animFrame = 0;
      if (zoom === targetZoom && panX === targetPanX && panY === targetPanY) return;
      zoom = targetZoom;
      panX = targetPanX;
      panY = targetPanY;
      scheduleDraw();
    }
  }

  function resize() {
    const rect = viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    vw = Math.round(rect.width);
    vh = Math.round(rect.height);
    // Keep the mat outside the picture and out of the exported canvas.
    const { base, imgH } = baseMetrics();
    const margin = Math.max(0, (vh - imgH * base) / 2);
    viewport.style.setProperty('--mat-height', margin + 'px');
    viewport.classList.toggle('framed', margin >= 64);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(vw * dpr), h = Math.round(vh * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    tooltipItem = null;
    const clamped = clampPan(zoom, panX, panY);
    panX = targetPanX = clamped.x;
    panY = targetPanY = clamped.y;
    scheduleDraw();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(viewport);

  function hitTest(clientX, clientY) {
    if (!hitList.length) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const { hx, hy } = screenToHall(clientX - rect.left, clientY - rect.top);
    if (hx < 0 || hx > 1000 || hy < 0 || hy > 750) return null;
    let fallbackLocked = null;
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
    if (tooltipItem !== item || tooltip.hidden) {
      tooltipItem = item;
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
      tooltipWidth = tooltip.offsetWidth;
      tooltipHeight = tooltip.offsetHeight;
    }
    const tw = tooltipWidth, th = tooltipHeight;
    const x = Math.max(10, Math.min(rect.width - tw - 10, clientX - rect.left - tw / 2));
    const y = Math.max(10, clientY - rect.top - th - 16);
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function clearHover() {
    cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    tooltipItem = pendingHover = null;
    const hadHover = Boolean(hovered);
    hovered = null;
    tooltip.hidden = true;
    canvas.style.cursor = '';
    if (hadHover) scheduleDraw();
  }

  function openCardAt(item) {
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

  function beginPinch() {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return;
    const rect = canvas.getBoundingClientRect();
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
    const midX = (pts[0].x + pts[1].x) / 2 - rect.left - vw / 2;
    const midY = (pts[0].y + pts[1].y) / 2 - rect.top - vh / 2;
    pinchState = { dist, midX, midY, zoom, panX, panY };
    pointerDown = null;
    isDragging = true;
    clearHover();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      beginPinch();
      return;
    }
    if (activePointers.size === 1) {
      pointerDown = { id: e.pointerId, x: e.clientX, y: e.clientY, panX, panY };
      isDragging = false;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchState && activePointers.size >= 2) {
      const pts = [...activePointers.values()];
      const rect = canvas.getBoundingClientRect();
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left - vw / 2;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top - vh / 2;
      const nextZoom = Math.max(1, Math.min(3.2, pinchState.zoom * (dist / pinchState.dist)));
      const ratio = nextZoom / pinchState.zoom;
      const nextPanX = midX - (pinchState.midX - pinchState.panX) * ratio;
      const nextPanY = midY - (pinchState.midY - pinchState.panY) * ratio;
      setCamera(nextZoom, nextZoom <= 1.02 ? 0 : nextPanX, nextZoom <= 1.02 ? 0 : nextPanY, false);
      return;
    }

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

    if (e.pointerType !== 'mouse') return;
    pendingHover = e;
    if (!hoverFrame) hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      const { clientX, clientY } = pendingHover;
      const hit = hitTest(clientX, clientY);
      const lit = hit && unlockedMap.has(hit.id) ? hit : null;
      canvas.style.cursor = lit ? 'pointer' : zoom > 1.03 ? 'grab' : 'default';
      if (lit !== hovered) {
        hovered = lit;
        draw();
      }
      updateTooltip(hit, clientX, clientY);
    });
  });

  function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (pinchState && activePointers.size < 2) {
      pinchState = null;
      suppressClick = true;
      isDragging = false;
      return;
    }
    if (pointerDown && e.pointerId === pointerDown.id) {
      suppressClick = isDragging;
      pointerDown = null;
      isDragging = false;
    }
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', clearHover);

  canvas.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit && unlockedMap.has(hit.id)) {
      openCardAt(hit);
    }
  });

  // Double-click non-card area to smoothly zoom in/out centered on pointer
  canvas.addEventListener('dblclick', (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit && unlockedMap.has(hit.id)) return;
    if (zoom > 1.15) {
      focusZone('all');
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left - vw / 2;
    const py = e.clientY - rect.top - vh / 2;
    const nextZoom = 2.15;
    const ratio = nextZoom / zoom;
    setCamera(nextZoom, px - (px - panX) * ratio, py - (py - panY) * ratio, true);
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!composite) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const nextZoom = Math.max(1, Math.min(3.2, zoom * factor));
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
    const targetZ = Math.min(
      3.0,
      Math.max(1.35, Math.min(vw / (z.w * base * 1.06), vh / (z.h * base * 1.08))),
    );
    const zcx = z.x + z.w / 2;
    const zcy = z.y + z.h / 2;
    const s = base * targetZ;
    setCamera(targetZ, (imgW / 2 - zcx) * s, (imgH / 2 - zcy) * s, true);
  }

  host.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.zoom;
      if (action === 'reset') return focusZone('all');
      const next = Math.max(1, Math.min(3.2, zoom * (action === 'in' ? 1.35 : 1 / 1.35)));
      setCamera(next, next <= 1.02 ? 0 : panX, next <= 1.02 ? 0 : panY, true);
    };
  });

  async function update(entries, period) {
    const current = ++revision;
    periodLabel = period || '';
    unlockedEntries = entries.filter((e) => e.first);
    unlockedMap = new Map(unlockedEntries.map((e) => [e.id, e]));
    hovered = null;
    tooltip.hidden = true;

    if (!layout || !hallImg) {
      const resources = await Promise.all([
        loadTableauLayout(),
        loadTableauImage('./art/tableau/hall-master.webp'),
      ]);
      if (current !== revision) return;
      [layout, hallImg] = resources;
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
    const key = bg + ':' + [...unlockedMap.keys()].sort().join(',');
    if (key !== compositeKey) {
      if (composite) composite.width = 0;
      composite = buildHallComposite(layout, hallImg, new Set(unlockedMap.keys()), { bg, showLocked: true });
      compositeKey = key;
    }
    resize();
    syncZoomUI(zoom);
  }

  return {
    update,
    resetView: () => focusZone('all'),
    destroy() {
      revision++;
      resizeObserver.disconnect();
      cancelAnimationFrame(animFrame);
      activePointers.clear();
      pinchState = null;
      pointerDown = null;
      clearHover();
      cancelAnimationFrame(drawFrame);
      if (composite) composite.width = 0;
      canvas.width = 0;
    },
  };
}
