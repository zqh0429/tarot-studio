import { reduceMotion } from '../core/dom.js';
import { tr } from '../core/i18n.js';

export const JAR_CAPACITY = 10; // ~10s per full jar at escalating spawn rate

// Dark-stage palettes (for compact standalone cards)
const DARK_PALETTES = {
  rose: {
    bgTop: '#24101f',
    bgBot: '#3c1b2f',
    rim: '#f1cc90',
    glass: 'rgba(255, 238, 242, 0.22)',
    glassEdge: 'rgba(248, 212, 166, 0.82)',
    glow: '#e06c96',
    liquid: ['#b7436b', '#e27ca0', '#f7d79a'],
    stars: ['#fff6d6', '#f7d590', '#f6b3cb'],
    starOutline: 'rgba(130, 56, 82, 0.45)',
    flowers: ['#e86895', '#f5a5be', '#f7da95', '#c87cdd', '#fff2e8'],
  },
  blue: {
    bgTop: '#0e1b30',
    bgBot: '#1b3154',
    rim: '#e7cc94',
    glass: 'rgba(222, 242, 255, 0.22)',
    glassEdge: 'rgba(226, 206, 158, 0.82)',
    glow: '#62a3e8',
    liquid: ['#255b99', '#67a9eb', '#ebd298'],
    stars: ['#fff8df', '#c2e2ff', '#f0d69a'],
    starOutline: 'rgba(32, 68, 120, 0.45)',
    flowers: ['#589be8', '#9fd2ff', '#f3d997', '#7db6f5', '#f0f8ff'],
  },
  sand: {
    bgTop: '#27170d',
    bgBot: '#432716',
    rim: '#f2cc84',
    glass: 'rgba(255, 244, 222, 0.22)',
    glassEdge: 'rgba(244, 206, 134, 0.84)',
    glow: '#e08940',
    liquid: ['#ae5323', '#e09145', '#f7da8c'],
    stars: ['#fff7d4', '#f7d07c', '#f4a868'],
    starOutline: 'rgba(128, 62, 24, 0.45)',
    flowers: ['#e38239', '#f3b362', '#f8de93', '#cd5c34', '#fff5dc'],
  },
};

// Jewel-toned luminous palettes with crisp contrast over light parchment dialog/panel backgrounds
const LIGHT_PALETTES = {
  rose: {
    rim: '#b67d36',
    glass: 'rgba(255, 244, 247, 0.34)',
    glassEdge: 'rgba(168, 92, 114, 0.78)',
    glow: '#cf537d',
    liquid: ['#a8325a', '#d8668d', '#ebc075'],
    stars: ['#d85d87', '#cf9334', '#b45ea8'],
    starOutline: 'rgba(124, 38, 68, 0.36)',
    flowers: ['#c94370', '#e3779b', '#d49a38', '#9c58b8', '#e8687f'],
  },
  blue: {
    rim: '#9c7838',
    glass: 'rgba(236, 246, 255, 0.36)',
    glassEdge: 'rgba(66, 108, 162, 0.8)',
    glow: '#397bc8',
    liquid: ['#235494', '#4a8cd4', '#d6b062'],
    stars: ['#2f72c2', '#c29032', '#5b7bd4'],
    starOutline: 'rgba(24, 62, 116, 0.36)',
    flowers: ['#2b6ec0', '#589be6', '#cfa042', '#6476cc', '#3f96cf'],
  },
  sand: {
    rim: '#a66d24',
    glass: 'rgba(255, 248, 232, 0.36)',
    glassEdge: 'rgba(164, 100, 44, 0.8)',
    glow: '#cf7429',
    liquid: ['#9e461a', '#d47e32', '#e6b85c'],
    stars: ['#cc6c24', '#c99024', '#b84826'],
    starOutline: 'rgba(116, 52, 18, 0.36)',
    flowers: ['#c95f24', '#e09138', '#cf9c2e', '#b54328', '#e5a84b'],
  },
};

