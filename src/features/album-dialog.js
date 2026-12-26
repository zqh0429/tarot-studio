import { bindImageShare } from './image-share.js';
import { $, esc } from '../core/dom.js';
import { tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { allTimeAlbum, monthlyAlbum, albumOrder, albumLayout } from './archive-data.js';
import { cards, name } from './tarot/catalog.js';
import { faceArt } from './tarot/decks.js';
import { openAlbumCard } from './tarot/reading-detail.js';

function storedMonths(){
  const months=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(!k?.startsWith('arcana.album.'))continue;
      try{
        const stored=JSON.parse(localStorage.getItem(k)||'{}');
        months.push({month:k.slice(-7),stored});
      }catch{} // Keep later months readable if an older entry is damaged.
    }
  }catch{}
  return months;
}

export function albumMarkup() {
  return `<div class="collectionLinks"><button id="openAlbum" aria-haspopup="dialog">
    <span>✧　${tr('月度图鉴|Monthly collection')}</span>
    <i><i id="albumProgress"></i></i><b id="albumCount"></b><span aria-hidden="true">↗</span>
  </button>
  <button id="monthPoster" aria-haspopup="dialog">${tr('导出与分享 ↗|Export & share ↗')}</button></div>`;
}

function albumDialog(){
  return `<dialog id="cardAlbum" aria-labelledby="albumTitle">
    <div class="albumHead">
      <div><h2 id="albumTitle">${tr('月度图鉴|Monthly collection')}</h2><div id="albumMonth"></div></div>
      <div class="albumHeadActions">
        <button id="albumCheck" class="ghost"></button>
        <button type="button" id="albumExportBtn" class="primary">${tr('导出与分享 ↗|Export & share ↗')}</button>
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
          <button type="button" data-album-scope="month" aria-pressed="true">${tr('月度|Monthly')}</button>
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
        <h3>✦ ${tr('图鉴海报|Collection poster')}</h3>
        <button type="button" id="exportCloseBtn" class="ghost">${tr('返回图鉴|Back')} ×</button>
      </div>
      <div class="albumModeGroup exportScope">
        <button data-print-scope="month"></button><button data-print-scope="all">${tr('总图鉴|All time')}</button>
      </div>
      <div class="exportOptions">
        <div class="exportThemes" role="group" aria-label="${tr('选择外框主题|Frame theme')}">
          <button type="button" data-export-tone="rose">${tr('玫瑰画框|Rose')}</button>
          <button type="button" data-export-tone="blue">${tr('暮蓝画框|Blue')}</button>
          <button type="button" data-export-tone="sand">${tr('琥珀画框|Sand')}</button>
        </div>
        <label class="exportToggle">
          <input type="checkbox" id="exportShowLocked" checked />
          <span>${tr('凸显未点亮的牌|Show locked silhouettes')}</span>
        </label>
      </div>
      <div class="exportPreviewBox" id="exportPreviewBox">
        <p class="fine">${tr('正在绘制高清图鉴海报…|Rendering high-res poster…')}</p>
      </div>
      <div class="exportActions">
        <button id="exportDownload" class="primary" disabled>${tr('保存高清图|Save PNG')}</button>
        <button id="exportSend" class="ghost" hidden></button>
      </div>
      <p class="exportTip" role="status"></p>
    </section>
  </dialog>`;
}

function monthlyCards(dates,daily,byDay){
  return monthlyAlbum(dates,daily,byDay,get('album.'+dates[0].slice(0,7),{}));
}

export function mountAlbum(today){
  return (dates,daily,byDay)=>{
    const count=monthlyCards(dates,daily,byDay).filter(c=>c.first).length;
    $('albumCount').textContent=count+' / 78';
    $('albumProgress').style.width=(count/78)*100+'%';
    const data={today,dates,daily,byDay,monthLabel:$('calDate').textContent};
    $('openAlbum').onclick=()=>showAlbum(data);
    $('monthPoster').onclick=()=>showAlbum(data,true);
  };
}

