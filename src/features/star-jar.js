import { reduceMotion } from '../core/dom.js';
import { tr } from '../core/i18n.js';

const CAPACITY = 16; // ~20s per full jar at escalating spawn rate

const PALETTES = {
  rose: {
    bgTop: '#24101f',
    bgBot: '#3c1b2f',
    rim: '#f1cc90',
    glass: 'rgba(255, 238, 242, 0.22)',
    glassEdge: 'rgba(248, 212, 166, 0.78)',
    glow: '#e06c96',
    liquid: ['#b7436b', '#e27ca0', '#f7d79a'],
    stars: ['#fff6d6', '#f7d590', '#f6b3cb'],
    flowers: ['#e86895', '#f5a5be', '#f7da95', '#c87cdd', '#fff2e8'],
  },
  blue: {
    bgTop: '#0e1b30',
    bgBot: '#1b3154',
    rim: '#e7cc94',
    glass: 'rgba(222, 242, 255, 0.22)',
    glassEdge: 'rgba(226, 206, 158, 0.78)',
    glow: '#62a3e8',
    liquid: ['#255b99', '#67a9eb', '#ebd298'],
    stars: ['#fff8df', '#c2e2ff', '#f0d69a'],
    flowers: ['#589be8', '#9fd2ff', '#f3d997', '#7db6f5', '#f0f8ff'],
  },
  sand: {
    bgTop: '#27170d',
    bgBot: '#432716',
    rim: '#f2cc84',
    glass: 'rgba(255, 244, 222, 0.22)',
    glassEdge: 'rgba(244, 206, 134, 0.8)',
    glow: '#e08940',
    liquid: ['#ae5323', '#e09145', '#f7da8c'],
    stars: ['#fff7d4', '#f7d07c', '#f4a868'],
    flowers: ['#e38239', '#f3b362', '#f8de93', '#cd5c34', '#fff5dc'],
  },
};

function getPalette() {
  const tone = document.documentElement.dataset.tone || 'rose';
  return PALETTES[tone] || PALETTES.rose;
}

function drawFourPointStar(ctx, x, y, r, rot, color, alpha = 1) {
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
  ctx.restore();
}

