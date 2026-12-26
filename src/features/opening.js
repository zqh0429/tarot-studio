import { $ } from '../core/dom.js';
import { lang } from '../core/i18n.js';
import { mountStarJar } from './star-jar.js';

function withTimeout(promise, ms) {
  return Promise.race([
    promise.catch(() => null),
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}

export async function runOpeningRitual(stages) {
  const cover = $('cover');
  if (!cover) {
    await Promise.allSettled(stages.map((s) => s.run()));
    return;
  }
  const fill = $('coverFill');
  const status = $('coverStatus');
  const zh = lang === 'zh';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startedAt = performance.now();

  let currentPct = 12;
  let targetPct = 18;
  let raf = 0;
  let closed = false;
  const coverJar = reduced ? null : mountStarJar(cover, { overlay: true });

  function setProgress(pct, label) {
    targetPct = Math.max(targetPct, Math.min(100, pct));
    if (label && status) status.textContent = label;
  }

  function animateMeter() {
    if (closed) return;
    currentPct += (targetPct - currentPct) * 0.18;
    if (Math.abs(targetPct - currentPct) < 0.2) currentPct = targetPct;
    if (fill) fill.style.transform = `scaleX(${(currentPct / 100).toFixed(4)})`;
    raf = requestAnimationFrame(animateMeter);
  }
  if (!reduced) raf = requestAnimationFrame(animateMeter);

  // Only the active table blocks entry. Other views fetch their own art on demand.
  const total = stages.length;
  let done = 0;
  const bump = (zhText, enText) => {
    done++;
    setProgress(16 + Math.round((done / total) * 78), zh ? zhText : enText);
  };

  setProgress(18, zh ? '正在铺展羊皮纸与星轨…' : 'Unfurling parchment & celestial rings…');

  const work = Promise.allSettled([
    ...stages.map((stage) =>
      Promise.resolve()
        .then(() => stage.run())
        .catch(() => null)
        .finally(() => bump(stage.zh, stage.en)),
    ),
  ]);

  // Cap waiting at 2.5s so slow networks never trap the reader; remaining tasks finish silently.
  await withTimeout(work, 2500);
  setProgress(100, zh ? '仪式已备 · 请入画室' : 'Sanctuary ready');

  const minDuration = reduced ? 0 : 680;
  const elapsed = performance.now() - startedAt;
  if (elapsed < minDuration) {
    await new Promise((r) => setTimeout(r, minDuration - elapsed));
  }

  closed = true;
  cancelAnimationFrame(raf);
  if (fill) fill.style.transform = 'scaleX(1)';

  if (reduced) {
    coverJar?.destroy();
    cover.classList.add('gone');
    return;
  }
  cover.classList.add('leaving');
  setTimeout(() => {
    coverJar?.destroy();
    cover.classList.add('gone');
  }, 520);
}