// Use a single transient dialog from any page, without rendering a hidden calendar.
export function showAlbum({today,dates,daily,byDay,monthLabel},posterOnly=false) {
  if($('cardAlbum'))return;
  const opener=document.activeElement;
  document.body.insertAdjacentHTML('beforeend',albumDialog());
  const dialog = $('cardAlbum'),
    grid = $('albumGrid'),
    gridTools = $('albumGridTools'),
    pagerBar = $('albumPagerBar'),
    tableauBox = $('albumTableau'),
    exportSheet = $('albumExportSheet'),
    exportPreviewBox = $('exportPreviewBox'),
    exportDownload = $('exportDownload'),
    exportShowLocked = $('exportShowLocked'),
    exportSend = $('exportSend'),
    tip = exportSheet.querySelector('.exportTip');
  const prev = $('albumPrev'),
    next = $('albumNext'),
    check = $('albumCheck');
  const sorts = dialog.querySelectorAll('[data-order]');
  const viewBtns = dialog.querySelectorAll('[data-album-view]');
  const scopeBtns = dialog.querySelectorAll('[data-album-scope]');
  const toneBtns = dialog.querySelectorAll('[data-export-tone]');

  const tiles = new Map();
  const monthlyEntries=monthlyCards(dates,daily,byDay);
  let allEntries,
    ordered = null,
    page = 0,
    size = 0,
    order = get('albumOrder', 'first') === 'deck' ? 'deck' : 'first',
    viewMode = get('albumView', 'tableau') === 'grid' ? 'grid' : 'tableau',
    scope = 'month',
    posterURL,
    exportTone = document.documentElement.dataset.tone || 'rose',
    scene = null,
    scenePromise = null,
    exportToken = 0;

  function activeEntries() {
    return scope === 'all' ? (allEntries ??= allTimeAlbum(daily, byDay, storedMonths())) : monthlyEntries;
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
    scenePromise ??= import('./tableau/scene.js').then((m) => (scene = dialog.open ? m.createTableauScene(tableauBox) : null));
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
      try{
        const s = await ensureScene();
        if(dialog.open && viewMode==='tableau')await s.update(activeEntries(), activePeriod());
      }catch{
        if(!dialog.open||viewMode!=='tableau')return;
        scenePromise=null;
        viewMode='grid';
        syncView();
      }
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

  function clearPreview(){
    ++exportToken;
    if(posterURL)URL.revokeObjectURL(posterURL);
    posterURL=null;
    exportPreviewBox.replaceChildren();
    exportDownload.onclick=exportSend.onclick=null;
    exportDownload.disabled=true;
    exportSend.hidden=true;
    tip.textContent='';
  }
  const printScopes=exportSheet.querySelectorAll('[data-print-scope]');
  printScopes[0].textContent=monthLabel;
  for(const b of printScopes)b.onclick=()=>{
    if(b.dataset.printScope===scope)return;
    scope=b.dataset.printScope;
    page=0;
    refreshExportPreview();
  };
  async function refreshExportPreview() {
    clearPreview();
    for(const b of printScopes)b.setAttribute('aria-pressed',String(b.dataset.printScope===scope));
    const token = exportToken;
    for (const b of toneBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.exportTone === exportTone));
    }
    exportPreviewBox.innerHTML = `<p class="fine">${tr('正在绘制高清图鉴海报…|Rendering high-res poster…')}</p>`;
    try {
      const { renderTableauPoster } = await import('./tableau/export.js');
      const blob = await renderTableauPoster({
        entries: activeEntries(),
        tone: exportTone,
        period: activePeriod(),
        showLocked: exportShowLocked.checked,
        current:()=>token===exportToken && dialog.open,
        siteUrl: location.host && !location.host.startsWith('localhost') ? location.host : 'myarcana.cc.cd',
      });
      if (token !== exportToken || exportSheet.hidden) return;
      const img = document.createElement('img');
      posterURL=URL.createObjectURL(blob);
      img.src=posterURL;
      img.alt = tr('塔罗众牌圣殿图鉴海报|Arcana Grand Hall collection poster');
      exportPreviewBox.replaceChildren(img);

      const slug = scope === 'all' ? 'all' : dates[0].slice(0,7);
      const file=new File([blob],`arcana-tableau-${slug}-${exportTone}.png`,{type:'image/png'});
      exportDownload.disabled=false;
      exportDownload.onclick=()=>{
        const a=document.createElement('a');
        a.href=posterURL;a.download=file.name;a.click();
      };
      tip.textContent=tr('可长按图片保存，海报仅包含图鉴、日期范围和网站二维码。|Hold to save. Only the collection, period and site QR are included.');
      bindImageShare(exportSend,file,tip);
    } catch {
      if(token!==exportToken)return;
      exportPreviewBox.innerHTML=`<button class="ghost">${tr('绘制失败，点击重试|Try rendering again')}</button>`;
      exportPreviewBox.firstChild.onclick=refreshExportPreview;
    }
  }

  const resize = new ResizeObserver(layoutGrid);
  const panelContent=[...dialog.children].filter(el=>el!==exportSheet);
  let originalScope;
  $('albumExportBtn').onclick = () => {
    originalScope=scope;
    for(const el of panelContent)el.inert=true;
    exportSheet.hidden=false;
    exportSheet.scrollTop=0;
    $('exportCloseBtn').focus({preventScroll:true});
    refreshExportPreview();
  };
  $('exportCloseBtn').onclick = () => {
    clearPreview();
    exportSheet.hidden=true;
    for(const el of panelContent)el.inert=false;
    if(posterOnly || originalScope!==scope)syncView();
    posterOnly=false;
    $('albumExportBtn').focus({preventScroll:true});
  };
  dialog.oncancel=e=>{
    if(!exportSheet.hidden){e.preventDefault();$('exportCloseBtn').click()}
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
    clearPreview();
    dialog.remove();
    if(opener?.isConnected)opener.focus({preventScroll:true});
  };
  $('albumClose').onclick = () => dialog.close();
  check.onclick = () => {
    dialog.close();
    $('dailyNav').click();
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

  check.hidden=!dates.includes(today);
  check.textContent=daily[today]?tr('查看今日牌|Today’s card'):tr('抽今日牌|Draw today');
  dialog.showModal();
  if(posterOnly)$('albumExportBtn').click();
  else syncView();
}
