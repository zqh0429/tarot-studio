// 2D Canvas 3D-illusion burning paper reveal for Daily Tarot.
// Keeps the underlying message and exported poster untouched; animates only while burning.

function makeNoise(cols, rows, seed) {
  const rand = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const sample = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = rand(xi, yi), b = rand(xi + 1, yi);
    const c = rand(xi, yi + 1), d = rand(xi + 1, yi + 1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
  const out = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v =
        sample(x * 0.14, y * 0.14) * 0.52 +
        sample(x * 0.32 + 11.3, y * 0.32 + 5.7) * 0.31 +
        sample(x * 0.68 + 23.1, y * 0.68 + 17.9) * 0.17;
      out[y * cols + x] = v;
    }
  }
  return out;
}

function parseColor(raw, fallback) {
  const hex = (raw || fallback).trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) return [245, 226, 220];
  let s = m[1];
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

function mixRGB(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

export function coverMessage(box, label, onOpen) {
  const padL = 24, padR = 24, padT = 46, padB = 22;
  const canvas = document.createElement('canvas');
  canvas.className = 'burnCanvas';
  canvas.setAttribute('aria-hidden', 'true');
  box.append(canvas);
  const ctx = canvas.getContext('2d');

  // Offscreen surfaces: textured paper slip, masked slip composite, and low-res field layers.
  const paperCanvas = document.createElement('canvas');
  const paperCtx = paperCanvas.getContext('2d');
  const workCanvas = document.createElement('canvas');
  const workCtx = workCanvas.getContext('2d');
  const alphaCanvas = document.createElement('canvas');
  const alphaCtx = alphaCanvas.getContext('2d');
  const rimCanvas = document.createElement('canvas');
  const rimCtx = rimCanvas.getContext('2d');

  const mobile = matchMedia('(pointer: coarse)').matches;
  const interval = 1000 / (mobile ? 30 : 60) - 1;
  const seed = Math.random() * 100;
  let w = 0, h = 0, dpr = 1;
  let cols = 0, rows = 0;
  let field = null, nextField = null, noise = null;
  let alphaImg = null, rimImg = null;
  let flames = [], sparks = [], ashes = [], smokes = [];
  let running = false, ignited = false, finished = false, notified = false, disposed = false;
  let raf = 0, lastTs = 0, elapsed = 0, burnBoost = 1, lastPtr = null;

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function buildPaper() {
    paperCanvas.width = Math.max(1, Math.round(w * dpr));
    paperCanvas.height = Math.max(1, Math.round(h * dpr));
    workCanvas.width = paperCanvas.width;
    workCanvas.height = paperCanvas.height;

    const pctx = paperCtx;
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, w, h);

    const style = getComputedStyle(box);
    const inkRGB = parseColor(style.getPropertyValue('--back-ink'), '#693047');
    const goldRGB = parseColor(style.getPropertyValue('--gold'), '#852e49');
    const foilRGB = parseColor(style.getPropertyValue('--foil'), '#efcaae');
    const panelRGB = parseColor(style.getPropertyValue('--panel'), '#fff7f0');

    pctx.save();
    roundRectPath(pctx, 0, 0, w, h, 10);
    pctx.clip();

    // Base rich parchment-velvet card with subtle 3D cylindrical curvature sheen.
    const base = pctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, mixRGB(inkRGB, panelRGB, 0.08));
    base.addColorStop(0.45, mixRGB(goldRGB, inkRGB, 0.35));
    base.addColorStop(1, mixRGB(inkRGB, [22, 10, 16], 0.22));
    pctx.fillStyle = base;
    pctx.fillRect(0, 0, w, h);

    // 3D cylindrical bow highlight across upper-center of the paper slip.
    const bow = pctx.createLinearGradient(0, 0, 0, h);
    bow.addColorStop(0, 'rgba(255,244,225,0.22)');
    bow.addColorStop(0.24, 'rgba(255,246,232,0.09)');
    bow.addColorStop(0.58, 'rgba(255,235,210,0.02)');
    bow.addColorStop(1, 'rgba(18,6,12,0.34)');
    pctx.fillStyle = bow;
    pctx.fillRect(0, 0, w, h);

    // Soft diagonal satin light.
    const satin = pctx.createRadialGradient(w * 0.3, h * 0.28, 6, w * 0.42, h * 0.45, w * 0.78);
    satin.addColorStop(0, 'rgba(255,232,196,0.18)');
    satin.addColorStop(0.55, 'rgba(255,214,168,0.04)');
    satin.addColorStop(1, 'rgba(0,0,0,0)');
    pctx.fillStyle = satin;
    pctx.fillRect(0, 0, w, h);

    // Tactile handmade paper fiber texture.
    pctx.strokeStyle = 'rgba(255,242,222,0.06)';
    pctx.lineWidth = 0.7;
    for (let i = 0; i < 65; i++) {
      const fx = ((i * 97.3 + 13) % 100) * w / 100;
      const fy = ((i * 53.7 + 7) % 100) * h / 100;
      const len = 10 + (i % 5) * 6;
      const ang = ((i % 7) - 3) * 0.14;
      pctx.beginPath();
      pctx.moveTo(fx, fy);
      pctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      pctx.stroke();
    }

    // Subtle gold flecks & constellation dust.
    pctx.fillStyle = mixRGB(foilRGB, [255, 244, 214], 0.45);
    for (let i = 0; i < 54; i++) {
      const sx = ((i * 137.51) % 100) * w / 100;
      const sy = ((i * 71.33) % 100) * h / 100;
      if (Math.abs(sx - w / 2) > w * 0.34 || Math.abs(sy - h / 2) > 15) {
        pctx.globalAlpha = 0.18 + (i % 4) * 0.12;
        pctx.fillRect(sx, sy, 1.25, 1.25);
      }
    }

    // Embossed double gilt filigree frame + top/bottom 3D bevel highlight.
    const foilColor = mixRGB(foilRGB, [255, 238, 198], 0.35);
    pctx.globalAlpha = 0.52;
    pctx.strokeStyle = foilColor;
    pctx.lineWidth = 1.1;
    roundRectPath(pctx, 5.5, 5.5, w - 11, h - 11, 6);
    pctx.stroke();

    pctx.globalAlpha = 0.24;
    pctx.lineWidth = 0.7;
    roundRectPath(pctx, 9.5, 9.5, w - 19, h - 19, 4);
    pctx.stroke();

    // Corner four-point stars.
    pctx.globalAlpha = 0.72;
    pctx.fillStyle = foilColor;
    for (const [cx, cy] of [[15, 15], [w - 15, 15], [15, h - 15], [w - 15, h - 15]]) {
      drawStar(pctx, cx, cy, 4.2);
    }

    // Top-edge specular paper thickness highlight & bottom shadow edge.
    pctx.globalAlpha = 0.38;
    pctx.fillStyle = '#fff5e2';
    pctx.fillRect(10, 0.5, w - 20, 1.2);
    pctx.globalAlpha = 0.35;
    pctx.fillStyle = '#18080f';
    pctx.fillRect(10, h - 1.5, w - 20, 1.5);

    // Centered embossed invitation text.
    pctx.globalAlpha = 0.96;
    pctx.fillStyle = foilColor;
    pctx.shadowColor = 'rgba(20, 6, 12, 0.55)';
    pctx.shadowBlur = 4;
    pctx.shadowOffsetY = 1;
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.font = '15.5px Georgia, "Songti SC", "Noto Serif CJK SC", serif';
    pctx.fillText('✦   ' + label + '   ✦', w / 2, h / 2, w - 42);
    pctx.restore();
  }

  function resize() {
    if (disposed || finished) return;
    const nextW = box.clientWidth, nextH = box.clientHeight;
    if (!nextW || !nextH) return;
    if (Math.abs(nextW - w) < 2 && Math.abs(nextH - h) < 2) return;
    w = nextW;
    h = nextH;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    canvas.width = Math.round((w + padL + padR) * dpr);
    canvas.height = Math.round((h + padT + padB) * dpr);
    buildPaper();

    if (!ignited) {
      cols = Math.max(46, Math.min(84, Math.round(w / 5)));
      rows = Math.max(16, Math.min(34, Math.round(h / 5)));
      field = new Float32Array(cols * rows);
      nextField = new Float32Array(cols * rows);
      noise = makeNoise(cols, rows, seed);
      alphaCanvas.width = rimCanvas.width = cols;
      alphaCanvas.height = rimCanvas.height = rows;
      alphaImg = alphaCtx.createImageData(cols, rows);
      rimImg = rimCtx.createImageData(cols, rows);
      drawStatic();
    }
  }

  function drawStatic() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w + padL + padR, h + padT + padB);
    ctx.save();
    ctx.shadowColor = 'rgba(38, 14, 22, 0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(paperCanvas, padL, padT, w, h);
    ctx.restore();
  }

  function spawnIgnitionBurst(px, py, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 44;
      sparks.push({
        x: px + (Math.random() - 0.5) * 10,
        y: py + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd * 0.55,
        vy: -22 - Math.random() * 52,
        life: 0.45 + Math.random() * 0.65,
        age: 0,
        size: 1.1 + Math.random() * 1.9,
      });
    }
  }

  function igniteAt(px, py, radius = 26) {
    if (!field || finished || disposed) return;
    if (reduced()) {
      finishNow();
      return;
    }
    const cx = (px / w) * cols;
    const cy = (py / h) * rows;
    const rx = Math.max(2.6, (radius / w) * cols);
    const ry = Math.max(2.2, (radius / h) * rows);
    const x0 = Math.max(0, Math.floor(cx - rx * 1.35));
    const x1 = Math.min(cols - 1, Math.ceil(cx + rx * 1.35));
    const y0 = Math.max(0, Math.floor(cy - ry * 1.35));
    const y1 = Math.min(rows - 1, Math.ceil(cy + ry * 1.35));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * cols + x;
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const dist = Math.hypot(dx, dy) - (noise[idx] - 0.5) * 0.42;
        if (dist < 1) {
          const boost = (1 - Math.max(0, dist)) * 0.72;
          if (field[idx] < boost) field[idx] = Math.min(0.82, field[idx] + boost);
        }
      }
    }
    spawnIgnitionBurst(padL + px, padT + py, 10);
    if (!ignited) {
      ignited = true;
      box.classList.add('ignited');
      startLoop();
    }
  }

  function startLoop() {
    if (running || disposed) return;
    running = true;
    lastTs = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function notifyOpened() {
    if (notified) return;
    notified = true;
    box.classList.remove('sealed');
    onOpen();
  }

  function finishNow() {
    if (finished) return;
    finished = true;
    running = false;
    cancelAnimationFrame(raf);
    observer.disconnect();
    toneObserver.disconnect();
    detachPointer();
    notifyOpened();
    canvas.classList.add('rubbed');
    setTimeout(() => { if (!disposed) canvas.remove(); }, 560);
  }

  function stepField(dt) {
    const spreadRate = 1.12 * burnBoost;
    const burnRate = 0.88 * burnBoost;
    let burned = 0;
    flames.length = 0;

    for (let y = 0; y < rows; y++) {
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        const idx = rowOff + x;
        const cur = field[idx];
        const n = noise[idx];
        let v = cur;

        if (cur >= 0.08) {
          // Active cells keep burning through char -> ember -> ash.
          v = Math.min(1, cur + dt * burnRate * (0.68 + n * 0.78));
        } else {
          // Gather heat from 8 neighbors to organically spread along paper fibers.
          let maxN = 0;
          if (x > 0 && field[idx - 1] > maxN) maxN = field[idx - 1];
          if (x + 1 < cols && field[idx + 1] > maxN) maxN = field[idx + 1];
          if (y > 0 && field[idx - cols] > maxN) maxN = field[idx - cols];
          if (y + 1 < rows && field[idx + cols] > maxN) maxN = field[idx + cols];
          if (x > 0 && y > 0 && field[idx - cols - 1] * 0.86 > maxN) maxN = field[idx - cols - 1] * 0.86;
          if (x + 1 < cols && y > 0 && field[idx - cols + 1] * 0.86 > maxN) maxN = field[idx - cols + 1] * 0.86;
          if (x > 0 && y + 1 < rows && field[idx + cols - 1] * 0.86 > maxN) maxN = field[idx + cols - 1] * 0.86;
          if (x + 1 < cols && y + 1 < rows && field[idx + cols + 1] * 0.86 > maxN) maxN = field[idx + cols + 1] * 0.86;

          if (maxN > 0.28) {
            v = Math.min(1, cur + dt * spreadRate * (maxN - 0.22) * (0.62 + n * 1.15));
          }
        }
        nextField[idx] = v;
        if (v >= 0.76) burned++;

        // Collect active frontier positions for volumetric flames, sparks, and 3D tumbling ash.
        if (v > 0.5 && v < 0.78) {
          const sx = padL + ((x + 0.5) / cols) * w;
          const sy = padT + ((y + 0.5) / rows) * h;
          if (((x * 3 + y * 5) & 3) === 0) {
            flames.push({ x: sx, y: sy, intensity: 1 - Math.abs(v - 0.64) / 0.16, phase: n * 12 + x * 0.4 });
          }
          if (sparks.length < 75 && Math.random() < dt * 2.2) {
            sparks.push({
              x: sx + (Math.random() - 0.5) * 5,
              y: sy + (Math.random() - 0.5) * 3,
              vx: (Math.random() - 0.5) * 20,
              vy: -24 - Math.random() * 42,
              life: 0.55 + Math.random() * 0.75,
              age: 0,
              size: 0.9 + Math.random() * 1.6,
            });
          }
          if (ashes.length < 48 && Math.random() < dt * 1.45) {
            ashes.push({
              x: sx,
              y: sy,
              vx: (Math.random() - 0.5) * 16,
              vy: -14 - Math.random() * 24,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 5,
              flip: Math.random() * Math.PI * 2,
              vflip: 3.5 + Math.random() * 4.5,
              w: 3.2 + Math.random() * 4.2,
              h: 2.2 + Math.random() * 3.2,
              glow: 0.6 + Math.random() * 0.4,
              life: 0.9 + Math.random() * 0.95,
              age: 0,
            });
          }
          if (smokes.length < 24 && Math.random() < dt * 0.65) {
            smokes.push({
              x: sx,
              y: sy - 4,
              vx: (Math.random() - 0.5) * 10,
              vy: -16 - Math.random() * 16,
              r: 8 + Math.random() * 12,
              life: 1.0 + Math.random() * 0.9,
              age: 0,
            });
          }
        }
      }
    }

    const swap = field;
    field = nextField;
    nextField = swap;
    return burned / (cols * rows);
  }

  function updateFieldTextures() {
    const aData = alphaImg.data;
    const rData = rimImg.data;
    const pulseBase = elapsed * 11;

    for (let y = 0; y < rows; y++) {
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        const idx = rowOff + x;
        const p = idx * 4;
        const v = field[idx];
        const n = noise[idx];

        // 1) Intact paper mask (with crisp burnt cutout around 0.66).
        let alpha = 255;
        if (v >= 0.72) alpha = 0;
        else if (v > 0.6) alpha = Math.round(((0.72 - v) / 0.12) * 255);
        aData[p] = 255;
        aData[p + 1] = 255;
        aData[p + 2] = 255;
        aData[p + 3] = alpha;

        // 2) 2D-rendered 3D curling paper rim: toast -> 3D lit charcoal curl -> incandescent ember.
        if (v <= 0.16 || v >= 0.78) {
          rData[p + 3] = 0;
          continue;
        }

        // Compute local burn normal for 3D cylindrical curl lighting.
        const vl = x > 0 ? field[idx - 1] : v;
        const vr = x + 1 < cols ? field[idx + 1] : v;
        const vt = y > 0 ? field[idx - cols] : v;
        const vb = y + 1 < rows ? field[idx + cols] : v;
        const gx = vr - vl, gy = vb - vt;
        const glen = Math.hypot(gx, gy) + 1e-4;
        // Simulated warm light from top-left + firelight along the gradient direction.
        const light = Math.max(0, Math.min(1, 0.55 - (gx * 0.55 + gy * 0.8) / glen * 0.45));

        if (v < 0.38) {
          // Warm caramel toasted paper creeping ahead of the curl.
          const t = (v - 0.16) / 0.22;
          rData[p] = Math.round(118 + light * 42);
          rData[p + 1] = Math.round(58 + light * 26);
          rData[p + 2] = Math.round(24 + light * 10);
          rData[p + 3] = Math.round(t * t * 185);
        } else if (v < 0.57) {
          // 3D curled charred edge: dark velvet charcoal ridge with warm backlit bevel.
          const t = (v - 0.38) / 0.19;
          const crest = Math.sin(t * Math.PI); // Raised 3D fold crest
          const emberTint = Math.max(0, (t - 0.55) / 0.45);
          rData[p] = Math.round(30 + crest * light * 56 + emberTint * 155);
          rData[p + 1] = Math.round(16 + crest * light * 26 + emberTint * 52);
          rData[p + 2] = Math.round(14 + crest * light * 14 + emberTint * 10);
          rData[p + 3] = Math.round(218 + crest * 37);
        } else {
          // Incandescent molten ember band crackling along the burning edge.
          const t = (v - 0.57) / 0.21;
          const flicker = 0.78 + 0.22 * Math.sin(pulseBase + n * 20 + x * 0.6);
          const heat = (1 - Math.abs(t - 0.38) / 0.62) * flicker;
          rData[p] = Math.min(255, Math.round(220 + heat * 35));
          rData[p + 1] = Math.min(255, Math.round(62 + heat * 180));
          rData[p + 2] = Math.min(255, Math.round(12 + Math.max(0, heat - 0.45) * 290));
          const fadeOut = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;
          rData[p + 3] = Math.round(255 * fadeOut);
        }
      }
    }

    alphaCtx.putImageData(alphaImg, 0, 0);
    rimCtx.putImageData(rimImg, 0, 0);
  }

  function stepAndDrawParticles(dt) {
    // 1) Translucent curling smoke wisps rising above the paper.
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i];
      s.age += dt;
      if (s.age >= s.life) { smokes.splice(i, 1); continue; }
      const t = s.age / s.life;
      s.x += (s.vx + Math.sin(elapsed * 2.6 + i) * 8) * dt;
      s.y += s.vy * dt;
      const rad = s.r * (0.7 + t * 1.45);
      const a = Math.sin(t * Math.PI) * 0.14;
      const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, rad);
      g.addColorStop(0, `rgba(92, 68, 66, ${a.toFixed(3)})`);
      g.addColorStop(1, 'rgba(92, 68, 66, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2) Additive volumetric flame tongues & ambient firelight along active frontier.
    if (flames.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        const sway = Math.sin(elapsed * 10 + f.phase) * 3.8;
        const tall = (11 + 14 * f.intensity) * (0.82 + 0.25 * Math.sin(elapsed * 15 + f.phase * 1.7));
        const wid = 6 + 6 * f.intensity;

        // Soft warm ambient halo lighting the curled paper & text below.
        const halo = ctx.createRadialGradient(f.x, f.y - 2, 1, f.x, f.y - 2, wid * 2.4);
        halo.addColorStop(0, `rgba(255, 148, 44, ${(0.24 * f.intensity).toFixed(3)})`);
        halo.addColorStop(0.55, `rgba(255, 76, 18, ${(0.1 * f.intensity).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255, 60, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 2, wid * 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Sculpted 3D teardrop flame tongue.
        ctx.save();
        ctx.translate(f.x, f.y);
        const fg = ctx.createLinearGradient(0, 3, sway * 0.6, -tall);
        fg.addColorStop(0, `rgba(255, 246, 198, ${(0.72 * f.intensity).toFixed(3)})`);
        fg.addColorStop(0.36, `rgba(255, 168, 48, ${(0.62 * f.intensity).toFixed(3)})`);
        fg.addColorStop(0.75, `rgba(235, 66, 18, ${(0.34 * f.intensity).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(180, 24, 6, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(0, 3);
        ctx.bezierCurveTo(wid * 0.72, -tall * 0.24, wid * 0.42 + sway * 0.4, -tall * 0.72, sway, -tall);
        ctx.bezierCurveTo(-wid * 0.42 + sway * 0.4, -tall * 0.72, -wid * 0.72, -tall * 0.24, 0, 3);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 3) 3D tumbling charred ash flakes peeling off the burnt edge.
    for (let i = ashes.length - 1; i >= 0; i--) {
      const a = ashes[i];
      a.age += dt;
      if (a.age >= a.life) { ashes.splice(i, 1); continue; }
      const t = a.age / a.life;
      a.x += (a.vx + Math.sin(elapsed * 4.5 + a.flip) * 14) * dt;
      a.y += a.vy * (1 - t * 0.45) * dt;
      a.rot += a.vrot * dt;
      a.flip += a.vflip * dt;
      const scaleX = Math.max(0.18, Math.abs(Math.cos(a.flip)));
      const fade = (1 - t) * (1 - t * 0.35);

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.scale(scaleX, 1);
      ctx.globalAlpha = fade * 0.88;
      // Dark curled ash petal with fading ember rim.
      ctx.fillStyle = '#2a1614';
      ctx.beginPath();
      ctx.ellipse(0, 0, a.w * 0.5, a.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (t < 0.45) {
        ctx.strokeStyle = `rgba(255, 134, 42, ${((1 - t / 0.45) * a.glow).toFixed(2)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4) Luminous golden ember sparks drifting up.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
      const t = sp.age / sp.life;
      const prevX = sp.x, prevY = sp.y;
      sp.vx += Math.sin(elapsed * 8 + i * 1.9) * 18 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const alpha = (1 - t) * (0.65 + 0.35 * Math.sin(elapsed * 22 + i));
      ctx.strokeStyle = `rgba(255, ${Math.round(215 - t * 115)}, ${Math.round(130 - t * 110)}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = sp.size * (1 - t * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderFrame() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w + padL + padR, h + padT + padB);

    // 1) Mask the intact high-DPI paper texture with the smooth burn alpha field.
    workCtx.setTransform(1, 0, 0, 1, 0, 0);
    workCtx.globalCompositeOperation = 'source-over';
    workCtx.clearRect(0, 0, workCanvas.width, workCanvas.height);
    workCtx.drawImage(paperCanvas, 0, 0);
    workCtx.globalCompositeOperation = 'destination-in';
    workCtx.imageSmoothingEnabled = true;
    workCtx.drawImage(alphaCanvas, 0, 0, workCanvas.width, workCanvas.height);

    // 2) Draw masked paper with GPU-accelerated elevated 3D silhouette shadow onto revealed text.
    ctx.save();
    ctx.shadowColor = 'rgba(34, 12, 20, 0.34)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(workCanvas, padL, padT, w, h);
    ctx.restore();

    // 3) Draw the 3D curled scorched & glowing ember rim with its own subtle curl-lift shadow.
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    roundRectPath(ctx, padL, padT, w, h, 10);
    ctx.clip();
    ctx.shadowColor = 'rgba(26, 8, 8, 0.45)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(rimCanvas, padL, padT - 0.5, w, h);
    ctx.restore();
  }

  function tick(ts) {
    if (disposed || finished) return;
    if (box.closest('.hidden') || elapsed > 5) {
      finishNow();
      return;
    }
    if (ts - lastTs < interval) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;

    const progress = stepField(dt);
    updateFieldTextures();
    renderFrame();
    stepAndDrawParticles(dt);

    // Once mostly burned open, persist opened state cleanly while embers finish floating away.
    if (progress >= 0.88 && !notified) {
      notifyOpened();
    }
    if (progress >= 0.995 && sparks.length === 0 && ashes.length === 0 && smokes.length === 0) {
      finishNow();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function pointInBox(e) {
    const r = box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  }

  function onDown(e) {
    if (finished || disposed || !e.isPrimary) return;
    const p = pointInBox(e);
    if (p.x < 0 || p.y < 0 || p.x > p.w || p.y > p.h) return;
    lastPtr = { x: p.x, y: p.y };
    try { box.setPointerCapture(e.pointerId); } catch {}
    igniteAt(p.x, p.y, 28);
  }

  function onMove(e) {
    if (finished || disposed || !e.isPrimary || !lastPtr) return;
    const p = pointInBox(e);
    if (p.x < -8 || p.y < -8 || p.x > p.w + 8 || p.y > p.h + 8) return;
    const dist = Math.hypot(p.x - lastPtr.x, p.y - lastPtr.y);
    if (dist >= 10) {
      igniteAt(Math.max(0, Math.min(w, p.x)), Math.max(0, Math.min(h, p.y)), 24);
      lastPtr = { x: p.x, y: p.y };
    }
  }

  function onUp() {
    lastPtr = null;
  }

  function detachPointer() {
    box.removeEventListener('pointerdown', onDown);
    box.removeEventListener('pointermove', onMove);
    box.removeEventListener('pointerup', onUp);
    box.removeEventListener('pointercancel', onUp);
  }

  function reveal() {
    if (finished || disposed) return;
    if (reduced() || !field) {
      finishNow();
      return;
    }
    burnBoost = 1.45;
    // Ignite an elegant horizontal scroll wave from left and center-left.
    igniteAt(w * 0.14, h * 0.52, 34);
    igniteAt(w * 0.42, h * 0.48, 26);
    notifyOpened();
  }

  box.addEventListener('pointerdown', onDown);
  box.addEventListener('pointermove', onMove);
  box.addEventListener('pointerup', onUp);
  box.addEventListener('pointercancel', onUp);

  const observer = new ResizeObserver(resize);
  observer.observe(box);
  const toneObserver = new MutationObserver(() => {
    if (disposed || finished || !w || !h) return;
    buildPaper();
    if (!ignited) drawStatic();
  });
  toneObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tone'] });
  resize();

  return {
    reveal,
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      toneObserver.disconnect();
      detachPointer();
      canvas.remove();
    },
  };
}
