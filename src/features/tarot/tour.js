import { $, set } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';

export const tourSteps = [
  [
    '#topics,#question',
    '先选定你的问题|Start with your question',
    '先点选提问主题，或直接在输入框写下心里想问的事（也可留空）——指引中每一步都可以直接点击操作。|Choose a topic or type your question right now (or leave it blank)—every step in this tour is live and clickable.',
  ],
  [
    '#spreadOpts',
    '找到合适的牌阵|Choose a spread',
    '单张适合聚焦一件事；多张牌阵会提示每个牌位含义，现在就可以点开切换。|One card focuses on one question; larger spreads guide each position—open the menu anytime to switch.',
  ],
  [
    '#jointTools',
    '把星盘带入解读|Add your chart',
    '建立本命星盘后，可在这里随时开启或关闭星盘联读。|Create a chart in My profile, then toggle whether to include it right here.',
  ],
  [
    '.arc-hit',
    '凭直觉选牌|Draw your cards',
    '轻点或滑动扇形牌组预选，再点一次浮起的牌确认；竖屏也能顺畅抽牌。|Tap or slide to preview, then tap the raised card again to draw. Portrait works too.',
  ],
  [
    '#shuffle',
    '随时重新洗牌|Shuffle anytime',
    '随时点击「重新洗牌」开始新一轮；也可以随时直接改问题或换牌阵，确认后自动重新开始。|Click “Shuffle again” anytime for a fresh round, or edit your question/spread directly to restart.',
  ],
  [
    '#styles',
    '挑一套喜欢的牌面|Choose your artwork',
    '随时切换画风不会改变抽到的牌；翻牌后还可以保存记录，或开启 AI 解读。|Switching artwork keeps your cards. After a draw, save the reading or request an AI interpretation.',
  ],
  [
    '#pairNav',
    '双人合盘|Paired tarot',
    '邀请另一位伙伴各自独立抽牌，配对完成后一同揭晓合盘解读。|Invite a partner to draw independently and reveal a shared reading together.',
  ],
  [
    '#answersNav',
    '翻开答案之书|Book of Answers',
    '想好一个问题，随时点进去翻一页，读一句给自己的提示。|Hold a question in mind and open a page for a short reflection.',
  ],
  [
    '#guideNav',
    '查阅知识库|Explore the library',
    '在这里查牌义、看牌阵图，也可以直接把喜欢的牌阵带回牌桌。|Look up meanings, explore diagrams and use any spread at the table.',
  ],
  [
    '#dailyNav',
    '每日一牌|Daily draw',
    '给今天留一张牌，揭晓寄语后还可以制作分享海报。|Draw a card for today and create a poster to share.',
  ],
  [
    '#letterNav',
    '星月来信|Letters from the Stars',
    '把每日一牌和保存的问题连成星图。想收到一封信时，可以自己决定让 AI 读到哪些记录。|See your day as a constellation and choose which entries to include in an AI letter.',
  ],
  [
    '#albumNav',
    '塔罗图鉴|Card collection',
    '每次翻牌都会点亮图鉴。点「导出与分享」，就能把本月或全部点亮的牌做成海报。|Draws light up your collection. Use Export & share to make a monthly or all-time poster.',
  ],
  [
    '#skyNav',
    '星盘|Birth chart',
    '查看本命星盘，点选任意行星阅读解说与相位。|Open your natal chart and select a planet to explore its meaning.',
  ],
  [
    '#journalNav',
    '回看你的日记|Your journal',
    '这里能找到主动保存的解读。记录只保存在当前浏览器里。|Revisit readings you saved locally in this browser.',
  ],
  [
    '#profileNav',
    '我的档案|My profile',
    '在塔罗日历按日期回看每日一牌，或在个人信息里填写与修改出生资料。|Revisit daily cards in your calendar or edit your birth details.',
  ],
];

export function labelTour() {
  set('tourStart', tr('✧  新手指引|✧  Take a tour'));
  set('toIntent', tr('主题与牌阵 ↓|Topics & spreads ↓'));
  set('toTable', tr('↑ 回到牌桌|↑ Back to cards'));
}

let wired = false;
let launch = null;

