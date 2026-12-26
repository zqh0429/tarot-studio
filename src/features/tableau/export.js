import { tr } from '../../core/i18n.js';
import { drawQR } from '../site-qr.js';

const THEMES = {
  rose: {
    bg: '#f5e2dc',
    vignette: '#e8c9bf',
    ink: '#472336',
    muted: '#7c4c5d',
    accent: '#9d4360',
    line: '#c9984c',
  },
  blue: {
    bg: '#dae7f1',
    vignette: '#c3d6e8',
    ink: '#1c3553',
    muted: '#486585',
    accent: '#234b79',
    line: '#a58c56',
  },
  sand: {
    bg: '#efe2ca',
    vignette: '#dfd0b0',
    ink: '#512e1d',
    muted: '#7d5638',
    accent: '#903f15',
    line: '#b48234',
  },
};

let layoutPromise = null;
export function loadTableauLayout() {
  return (layoutPromise ??= fetch('./data/tableau-layout.json', { credentials: 'omit' }).then((r) => {
    if (!r.ok) throw Error('tableau-layout');
    return r.json();
  }).catch((error) => {
    layoutPromise = null;
    throw error;
  }));
}

const imageCache = new Map();
export function loadTableauImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error('Failed to load ' + src));
    img.src = src;
  });
  p.catch(() => imageCache.delete(src));
  imageCache.set(src, p);
  return p;
}

// Safari-safe monochrome parchment-stone etching layer (computed once and cached forever).
// Preserves exact architectural luminance and warm-stone neutral balance so locked walls
// blend seamlessly into full-color walls with zero oval halos, while chromatic robes and
// props drop cleanly to antique monochrome line art.
let grayHallCache = null;
export function getGrayHall(hallImg) {
  if (grayHallCache) return grayHallCache;
  const c = document.createElement('canvas');
  c.width = hallImg.naturalWidth || 1600;
  c.height = hallImg.naturalHeight || 1200;
  const ctx = c.getContext('2d');
  ctx.drawImage(hallImg, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    const mr = Math.min(255, lum * 1.035);
    const mg = Math.min(255, lum * 1.005);
    const mb = Math.min(255, lum * 0.925);
    px[i] = mr * 0.94 + r * 0.06;
    px[i + 1] = mg * 0.94 + g * 0.06;
    px[i + 2] = mb * 0.94 + b * 0.06;
  }
  ctx.putImageData(data, 0, 0);
  grayHallCache = c;
  return c;
}

