import { $, esc } from '../core/dom.js';
import { tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { monthlyAlbum, albumOrder, albumLayout } from './archive-data.js';
import { cards, name } from './tarot/catalog.js';
import { faceArt } from './tarot/decks.js';
import { openAlbumCard } from './tarot/reading-detail.js';

function allTimeAlbum(daily, byDay) {
  const map = new Map();
  const mark = (id, day) => {
    if (!Number.isInteger(id) || id < 0 || id >= 78) return;
    const prev = map.get(id);
    if (!prev) map.set(id, { id, first: { day: day || '', time: 0 }, count: 1 });
    else {
      prev.count++;
      if (day && (!prev.first.day || day < prev.first.day)) prev.first.day = day;
    }
  };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('arcana.album.')) continue;
      const stored = JSON.parse(localStorage.getItem(k) || '{}');
      for (const [idStr, info] of Object.entries(stored || {})) {
        mark(Number(idStr), info?.day || k.slice(-7) + '-01');
      }
    }
  } catch {}
  for (const [day, rec] of Object.entries(daily || {})) {
    if (rec) mark(rec.id, day);
  }
  if (byDay) {
    for (const [day, info] of byDay.entries()) {
      for (const reading of info.readings || []) {
        for (const p of reading.picks || []) mark(p.id, day);
      }
    }
  }
  return Array.from({ length: 78 }, (_, id) => map.get(id) || { id, first: null, count: 0 });
}

export function albumMarkup() {
  return `<button id="openAlbum" aria-haspopup="dialog" aria-controls="cardAlbum">
    <span>✧　${tr('月度图鉴|Monthly collection')}</span>
    <i><i id="albumProgress"></i></i><b id="albumCount"></b><span aria-hidden="true">↗</span>
  </button>
  <dialog id="cardAlbum" aria-labelledby="albumTitle">
    <div class="albumHead">
      <div><h2 id="albumTitle">${tr('月度图鉴|Monthly collection')}</h2><div id="albumMonth"></div></div>
      <div class="albumHeadActions">
        <button id="albumCheck" class="ghost"></button>
        <button type="button" id="albumExportBtn" class="primary">✦ ${tr('导出海报|Export')}</button>
        <button id="albumClose" aria-label="${tr('关闭图鉴|Close collection')}" autofocus>×</button>
      </div>
    </div>
    <div class="albumModeBar">
      <div class="albumModeLeft">
        <div class="albumModeGroup" role="group" aria-label="${tr('图鉴视图|Collection view')}">
          <button type="button" data-album-view="tableau" aria-pressed="true">✦ ${tr('群像大厅|Grand Hall')}</button>
          <button type="button" data-album-view="grid" aria-pressed="false">${tr('经典卡格|Card grid')}</button>
        </div>
        <div class="albumModeGroup" role="group" aria-label="${tr('统计范围|Collection scope')}">
          <button type="button" data-album-scope="month" aria-pressed="true">${tr('本月|This month')}</button>
          <button type="button" data-album-scope="all" aria-pressed="false">${tr('总图鉴|All time')}</button>
        </div>
      </div>
      <div class="albumTools" id="albumGridTools" hidden>
        <div class="albumSort">
          <button data-order="first">${tr('获得顺序|First drawn')}</button>
          <button data-order="deck">${tr('塔罗牌顺序|Deck order')}</button>
        </div>
        <span id="albumLit"></span>
      </div>
    </div>
    <div id="albumTableau"></div>
    <div id="albumGrid" hidden></div>
    <div class="albumPager" id="albumPagerBar" hidden>
      <button id="albumPrev" aria-label="${tr('上一页|Previous page')}">←</button>
      <span id="albumPage" aria-live="polite" aria-atomic="true"></span>
      <button id="albumNext" aria-label="${tr('下一页|Next page')}">→</button>
    </div>
    <section id="albumExportSheet" class="tableauExportSheet" hidden aria-label="${tr('导出图鉴海报|Export collection poster')}">
      <div class="exportTop">
        <h3>✦ ${tr('导出全景图鉴海报|Export Grand Hall poster')}</h3>
        <button type="button" id="exportCloseBtn" class="ghost">${tr('返回图鉴|Back')} ×</button>
      </div>
      <div class="exportOptions">
        <div class="exportThemes" role="group" aria-label="${tr('选择外框主题|Frame theme')}">
          <button type="button" data-export-tone="rose">${tr('玫瑰画框|Rose')}</button>
          <button type="button" data-export-tone="blue">${tr('暮蓝画框|Blue')}</button>
          <button type="button" data-export-tone="sand">${tr('琥珀画框|Sand')}</button>
        </div>
        <label class="exportToggle">
          <input type="checkbox" id="exportShowLocked" checked />
          <span>${tr('未解锁保留石膏灰稿|Show locked silhouettes')}</span>
        </label>
      </div>
      <div class="exportPreviewBox" id="exportPreviewBox">
        <p class="fine">${tr('正在绘制高清图鉴海报…|Rendering high-res poster…')}</p>
      </div>
      <div class="exportActions">
        <a id="exportDownload" class="primary" download="arcana-collection.png">${tr('下载高清 PNG 海报|Download HD PNG')}</a>
      </div>
      <p class="exportTip">${tr('提示：手机端也可以直接长按上方海报保存到相册 · 底部已附网址与透明底二维码|Tip: On mobile you can also long-press the poster to save it.')}</p>
    </section>
  </dialog>`;
}