function drawMeteorFlower(ctx, f) {
  const p = f.age / f.life;
  const open = Math.min(1, p * 2.6);
  const fade = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
  const radius = f.maxR * (0.32 + 0.68 * Math.sin((open * Math.PI) / 2));
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot + f.age * f.spin);
  ctx.globalAlpha = fade;

  // Soft outer floral aura
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.45);
  aura.addColorStop(0, f.color);
  aura.addColorStop(0.55, f.color + '55');
  aura.addColorStop(1, f.color + '00');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // 6 luminous star-flower petals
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

  // Bright pearl core
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.8, radius * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function traceJarBody(ctx) {
  // Centered at (0, 0) in jar-local space; mouth sits at y = -28, bottom at y = +24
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

function drawGlassBottle(ctx, jar, pal, caught, shakeProgress, now) {
  const fillRatio = Math.min(1, caught / CAPACITY);
  const shakeAngle =
    shakeProgress > 0
      ? Math.sin(shakeProgress * Math.PI * 11) * 0.34 * (1 - shakeProgress * 0.18)
      : 0;
  const bounceY = shakeProgress > 0 ? Math.abs(Math.sin(shakeProgress * Math.PI * 11)) * -4 : 0;

  ctx.save();
  ctx.translate(jar.x, jar.y + bounceY);
  ctx.rotate(jar.tilt + shakeAngle);

  // Warm ambient glow behind jar as it fills
  if (fillRatio > 0.05 || shakeProgress > 0) {
    const glowR = 26 + fillRatio * 18 + (shakeProgress > 0 ? 12 : 0);
    const glow = ctx.createRadialGradient(0, 4, 2, 0, 4, glowR);
    glow.addColorStop(0, pal.glow + (shakeProgress > 0 ? '99' : '55'));
    glow.addColorStop(1, pal.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 4, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Interior clip: rising starlight fluid + collected stars resting inside
  ctx.save();
  traceJarBody(ctx);
  ctx.clip();

  // Subtle tinted glass interior
  ctx.fillStyle = pal.glass;
  ctx.fillRect(-24, -28, 48, 56);

  if (fillRatio > 0) {
    const topY = 23 - fillRatio * 36;
    const liq = ctx.createLinearGradient(0, topY, 0, 25);
    liq.addColorStop(0, pal.liquid[2] + 'aa');
    liq.addColorStop(0.45, pal.liquid[1] + 'bb');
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

  // Tiny twinkling captured stars nestled inside the jar
  for (let i = 0; i < jar.inside.length; i++) {
    const s = jar.inside[i];
    const swirl = shakeProgress > 0 ? Math.sin(now * 0.03 + i) * 5 : 0;
    const bob = Math.sin(now * 0.004 + s.phase) * 1.1;
    const twinkle = 0.72 + 0.28 * Math.sin(now * 0.007 + s.phase);
    drawFourPointStar(
      ctx,
      s.x + swirl,
      s.y + bob - (shakeProgress > 0 ? shakeProgress * 8 : 0),
      s.r,
      s.rot + (shakeProgress > 0 ? now * 0.01 : 0),
      s.color,
      twinkle,
    );
  }
  ctx.restore();

  // Glass silhouette stroke
  traceJarBody(ctx);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.glassEdge;
  ctx.stroke();

  // Specular crescent reflection on left glass wall
  ctx.strokeStyle = 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.5, -7);
  ctx.bezierCurveTo(-15, 2, -14, 11, -9.5, 16);
  ctx.stroke();

  // Flared bottle mouth lip
  ctx.fillStyle = 'rgba(255,250,242,0.22)';
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-10.5, -29.5, 21, 4.5, 2.2);
  ctx.fill();
  ctx.stroke();

  // Mouth sparkle aura when nearly full or shaking
  if (caught >= CAPACITY - 3 || shakeProgress > 0) {
    const pulse = 0.45 + 0.55 * Math.sin(now * 0.014);
    drawFourPointStar(ctx, 0, -29, 4 + pulse * 3, now * 0.003, pal.rim, 0.85);
  }

  ctx.restore();
}

export function mountStarJar(container, { compact = false, overlay = false, hint = '' } = {}) {
  if (!container) return { destroy() {}, setHint() {}, getFilled: () => 0 };

  const wrap = document.createElement('div');
  wrap.className = `starJarWrap${compact ? ' compact' : ''}${overlay ? ' overlay' : ''}`;
  const height = compact ? 152 : 196;

  wrap.innerHTML = `<canvas class="starJarCanvas" aria-label="${tr('接住掉落的小星星小游戏|Catch falling stars mini-game')}"></canvas>${
    overlay
      ? ''
      : `<div class="starJarHud"><span class="starJarHint"></span><span class="starJarCount"></span></div>`
  }`;
  container.append(wrap);

  const canvas = wrap.querySelector('canvas');
  const hintEl = wrap.querySelector('.starJarHint');
  const countEl = wrap.querySelector('.starJarCount');
  const ctx = canvas.getContext('2d');

  let width = 320;
  let ch = overlay ? container.clientHeight || window.innerHeight : height;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let destroyed = false;
  let raf = 0;

  function resize() {
    if (destroyed) return;
    const rect = wrap.getBoundingClientRect();
    width = Math.max(220, Math.round(rect.width || container.clientWidth || 320));
    ch = overlay ? Math.max(260, Math.round(rect.height || window.innerHeight)) : height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(ch * dpr);
    if (!overlay) canvas.style.height = ch + 'px';
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(wrap);

  const jar = {
    x: width / 2,
    y: ch - 44,
    tx: width / 2,
    ty: ch - 44,
    tilt: 0,
    pointerActive: false,
    inside: [],
  };

  let caught = 0;
  let filled = 0;
  let shaking = false;
  let shakeElapsed = 0;
  const SHAKE_DURATION = 0.58;
  let elapsed = 0;
  let spawnAcc = 0;
  let lastTime = performance.now();
  let customHint = hint;

  const stars = [];
  const meteors = [];
  const flowers = [];
  const sparks = [];
  const ambient = Array.from({ length: overlay ? 28 : 22 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
  }));

  function updateHud() {
    if (!hintEl || !countEl) return;
    hintEl.textContent =
      customHint ||
      (shaking
        ? tr('✦ 满瓶星光即将绽放…|✦ Star jar brimming…')
        : tr('移动鼠标变玻璃瓶接住星星 · 满瓶绽放流星花|Move pointer to catch stars in the glass jar'));
    countEl.textContent =
      filled > 0
        ? tr(`已满 ${filled} 瓶 · ${caught}/${CAPACITY}|${filled} filled · ${caught}/${CAPACITY}`)
        : `${caught} / ${CAPACITY} ✦`;
  }
  updateHud();

  function moveTarget(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    jar.pointerActive = true;
    jar.tx = Math.max(24, Math.min(width - 24, clientX - rect.left));
    jar.ty = Math.max(40, Math.min(ch - 26, clientY - rect.top));
  }

  const onPointerMove = (e) => moveTarget(e.clientX, e.clientY);
  const onPointerDown = (e) => {
    moveTarget(e.clientX, e.clientY);
    if (!overlay && canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    }
  };
  const onPointerLeave = () => {
    jar.pointerActive = false;
  };

  const listenTarget = overlay ? container : canvas;
  listenTarget.addEventListener('pointermove', onPointerMove);
  listenTarget.addEventListener('pointerdown', onPointerDown);
  listenTarget.addEventListener('pointerleave', onPointerLeave);

  function spawnStar(pal) {
    const speedBoost = 1 + Math.min(0.45, elapsed * 0.015);
    stars.push({
      x: 22 + Math.random() * Math.max(40, width - 44),
      y: -12,
      vy: (56 + Math.random() * 44) * speedBoost,
      vx: (Math.random() - 0.5) * 14,
      swayAmp: 8 + Math.random() * 14,
      swayFreq: 1.4 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      r: 5.5 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.2,
      color: pal.stars[Math.floor(Math.random() * pal.stars.length)],
      trail: [],
    });
  }

  function addCatchSparks(x, y, pal) {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI + Math.random() * Math.PI;
      const spd = 34 + Math.random() * 68;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        r: 1.6 + Math.random() * 2.2,
        age: 0,
        life: 0.42 + Math.random() * 0.26,
        color: pal.flowers[Math.floor(Math.random() * pal.flowers.length)],
      });
    }
  }

  function eruptMeteorFlowers(pal) {
    // Compute exact rotated bottle mouth coordinates
    const mx = jar.x + Math.sin(jar.tilt) * 29;
    const my = jar.y - Math.cos(jar.tilt) * 29;
    const count = compact ? 18 : 24;
    for (let i = 0; i < count; i++) {
      const spread = ((i / (count - 1)) - 0.5) * 1.38 + (Math.random() - 0.5) * 0.14;
      const angle = -Math.PI / 2 + spread + jar.tilt * 0.45;
      const speed = (compact ? 175 : 215) + Math.random() * 140;
      const color = pal.flowers[i % pal.flowers.length];
      meteors.push({
        x: mx + (Math.random() - 0.5) * 6,
        y: my,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        age: 0,
        burstAt: 0.34 + Math.random() * 0.34,
        trail: [],
      });
    }
    // Mouth celebratory flash sparks
    for (let i = 0; i < 20; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 70 + Math.random() * 130;
      sparks.push({
        x: mx,
        y: my,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: 2 + Math.random() * 2.5,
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

  // Seed 3 initial falling stars right away so the box feels alive at frame 0
  const initPal = getPalette();
  for (let i = 0; i < 3; i++) {
    spawnStar(initPal);
    stars[i].y = 14 + i * 26;
  }

  function step(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    const pal = getPalette();
    const slow = reduceMotion.matches;

    // Gentle idle glide when pointer is outside the box
    if (!jar.pointerActive) {
      jar.tx = width * (0.5 + 0.24 * Math.sin(elapsed * 0.65));
      jar.ty = ch - (compact ? 38 : 44);
    }
    const prevX = jar.x;
    jar.x += (jar.tx - jar.x) * Math.min(1, dt * 16);
    jar.y += (jar.ty - jar.y) * Math.min(1, dt * 16);
    const vx = (jar.x - prevX) / dt;
    const targetTilt = Math.max(-0.28, Math.min(0.28, vx * 0.00055));
    jar.tilt += (targetTilt - jar.tilt) * Math.min(1, dt * 12);

    // Escalate star density gradually as loading time increases (~20s per jar)
    const spawnRate = (slow ? 0.7 : 1.08 + Math.min(2.35, elapsed * 0.095));
    spawnAcc += dt * spawnRate;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      if (stars.length < 36) spawnStar(pal);
    }

    // Handle bottle shake → meteor-flower burst
    if (shaking) {
      shakeElapsed += dt;
      if (shakeElapsed >= SHAKE_DURATION) {
        eruptMeteorFlowers(pal);
      }
    }

    // Mouth catch zone
    const mouthX = jar.x + Math.sin(jar.tilt) * 28;
    const mouthY = jar.y - Math.cos(jar.tilt) * 28;

    // Update falling stars
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();

      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(elapsed * s.swayFreq + s.phase) * s.swayAmp) * dt;
      s.rot += s.spin * dt;

      // Subtle magnetic pull when close to the open bottle mouth
      const dx = mouthX - s.x;
      const dy = mouthY - s.y;
      const dist = Math.hypot(dx, dy);
      if (!shaking && dist < 56) {
        s.x += dx * dt * 5.2;
        s.y += dy * dt * 4.5;
      }

      if (!shaking && dist < 24) {
        stars.splice(i, 1);
        caught++;
        // Place a twinkling mini-star nestled inside the jar belly
        const row = Math.min(1, caught / CAPACITY);
        const maxSpan = 6 + (1 - Math.abs(row - 0.45)) * 7;
        jar.inside.push({
          x: (Math.random() - 0.5) * maxSpan * 1.7,
          y: 19 - row * 28 + (Math.random() - 0.5) * 4,
          r: 2.6 + Math.random() * 1.9,
          rot: Math.random() * Math.PI,
          phase: Math.random() * Math.PI * 2,
          color: s.color,
        });
        addCatchSparks(mouthX, mouthY, pal);
        if (caught >= CAPACITY) {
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

    // Update shooting meteors leaving bottle mouth → blooming into theme flowers
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.age += dt;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 10) m.trail.shift();
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 260 * dt;
      if (m.age >= m.burstAt || m.vy > -18 || m.y < 18) {
        flowers.push({
          x: Math.max(14, Math.min(width - 14, m.x)),
          y: Math.max(16, Math.min(ch - 20, m.y)),
          color: m.color,
          maxR: (compact ? 11 : 14) + Math.random() * 9,
          petals: Math.random() > 0.4 ? 6 : 5,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.4,
          age: 0,
          life: 0.95 + Math.random() * 0.45,
        });
        // Petals shed micro-sparks
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6 + Math.random() * 0.5;
          const spd = 24 + Math.random() * 48;
          sparks.push({
            x: m.x,
            y: m.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 1.5 + Math.random() * 1.6,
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

    // Render frame
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, ch);

    if (!overlay) {
      const bg = ctx.createLinearGradient(0, 0, 0, ch);
      bg.addColorStop(0, pal.bgTop);
      bg.addColorStop(1, pal.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, ch);

      // Subtle Mucha nocturnal horizon halo
      const halo = ctx.createRadialGradient(width / 2, ch * 0.92, 6, width / 2, ch * 0.92, width * 0.58);
      halo.addColorStop(0, pal.glow + '30');
      halo.addColorStop(1, pal.glow + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, ch);
    }

    // Background twinkling stardust
    for (const a of ambient) {
      const alpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.0022 + a.phase));
      ctx.fillStyle = pal.stars[0];
      ctx.globalAlpha = overlay ? alpha * 0.55 : alpha;
      ctx.beginPath();
      ctx.arc(a.x * width, a.y * ch, a.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Falling stars with soft tails
    for (const s of stars) {
      if (s.trail.length > 1) {
        for (let t = 0; t < s.trail.length - 1; t++) {
          const frac = (t + 1) / s.trail.length;
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = frac * 0.35;
          ctx.lineWidth = Math.max(0.8, s.r * 0.28 * frac);
          ctx.beginPath();
          ctx.moveTo(s.trail[t].x, s.trail[t].y);
          ctx.lineTo(s.trail[t + 1].x, s.trail[t + 1].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // Subtle glow
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.1);
      g.addColorStop(0, s.color + '88');
      g.addColorStop(1, s.color + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      drawFourPointStar(ctx, s.x, s.y, s.r, s.rot, s.color, 0.96);
    }

    // Shooting meteors
    for (const m of meteors) {
      if (m.trail.length > 1) {
        for (let t = 0; t < m.trail.length - 1; t++) {
          const frac = (t + 1) / m.trail.length;
          ctx.strokeStyle = m.color;
          ctx.globalAlpha = frac * 0.85;
          ctx.lineWidth = 1.2 + frac * 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.trail[t].x, m.trail[t].y);
          ctx.lineTo(m.trail[t + 1].x, m.trail[t + 1].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      drawFourPointStar(ctx, m.x, m.y, 5.2, m.age * 7, '#fffaf0', 1);
    }

    // Blooming theme-colored meteor-flowers
    for (const f of flowers) drawMeteorFlower(ctx, f);

    // Twinkling catch & burst sparks
    for (const p of sparks) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      drawFourPointStar(ctx, p.x, p.y, p.r * 1.45, p.age * 5, p.color, alpha);
    }

    // Glass bottle cursor
    drawGlassBottle(ctx, jar, pal, caught, shaking ? shakeElapsed / SHAKE_DURATION : 0, now);

    ctx.restore();
    raf = requestAnimationFrame(step);
  }

  raf = requestAnimationFrame(step);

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
      listenTarget.removeEventListener('pointermove', onPointerMove);
      listenTarget.removeEventListener('pointerdown', onPointerDown);
      listenTarget.removeEventListener('pointerleave', onPointerLeave);
      wrap.remove();
    },
  };
}