// Pre-composite the entire Grand Hall (parchment-stone locked + soft-feathered full-color unlocked)
// onto a single bitmap ONCE per state change so live pan/zoom/hover runs at 60fps.
export function buildHallComposite(layout, hallImg, unlockedIds, { bg = '#f5e2dc', showLocked = true } = {}) {
  const w = hallImg.naturalWidth || 1600;
  const h = hallImg.naturalHeight || 1200;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const gray = getGrayHall(hallImg);
  ctx.globalAlpha = showLocked ? 1 : 0.22;
  ctx.drawImage(gray, 0, 0, w, h);
  ctx.globalAlpha = 1;

  if (unlockedIds.size > 0) {
    const mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const mctx = mask.getContext('2d');
    const sx = w / layout.viewBox.w;
    const sy = h / layout.viewBox.h;

    for (const item of layout.cards) {
      if (!unlockedIds.has(item.id)) continue;
      const cx = item.cx * sx;
      const cy = item.cy * sy;
      const rx = item.rx * sx * 1.04;
      const ry = item.ry * sy * 1.04;
      mctx.save();
      mctx.translate(cx, cy);
      mctx.scale(rx, ry);
      const grad = mctx.createRadialGradient(0, 0, 0.35, 0, 0, 1);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.6, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.82, 'rgba(255,255,255,0.52)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = grad;
      mctx.beginPath();
      mctx.arc(0, 0, 1, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    }

    mctx.globalCompositeOperation = 'source-in';
    mctx.drawImage(hallImg, 0, 0, w, h);
    ctx.drawImage(mask, 0, 0, w, h);
    mask.width = 0;
  }
  return out;
}

export async function renderTableauPoster({
  entries,
  tone = 'rose',
  period = '',
  showLocked = true,
  siteUrl = 'myarcana.cc.cd',
  current = () => true,
}) {
  const pal = THEMES[tone] || THEMES.rose;
  const [layout, hallImg, frameImg] = await Promise.all([
    loadTableauLayout(),
    loadTableauImage('./art/tableau/hall-master.webp'),
    loadTableauImage(`./art/tableau/frame-${tone}.webp`),
  ]);

  if(!current())return;
  // Crisp 2x Retina poster: 4:3 framed Grand Hall + centered URL & transparent QR outside bottom of frame.
  const W = 2200;
  const H = 1880;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1) Outer theme parchment background
  const bgGrad = ctx.createRadialGradient(W / 2, H * 0.44, 120, W / 2, H * 0.5, W * 0.74);
  bgGrad.addColorStop(0, pal.bg);
  bgGrad.addColorStop(1, pal.vignette);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = pal.line + '55';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // 2) Pre-composited Grand Hall inside the bespoke theme frame window
  const fx = 60;
  const fy = 44;
  const fw = 2080;
  const fh = 1560;
  const win = layout.window;
  const wx = fx + win.left * fw;
  const wy = fy + win.top * fh;
  const ww = win.width * fw;
  const wh = win.height * fh;

  const unlocked = new Set(entries.filter((e) => e.first).map((e) => e.id));
  const composite = buildHallComposite(layout, hallImg, unlocked, { bg: pal.bg, showLocked });

  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, ww, wh);
  ctx.clip();
  ctx.drawImage(composite, wx, wy, ww, wh);
  composite.width = 0;
  ctx.restore();

  // 3) Theme Mucha decorative frame (ONLY in export poster!)
  ctx.drawImage(frameImg, fx, fy, fw, fh);

  // 4) Centered outer-bottom lockup OUTSIDE the frame: transparent QR + website URL + count
  const footerCenterY = fy + fh + (H - (fy + fh)) / 2;
  const qrModule = 5;
  const qrSize = 33 * qrModule;
  const gap = 30;
  const count = unlocked.size;
  const titleLine = siteUrl;
  const metaLine = `ARCANA${period ? ' · ' + period : ''} · ✦ ${count} / 78`;
  const subLine = tr('扫描或访问，点亮你的塔罗众牌圣殿|Scan or visit to illuminate your Arcana Grand Hall');

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  ctx.font = '600 44px Georgia, "Songti SC", "STSong", serif';
  const wTitle = ctx.measureText(titleLine).width;
  ctx.font = '500 28px Georgia, "Songti SC", "STSong", serif';
  const wMeta = ctx.measureText(metaLine).width;
  ctx.font = '400 22px "Songti SC", "STSong", Georgia, serif';
  const wSub = ctx.measureText(subLine).width;

  const textWidth = Math.max(wTitle, wMeta, wSub);
  const lockupWidth = qrSize + gap + textWidth;
  const startX = Math.round((W - lockupWidth) / 2);
  const qrY = Math.round(footerCenterY - qrSize / 2);

  ctx.strokeStyle = pal.line + '66';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(startX - 150, footerCenterY);
  ctx.lineTo(startX - 34, footerCenterY);
  ctx.moveTo(startX + lockupWidth + 34, footerCenterY);
  ctx.lineTo(startX + lockupWidth + 150, footerCenterY);
  ctx.stroke();

  drawQR(ctx, startX, qrY, qrModule, pal.ink);

  const textX = startX + qrSize + gap;
  ctx.fillStyle = pal.ink;
  ctx.font = '600 44px Georgia, "Songti SC", "STSong", serif';
  ctx.fillText(titleLine, textX, footerCenterY - 36);

  ctx.fillStyle = pal.accent;
  ctx.font = '500 28px Georgia, "Songti SC", "STSong", serif';
  ctx.fillText(metaLine, textX, footerCenterY + 10);

  ctx.fillStyle = pal.muted;
  ctx.font = '400 22px "Songti SC", "STSong", Georgia, serif';
  ctx.fillText(subLine, textX, footerCenterY + 48);

  try {
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } finally {
    canvas.width = 0;
  }
}