function measureTarget(selector) {
  let nodes = [...document.querySelectorAll(selector)].filter(
    (el) => el.getClientRects().length > 0,
  );
  if (!nodes.length && selector.endsWith('Nav')) {
    const toggle = $('menuToggle');
    if (toggle && !toggle.disabled && toggle.getClientRects().length > 0) nodes = [toggle];
  }
  if (!nodes.length) return null;
  const rects = nodes.map((el) => el.getBoundingClientRect());
  const left = Math.min(...rects.map((b) => b.left));
  const top = Math.min(...rects.map((b) => b.top));
  const right = Math.max(...rects.map((b) => b.right));
  const bottom = Math.max(...rects.map((b) => b.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function initTour() {
  if (wired) return;
  wired = true;
  const dialog = $('tour'),
    tip = $('tip'),
    halo = $('halo');
  let index = 0,
    frame = 0;

  $('toIntent').onclick = () => $('intent').scrollIntoView({ block: 'start' });
  $('toTable').onclick = () => $('drawTitle').scrollIntoView({ block: 'start' });

  function scrollToStep() {
    if (!dialog.open) return;
    const r = measureTarget(tourSteps[index][0]);
    if (!r) return;
    const w = dialog.clientWidth || window.innerWidth;
    const h = dialog.clientHeight || window.innerHeight;
    const th = tip.offsetHeight,
      tw = tip.offsetWidth,
      gap = 20;
    const side = w >= r.width + tw + 72;
    const area = side ? h : Math.max(140, h - th - gap);
    const above =
      !side && r.top + window.scrollY > document.documentElement.scrollHeight - h + area - 8;
    const offset = above ? th + gap : 0;
    if (r.top < offset + 10 || r.bottom > offset + area - 10) {
      const targetHeight = Math.min(r.height, area - 24);
      window.scrollBy({
        top: r.top - offset - Math.max(14, (area - targetHeight) / 2),
        behavior: 'instant',
      });
    }
  }

  function placeOverlay() {
    if (!dialog.open) return;
    const w = dialog.clientWidth || window.innerWidth;
    const h = dialog.clientHeight || window.innerHeight;
    const th = tip.offsetHeight,
      tw = tip.offsetWidth,
      gap = 20;
    const r = measureTarget(tourSteps[index][0]);
    if (!r || r.bottom < 4 || r.top > h - 4 || r.right < 4 || r.left > w - 4) {
      halo.hidden = true;
      tip.style.left =
        Math.max(10, Math.min(w - tw - 14, w > 640 ? w - tw - 18 : (w - tw) / 2)) + 'px';
      tip.style.top = Math.max(10, h - th - 14) + 'px';
      return;
    }
    halo.hidden = false;
    const left = Math.max(6, r.left - 6);
    const top = Math.max(6, r.top - 6);
    const right = Math.min(w - 6, r.right + 6);
    const bottom = Math.max(top + 12, Math.min(h - 6, r.bottom + 6));
    Object.assign(halo.style, {
      left: left + 'px',
      top: top + 'px',
      width: Math.max(12, right - left) + 'px',
      height: bottom - top + 'px',
    });

    const place = (n, max) => Math.max(10, Math.min(Math.max(10, max - 10), n));
    const rightSpace = w - right;
    const leftSpace = left;
    const canBeside = Math.max(leftSpace, rightSpace) >= tw + gap + 10;
    let x, y;
    if (canBeside) {
      x = rightSpace >= leftSpace ? right + gap : left - tw - gap;
      y = (top + bottom - th) / 2;
    } else if (h - bottom >= th + gap + 8) {
      x = (left + right - tw) / 2;
      y = bottom + gap;
    } else if (top >= th + gap + 8) {
      x = (left + right - tw) / 2;
      y = top - th - gap;
    } else {
      x = w - tw - 12;
      y = h - th - 12;
    }
    tip.style.left = place(x, w - tw) + 'px';
    tip.style.top = place(y, h - th) + 'px';
  }

  function schedulePlace() {
    if (!dialog.open || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      placeOverlay();
    });
  }

  function renderStepText(n) {
    const [, title, body] = tourSteps[n];
    set('progress', '✦   ' + String(n + 1).padStart(2, '0') + '  /  ' + tourSteps.length);
    set('tourTitle', tr(title));
    set('tourText', tr(body));
    set('tourPrev', tr('← 上一步|← Back'));
    set('tourExit', tr('跳过 ×|Skip ×'));
    set('tourNext', tr(n === tourSteps.length - 1 ? '回到牌桌|Finish' : '下一步 →|Next →'));
    $('tourPrev').disabled = n === 0;
  }

  function show(n) {
    if (n >= tourSteps.length) {
      dialog.close();
      if ($('readView').classList.contains('hidden')) $('readNav').click();
      $('readView').scrollIntoView({ block: 'start' });
      return;
    }
    const isNav = tourSteps[n][0].endsWith('Nav');
    if (!isNav && $('readView').classList.contains('hidden')) {
      $('readNav').click();
    }
    const showMenu = $('menuToggle').disabled || (isNav && !!$('siteMenu').querySelector(tourSteps[n][0]));
    $('siteMenu').hidden = !showMenu;
    $('menuToggle').setAttribute('aria-expanded', String(showMenu));
    index = n;
    renderStepText(n);
    scrollToStep();
    placeOverlay();
  }

  launch = () => {
    if (!dialog.open) dialog.show();
    show(0);
    $('tourNext').focus({ preventScroll: true });
  };

  $('tourStart').onclick = launch;
  $('tourExit').onclick = () => dialog.close();
  $('tourPrev').onclick = () => {
    if (index > 0) show(index - 1);
  };
  $('tourNext').onclick = () => show(index + 1);

  document.addEventListener('keydown', (e) => {
    if (!dialog.open || document.querySelector('dialog[open]:not(#tour)')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      dialog.close();
      return;
    }
    if (e.target?.matches?.('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + 1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      show(index - 1);
    }
  });

  dialog.onclose = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    $('siteMenu').hidden = !$('menuToggle').disabled;
    $('menuToggle').setAttribute('aria-expanded', String($('menuToggle').disabled));
    if (!$('readView').classList.contains('hidden')) {
      $('tourStart').focus({ preventScroll: true });
    }
  };

  window.addEventListener('resize', schedulePlace);
  window.addEventListener('scroll', schedulePlace, { capture: true, passive: true });
  document.addEventListener('input', schedulePlace, true);
  document.addEventListener('change', schedulePlace, true);
  document.addEventListener('click', (e) => {
    if (!dialog.open) return;
    if (e.target?.closest?.('#lang')) renderStepText(index);
    schedulePlace();
  });
}

export function startTour() {
  initTour();
  launch?.();
}