function getPalette(transparent) {
  const tone = document.documentElement.dataset.tone || 'rose';
  const map = transparent ? LIGHT_PALETTES : DARK_PALETTES;
  return map[tone] || map.rose;
}

function drawFourPointStar(ctx, x, y, r, rot, color, alpha = 1, outline = '') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const inner = r * 0.34;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : inner;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  // Tiny bright pearl center
  ctx.fillStyle = '#fffbf2';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.1, r * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMeteorFlower(ctx, f) {
  const p = f.age / f.life;
  const open = Math.min(1, p * 2.5);
  const fade = p < 0.56 ? 1 : Math.max(0, 1 - (p - 0.56) / 0.44);
  const radius = f.maxR * (0.3 + 0.7 * Math.sin((open * Math.PI) / 2));
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot + f.age * f.spin);
  ctx.globalAlpha = fade * 0.92;

  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.45);
  aura.addColorStop(0, f.color + '88');
  aura.addColorStop(0.55, f.color + '33');
  aura.addColorStop(1, f.color + '00');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const petals = f.petals;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / petals);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(radius * 0.34, -radius * 0.45, 0, -radius);
    ctx.quadraticCurveTo(-radius * 0.34, -radius * 0.45, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#fffbf0';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, radius * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function traceJarBody(ctx) {
  ctx.beginPath();
  ctx.moveTo(-7.5, -26);
  ctx.lineTo(-7.5, -16);
  ctx.bezierCurveTo(-18, -11, -21, 5, -16, 17);
  ctx.quadraticCurveTo(-12, 24, 0, 24);
  ctx.quadraticCurveTo(12, 24, 16, 17);
  ctx.bezierCurveTo(21, 5, 18, -11, 7.5, -16);
  ctx.lineTo(7.5, -26);
  ctx.closePath();
}

function drawGlassBottle(ctx, jar, pal, caught, shakeProgress, now, transparent) {
  const fillRatio = Math.min(1, caught / JAR_CAPACITY);
  const shakeAngle =
    shakeProgress > 0
      ? Math.sin(shakeProgress * Math.PI * 11) * 0.36 * (1 - shakeProgress * 0.16)
      : 0;
  const bounceY = shakeProgress > 0 ? Math.abs(Math.sin(shakeProgress * Math.PI * 11)) * -4.5 : 0;

  ctx.save();
  ctx.translate(jar.x, jar.y + bounceY);
  ctx.rotate(jar.tilt + shakeAngle);
  if (transparent) ctx.globalAlpha = jar.pointerActive ? 0.9 : 0.72;

  if (fillRatio > 0.05 || shakeProgress > 0) {
    const glowR = 26 + fillRatio * 18 + (shakeProgress > 0 ? 14 : 0);
    const glow = ctx.createRadialGradient(0, 4, 2, 0, 4, glowR);
    glow.addColorStop(0, pal.glow + (shakeProgress > 0 ? '88' : '44'));
    glow.addColorStop(1, pal.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 4, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  traceJarBody(ctx);
  ctx.clip();

  ctx.fillStyle = pal.glass;
  ctx.fillRect(-24, -28, 48, 56);

  if (fillRatio > 0) {
    const topY = 23 - fillRatio * 36;
    const liq = ctx.createLinearGradient(0, topY, 0, 25);
    liq.addColorStop(0, pal.liquid[2] + 'bb');
    liq.addColorStop(0.45, pal.liquid[1] + 'cc');
    liq.addColorStop(1, pal.liquid[0] + 'dd');
    ctx.fillStyle = liq;
    ctx.beginPath();
    const slosh = Math.sin(now * 0.005) * 1.8 - jar.tilt * 10;
    ctx.moveTo(-24, 26);
    ctx.lineTo(-24, topY - slosh);
    ctx.quadraticCurveTo(0, topY + slosh * 0.6, 24, topY + slosh);
    ctx.lineTo(24, 26);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < jar.inside.length; i++) {
    const s = jar.inside[i];
    const swirl = shakeProgress > 0 ? Math.sin(now * 0.032 + i) * 5.5 : 0;
    const bob = Math.sin(now * 0.004 + s.phase) * 1.1;
    const twinkle = 0.78 + 0.22 * Math.sin(now * 0.007 + s.phase);
    drawFourPointStar(
      ctx,
      s.x + swirl,
      s.y + bob - (shakeProgress > 0 ? shakeProgress * 8 : 0),
      s.r,
      s.rot + (shakeProgress > 0 ? now * 0.012 : 0),
      s.color,
      twinkle,
    );
  }
  ctx.restore();

  traceJarBody(ctx);
  ctx.lineWidth = 1.65;
  ctx.strokeStyle = pal.glassEdge;
  ctx.stroke();

  ctx.strokeStyle = transparent ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.5, -7);
  ctx.bezierCurveTo(-15, 2, -14, 11, -9.5, 16);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,250,242,0.28)';
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-10.5, -29.5, 21, 4.5, 2.2);
  ctx.fill();
  ctx.stroke();

  if (caught >= JAR_CAPACITY - 2 || shakeProgress > 0) {
    const pulse = 0.45 + 0.55 * Math.sin(now * 0.015);
    drawFourPointStar(ctx, 0, -29, 4.5 + pulse * 3, now * 0.003, pal.rim, 0.9);
  }

  ctx.restore();
}