export function mountAlbum(today) {
  const dialog = $('cardAlbum'),
    grid = $('albumGrid'),
    gridTools = $('albumGridTools'),
    pagerBar = $('albumPagerBar'),
    tableauBox = $('albumTableau'),
    exportSheet = $('albumExportSheet'),
    exportPreviewBox = $('exportPreviewBox'),
    exportDownload = $('exportDownload'),
    exportShowLocked = $('exportShowLocked'),
    opener = $('openAlbum');
  const prev = $('albumPrev'),
    next = $('albumNext'),
    check = $('albumCheck');
  const sorts = dialog.querySelectorAll('[data-order]');
  const viewBtns = dialog.querySelectorAll('[data-album-view]');
  const scopeBtns = dialog.querySelectorAll('[data-album-scope]');
  const toneBtns = dialog.querySelectorAll('[data-export-tone]');

  const tiles = new Map();
  let monthlyEntries = [],
    allEntries = [],
    ordered = null,
    page = 0,
    size = 0,
    order = get('albumOrder', 'first') === 'deck' ? 'deck' : 'first',
    viewMode = get('albumView', 'tableau') === 'grid' ? 'grid' : 'tableau',
    scope = 'month',
    monthLabel = '',
    exportTone = document.documentElement.dataset.tone || 'rose',
    scene = null,
    scenePromise = null,
    exportToken = 0;

  function activeEntries() {
    return scope === 'all' ? allEntries : monthlyEntries;
  }
  function activePeriod() {
    return scope === 'all' ? tr('历史总图鉴|All-time') : monthLabel;
  }

  function tile({ id, first }) {
    if (tiles.has(id)) return tiles.get(id);
    const figure = document.createElement('figure');
    figure.dataset.id = id;
    figure.className = first ? 'lit' : 'unlit';
    const label = esc(name(cards[id]));
    const image = faceArt({ id }).replace('<img ', '<img decoding="async" draggable="false" ');
    const when = first ? '✦ ' + first.day.slice(5).replace('-', '/') : tr('未获得|Not drawn');
    figure.innerHTML = `${first ? `<button class="portrait" aria-label="${tr('查看详情|Inspect')} ${label}">${image}</button>` : `<div>${image}</div>`}
      <figcaption><span>${label}</span><time>${when}</time></figcaption>`;
    if (first) {
      figure.querySelector('button.portrait').onclick = (e) => {
        e.stopPropagation();
        const sourceList = ordered || activeEntries();
        const unlocked = sourceList.filter((c) => c.first);
        const idx = unlocked.findIndex((c) => c.id === id);
        if (idx >= 0) {
          openAlbumCard(unlocked, idx, {
            source: figure.querySelector('img'),
            period: activePeriod(),
          });
        }
      };
    }
    tiles.set(id, figure);
    return figure;
  }

  function paintGrid() {
    if (!dialog.open || viewMode !== 'grid' || !size) return;
    const pages = Math.ceil(ordered.length / size);
    page = Math.max(0, Math.min(page, pages - 1));
    grid.replaceChildren(...ordered.slice(page * size, (page + 1) * size).map(tile));
    $('albumPage').textContent = page + 1 + '  /  ' + pages;
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    for (const button of sorts)
      button.setAttribute('aria-pressed', String(order === button.dataset.order));
  }

  function layoutGrid() {
    if (!dialog.open || viewMode !== 'grid') return;
    const w = grid.clientWidth,
      h = grid.clientHeight;
    if (!w || !h) return;
    const box = albumLayout(w, h, page * size);
    const { cols, rows, gap, cardWidth } = box;
    grid.style.setProperty('--cols', cols);
    grid.style.setProperty('--rows', rows);
    grid.style.setProperty('--gap', gap + 'px');
    grid.style.setProperty('--cw', cardWidth + 'px');
    if (size === box.size) return;
    size = box.size;
    page = box.page;
    paintGrid();
  }

  async function ensureScene() {
    if (scene) return scene;
    scenePromise ??= import('./tableau/scene.js').then((m) => (scene = m.createTableauScene(tableauBox)));
    return scenePromise;
  }

  function syncHeaderCounts() {
    const list = activeEntries();
    const count = list.filter((c) => c.first).length;
    $('albumLit').textContent = '✦ ' + count + ' / 78';
    $('albumTitle').textContent =
      scope === 'all' ? tr('塔罗总图鉴|All-time collection') : tr('月度图鉴|Monthly collection');
    $('albumMonth').textContent =
      scope === 'all' ? tr('历史累计 · |All-time · ') + count + ' / 78' : monthLabel + ' · ' + count + ' / 78';
  }

  async function syncView() {
    const isTableau = viewMode === 'tableau';
    dialog.classList.toggle('tableauMode', isTableau);
    tableauBox.hidden = !isTableau;
    grid.hidden = isTableau;
    gridTools.hidden = isTableau;
    pagerBar.hidden = isTableau;
    for (const b of viewBtns) b.setAttribute('aria-pressed', String(b.dataset.albumView === viewMode));
    for (const b of scopeBtns) b.setAttribute('aria-pressed', String(b.dataset.albumScope === scope));
    syncHeaderCounts();

    if (isTableau) {
      resize.disconnect();
      const s = await ensureScene();
      await s.update(activeEntries(), activePeriod());
    } else {
      ordered = albumOrder(activeEntries(), order);
      tiles.clear();
      size = 0;
      resize.disconnect();
      resize.observe(grid);
      layoutGrid();
      requestAnimationFrame(() => layoutGrid());
    }
  }

  async function refreshExportPreview() {
    const token = ++exportToken;
    for (const b of toneBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.exportTone === exportTone));
    }
    exportPreviewBox.innerHTML = `<p class="fine">${tr('正在绘制高清图鉴海报…|Rendering high-res poster…')}</p>`;
    try {
      const { renderTableauPoster } = await import('./tableau/export.js');
      const dataUrl = await renderTableauPoster({
        entries: activeEntries(),
        tone: exportTone,
        period: activePeriod(),
        showLocked: exportShowLocked.checked,
        siteUrl: location.host && !location.host.startsWith('localhost') ? location.host : 'myarcana.cc.cd',
      });
      if (token !== exportToken || exportSheet.hidden) return;
      const img = document.createElement('img');
      img.src = dataUrl;
      img.alt = tr('塔罗众牌圣殿图鉴海报|Arcana Grand Hall collection poster');
      exportPreviewBox.replaceChildren(img);
      exportDownload.href = dataUrl;
      const slug = scope === 'all' ? 'all' : monthLabel.replace(/[^\dA-Za-z]+/g, '-').replace(/^-|-$/g, '') || 'month';
      exportDownload.download = `arcana-tableau-${slug}-${exportTone}.png`;
    } catch {
      if (token !== exportToken) return;
      exportPreviewBox.innerHTML = `<p class="fine">${tr('海报生成失败，请重试。|Could not render poster. Please try again.')}</p>`;
    }
  }

  const resize = new ResizeObserver(layoutGrid);
  opener.onclick = () => {
    exportSheet.hidden = true;
    dialog.showModal();
    syncView();
  };

  $('albumExportBtn').onclick = () => {
    exportTone = document.documentElement.dataset.tone || 'rose';
    exportSheet.hidden = false;
    refreshExportPreview();
  };
  $('exportCloseBtn').onclick = () => {
    exportSheet.hidden = true;
  };
  for (const b of toneBtns) {
    b.onclick = () => {
      if (b.dataset.exportTone === exportTone) return;
      exportTone = b.dataset.exportTone;
      refreshExportPreview();
    };
  }
  exportShowLocked.onchange = refreshExportPreview;

  for (const b of viewBtns) {
    b.onclick = () => {
      if (b.dataset.albumView === viewMode) return;
      viewMode = b.dataset.albumView;
      put('albumView', viewMode);
      syncView();
    };
  }
  for (const b of scopeBtns) {
    b.onclick = () => {
      if (b.dataset.albumScope === scope) return;
      scope = b.dataset.albumScope;
      page = 0;
      syncView();
    };
  }

  dialog.onclose = () => {
    if (dialog.open) return;
    exportSheet.hidden = true;
    resize.disconnect();
    scene?.destroy();
    if (opener.isConnected && !opener.closest('.hidden')) opener.focus({ preventScroll: true });
  };
  $('albumClose').onclick = () => dialog.close();
  check.onclick = () => {
    dialog.close();
    $('openDaily').click();
  };
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  };
  for (const button of sorts)
    button.onclick = () => {
      if (button.dataset.order === order) return;
      order = button.dataset.order;
      ordered = albumOrder(activeEntries(), order);
      page = 0;
      paintGrid();
      put('albumOrder', order);
    };
  function turn(step) {
    if (viewMode !== 'grid') return;
    if (step < 0 ? prev.disabled : next.disabled) return;
    const focusGrid = grid.contains(document.activeElement);
    page += step;
    paintGrid();
    if (
      focusGrid ||
      (prev.disabled && document.activeElement === prev) ||
      (next.disabled && document.activeElement === next)
    ) {
      (next.disabled ? prev : next).focus({ preventScroll: true });
    }
  }
  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  dialog.onkeydown = (e) => {
    if (viewMode !== 'grid' || !exportSheet.hidden) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    turn(e.key === 'ArrowLeft' ? -1 : 1);
  };
  let touch;
  grid.ontouchstart = (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  };
  grid.ontouchcancel = () => {
    touch = null;
  };
  grid.ontouchend = (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (e.cancelable) e.preventDefault();
      turn(dx < 0 ? 1 : -1);
    }
  };

  return (dates, daily, byDay) => {
    const key = 'album.' + dates[0].slice(0, 7);
    monthlyEntries = monthlyAlbum(dates, daily, byDay, get(key, {}));
    allEntries = allTimeAlbum(daily, byDay);
    monthLabel = $('calDate').textContent;
    ordered = null;
    tiles.clear();
    grid.replaceChildren();
    page = size = 0;
    const count = monthlyEntries.filter((card) => card.first).length;
    $('albumCount').textContent = count + ' / 78';
    $('albumLit').textContent = '✦ ' + count + ' / 78';
    $('albumProgress').style.width = (count / 78) * 100 + '%';
    $('albumMonth').textContent = monthLabel;
    check.hidden = !dates.includes(today);
    check.textContent = daily[today]
      ? tr('✓ 今日已打卡|✓ Checked in')
      : tr('今日打卡 ↗|Draw today ↗');
  };
}