export function mountStarJar(
  container,
  { compact = false, overlay = false, backdrop = false, hint = '', initialFilled = 0 } = {},
) {
  if (!container) return { destroy() {}, setHint() {}, getFilled: () => initialFilled };

  const fullBox = overlay || backdrop;
  const wrap = document.createElement('div');
  wrap.className = `starJarWrap${compact ? ' compact' : ''}${overlay ? ' overlay' : ''}${backdrop ? ' backdrop' : ''}`;
  const fixedHeight = compact ? 148 : 190;

  wrap.innerHTML = `<canvas class="starJarCanvas" aria-hidden="true"></canvas>${
    overlay
      ? ''
      : backdrop
        ? `<div class="starJarCornerHud" aria-live="off"><span class="starJarCount"></span></div>`
        : `<div class="starJarHud"><span class="starJarHint"></span><span class="starJarCount"></span></div>`
  }`;
  container.append(wrap);

  const canvas = wrap.querySelector('canvas');
  const hintEl = wrap.querySelector('.starJarHint');
  const countEl = wrap.querySelector('.starJarCount');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    wrap.remove();
    return { destroy() {}, setHint() {}, getFilled: () => initialFilled };
  }
  const mobile = matchMedia('(pointer: coarse)').matches;
  const interval = 1000 / (mobile ? 30 : 60) - 1;
  let visible = true;
  let pointer = null;

  let width = 320;
  let ch = fullBox ? container.clientHeight || window.innerHeight : fixedHeight;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let destroyed = false;
  let raf = 0;

  function resize() {
    if (destroyed) return;
    const rect = fullBox ? container.getBoundingClientRect() : wrap.getBoundingClientRect();
    width = Math.max(220, Math.round(rect.width || container.clientWidth || 320));
    ch = fullBox
      ? Math.max(compact ? 100 : 200, Math.round(rect.height || container.clientHeight || window.innerHeight))
      : fixedHeight;
    dpr = Math.min(mobile ? 1.5 : 2, window.devicePixelRatio || 1, Math.sqrt(900000 / (width * ch)));
    const w = Math.round(width * dpr), h = Math.round(ch * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (!fullBox) canvas.style.height = ch + 'px';
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(fullBox ? container : wrap);

  const jar = {
    x: width * 0.82,
    y: ch - 52,
    tx: width * 0.82,
    ty: ch - 52,
    tilt: 0,
    pointerActive: false,
    inside: [],
  };

  let caught = 0;
  let filled = initialFilled;
  let shaking = false;
  let shakeElapsed = 0;
  const SHAKE_DURATION = 0.5;
  let elapsed = 0;
  let spawnAcc = 0;
  let lastTime = performance.now();
  let customHint = hint;

  const stars = [];
  const meteors = [];
  const flowers = [];
  const sparks = [];
  const ambient = Array.from({ length: fullBox ? 24 : 18 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
  }));

  function updateHud() {
    if (hintEl) {
      hintEl.textContent =
        customHint ||
        (shaking
          ? tr('✦ 满瓶星光即将绽放…|✦ Star jar brimming…')
          : tr('移动鼠标变玻璃瓶接住星星 · 10秒满瓶绽放流星花|Catch falling stars with the glass jar'));
    }
    if (countEl) {
      countEl.textContent =
        filled > 0
          ? tr(`✦ 已满 ${filled} 瓶 · ${caught}/${JAR_CAPACITY}|✦ ${filled} filled · ${caught}/${JAR_CAPACITY}`)
          : `✦ ${caught} / ${JAR_CAPACITY}`;
    }
  }
  updateHud();

  function moveTarget(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    jar.pointerActive = true;
    jar.tx = Math.max(24, Math.min(width - 24, clientX - rect.left));
    jar.ty = Math.max(38, Math.min(ch - 28, clientY - rect.top));
  }

  const onPointerMove = (e) => { pointer = e; };
  const onPointerDown = (e) => {
    pointer = e;
    if (!fullBox && canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    }
  };
  const onPointerLeave = () => {
    pointer = null;
    jar.pointerActive = false;
  };

  const listenTarget = fullBox ? container : canvas;
  listenTarget.addEventListener('pointermove', onPointerMove, { passive: true });
  listenTarget.addEventListener('pointerdown', onPointerDown, { passive: true });
  listenTarget.addEventListener('pointerleave', onPointerLeave, { passive: true });

  function spawnStar(pal) {
    const speedBoost = 1 + Math.min(0.5, elapsed * 0.02);
    stars.push({
      x: 24 + Math.random() * Math.max(40, width - 48),
      y: -12,
      vy: (74 + Math.random() * 52) * speedBoost,
      vx: (Math.random() - 0.5) * 16,
      swayAmp: 9 + Math.random() * 14,
      swayFreq: 1.5 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      r: (fullBox ? 6.4 : 5.6) + Math.random() * 3.8,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.4,
      color: pal.stars[Math.floor(Math.random() * pal.stars.length)],
      trail: [],
    });
  }

  function addCatchSparks(x, y, pal) {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI + Math.random() * Math.PI;
      const spd = 38 + Math.random() * 72;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        r: 1.8 + Math.random() * 2.3,
        age: 0,
        life: 0.42 + Math.random() * 0.25,
        color: pal.flowers[Math.floor(Math.random() * pal.flowers.length)],
      });
    }
  }

  function eruptMeteorFlowers(pal) {
    const mx = jar.x + Math.sin(jar.tilt) * 29;
    const my = jar.y - Math.cos(jar.tilt) * 29;
    const count = fullBox ? 28 : compact ? 18 : 22;
    for (let i = 0; i < count; i++) {
      const spread = (i / (count - 1) - 0.5) * 1.48 + (Math.random() - 0.5) * 0.14;
      const angle = -Math.PI / 2 + spread + jar.tilt * 0.45;
      const speed = (fullBox ? 235 : compact ? 175 : 210) + Math.random() * 165;
      const color = pal.flowers[i % pal.flowers.length];
      meteors.push({
        x: mx + (Math.random() - 0.5) * 6,
        y: my,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        age: 0,
        burstAt: 0.36 + Math.random() * 0.4,
        trail: [],
      });
    }
    for (let i = 0; i < 22; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.0;
      const spd = 75 + Math.random() * 140;
      sparks.push({
        x: mx,
        y: my,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: 2.2 + Math.random() * 2.6,
        age: 0,
        life: 0.55 + Math.random() * 0.35,
        color: pal.flowers[i % pal.flowers.length],
      });
    }
    filled++;
    caught = 0;
    jar.inside.length = 0;
    shaking = false;
    shakeElapsed = 0;
    updateHud();
  }

  // Seed initial falling stars immediately on mount
  const initPal = getPalette(fullBox);
  for (let i = 0; i < 4; i++) {
    spawnStar(initPal);
    stars[i].y = 18 + i * 32;
  }

  function step(now) {
    if (destroyed || !visible || document.hidden) return;
    if (now - lastTime < interval) {
      raf = requestAnimationFrame(step);
      return;
    }
    if (pointer) {
      moveTarget(pointer.clientX, pointer.clientY);
      pointer = null;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    const pal = getPalette(fullBox);
    const slow = reduceMotion.matches;

    if (!jar.pointerActive) {
      jar.tx = width * (0.5 + 0.28 * Math.sin(elapsed * 0.72));
      jar.ty = ch - (compact ? 40 : 54);
    }
    const prevX = jar.x;
    jar.x += (jar.tx - jar.x) * Math.min(1, dt * 18);
    jar.y += (jar.ty - jar.y) * Math.min(1, dt * 18);
    const vx = (jar.x - prevX) / dt;
    const targetTilt = Math.max(-0.3, Math.min(0.3, vx * 0.00055));
    jar.tilt += (targetTilt - jar.tilt) * Math.min(1, dt * 12);

    // Escalating star density tuned for ~10s per full jar (10 stars)
    const spawnRate = slow ? 0.9 : 1.55 + Math.min(3.2, elapsed * 0.18);
    spawnAcc += dt * spawnRate;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      if (stars.length < 44) spawnStar(pal);
    }

    if (shaking) {
      shakeElapsed += dt;
      if (shakeElapsed >= SHAKE_DURATION) {
        eruptMeteorFlowers(pal);
      }
    }

    const mouthX = jar.x + Math.sin(jar.tilt) * 28;
    const mouthY = jar.y - Math.cos(jar.tilt) * 28;

    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();

      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(elapsed * s.swayFreq + s.phase) * s.swayAmp) * dt;
      s.rot += s.spin * dt;

      const dx = mouthX - s.x;
      const dy = mouthY - s.y;
      const dist = Math.hypot(dx, dy);
      if (!shaking && dist < 74) {
        s.x += dx * dt * 6.0;
        s.y += dy * dt * 5.2;
      }

      if (!shaking && dist < 28) {
        stars.splice(i, 1);
        caught++;
        const row = Math.min(1, caught / JAR_CAPACITY);
        const maxSpan = 6 + (1 - Math.abs(row - 0.45)) * 7;
        jar.inside.push({
          x: (Math.random() - 0.5) * maxSpan * 1.7,
          y: 19 - row * 28 + (Math.random() - 0.5) * 4,
          r: 2.8 + Math.random() * 1.9,
          rot: Math.random() * Math.PI,
          phase: Math.random() * Math.PI * 2,
          color: s.color,
        });
        addCatchSparks(mouthX, mouthY, pal);
        if (caught >= JAR_CAPACITY) {
          shaking = true;
          shakeElapsed = 0;
        }
        updateHud();
        continue;
      }

      if (s.y > ch + 20 || s.x < -30 || s.x > width + 30) {
        stars.splice(i, 1);
      }
    }

    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.age += dt;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 11) m.trail.shift();
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 265 * dt;
      if (m.age >= m.burstAt || m.vy > -18 || m.y < 18) {
        flowers.push({
          x: Math.max(16, Math.min(width - 16, m.x)),
          y: Math.max(18, Math.min(ch - 22, m.y)),
          color: m.color,
          maxR: (fullBox ? 16 : compact ? 11 : 14) + Math.random() * 10,
          petals: Math.random() > 0.4 ? 6 : 5,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.4,
          age: 0,
          life: 1.0 + Math.random() * 0.45,
        });
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6 + Math.random() * 0.5;
          const spd = 28 + Math.random() * 52;
          sparks.push({
            x: m.x,
            y: m.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 1.7 + Math.random() * 1.7,
            age: 0,
            life: 0.5 + Math.random() * 0.3,
            color: m.color,
          });
        }
        meteors.splice(i, 1);
      }
    }

    for (let i = flowers.length - 1; i >= 0; i--) {
      const f = flowers[i];
      f.age += dt;
      f.y += 10 * dt;
      if (f.age >= f.life) flowers.splice(i, 1);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      if (p.age >= p.life) sparks.splice(i, 1);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, ch);

    if (!fullBox) {
      const bg = ctx.createLinearGradient(0, 0, 0, ch);
      bg.addColorStop(0, pal.bgTop);
      bg.addColorStop(1, pal.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, ch);

      const halo = ctx.createRadialGradient(width / 2, ch * 0.92, 6, width / 2, ch * 0.92, width * 0.58);
      halo.addColorStop(0, pal.glow + '30');
      halo.addColorStop(1, pal.glow + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, ch);
    }

    for (const a of ambient) {
      const alpha = 0.16 + 0.36 * (0.5 + 0.5 * Math.sin(now * 0.0022 + a.phase));
      ctx.fillStyle = pal.stars[0];
      ctx.globalAlpha = fullBox ? alpha * 0.45 : alpha;
      ctx.beginPath();
      ctx.arc(a.x * width, a.y * ch, a.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const s of stars) {
      if (s.trail.length > 1) {
        for (let t = 0; t < s.trail.length - 1; t++) {
          const frac = (t + 1) / s.trail.length;
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = frac * (fullBox ? 0.42 : 0.36);
          ctx.lineWidth = Math.max(0.9, s.r * 0.3 * frac);
          ctx.beginPath();
          ctx.moveTo(s.trail[t].x, s.trail[t].y);
          ctx.lineTo(s.trail[t + 1].x, s.trail[t + 1].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.1);
      g.addColorStop(0, s.color + (fullBox ? '55' : '88'));
      g.addColorStop(1, s.color + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      drawFourPointStar(ctx, s.x, s.y, s.r, s.rot, s.color, fullBox ? 0.92 : 0.96, pal.starOutline);
    }

    for (const m of meteors) {
      if (m.trail.length > 1) {
        for (let t = 0; t < m.trail.length - 1; t++) {
          const frac = (t + 1) / m.trail.length;
          ctx.strokeStyle = m.color;
          ctx.globalAlpha = frac * 0.88;
          ctx.lineWidth = 1.4 + frac * 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.trail[t].x, m.trail[t].y);
          ctx.lineTo(m.trail[t + 1].x, m.trail[t + 1].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      drawFourPointStar(ctx, m.x, m.y, 5.4, m.age * 7, m.color, 1, pal.starOutline);
    }

    for (const f of flowers) drawMeteorFlower(ctx, f);

    for (const p of sparks) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      drawFourPointStar(ctx, p.x, p.y, p.r * 1.45, p.age * 5, p.color, alpha);
    }

    drawGlassBottle(ctx, jar, pal, caught, shaking ? shakeElapsed / SHAKE_DURATION : 0, now, fullBox);

    ctx.restore();
    raf = requestAnimationFrame(step);
  }

  function syncAnimation() {
    cancelAnimationFrame(raf);
    if (destroyed || document.hidden || !visible) return;
    lastTime = performance.now();
    raf = requestAnimationFrame(step);
  }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncAnimation();
  });
  viewport.observe(wrap);
  document.addEventListener('visibilitychange', syncAnimation);
  syncAnimation();

  return {
    setHint(text) {
      customHint = text;
      updateHud();
    },
    getFilled() {
      return filled;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      viewport.disconnect();
      document.removeEventListener('visibilitychange', syncAnimation);
      canvas.width = canvas.height = 0;
      listenTarget.removeEventListener('pointermove', onPointerMove);
      listenTarget.removeEventListener('pointerdown', onPointerDown);
      listenTarget.removeEventListener('pointerleave', onPointerLeave);
      wrap.remove();
    },
  };
}
