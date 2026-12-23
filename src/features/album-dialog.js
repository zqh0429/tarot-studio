import { $, esc } from '../core/dom.js';
import { tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { monthlyAlbum, albumOrder, albumLayout } from './archive-data.js';
import { cards, name } from './tarot/catalog.js';
import { faceArt } from './tarot/decks.js';

export function albumMarkup() {
  return `<button id="openAlbum" aria-haspopup="dialog" aria-controls="cardAlbum">
    <span>✧　${tr('月度图鉴|Monthly collection')}</span>
    <i><i id="albumProgress"></i></i><b id="albumCount"></b><span aria-hidden="true">↗</span>
  </button>
  <dialog id="cardAlbum" aria-labelledby="albumTitle">
    <div class="albumHead">
      <div><div id="albumMonth"></div><h2 id="albumTitle">${tr('月度图鉴|Monthly collection')}</h2></div>
      <button id="albumCheck"></button>
      <button id="albumClose" aria-label="${tr('关闭图鉴|Close collection')}" autofocus>×</button>
    </div>
    <div class="albumTools">
      <div class="albumSort">
        <button data-order="first">${tr('获得顺序|First drawn')}</button>
        <button data-order="deck">${tr('塔罗牌顺序|Deck order')}</button>
      </div>
      <span id="albumLit"></span>
    </div>
    <div id="albumGrid"></div>
    <div class="albumPager">
      <button id="albumPrev" aria-label="${tr('上一页|Previous page')}">←</button>
      <span id="albumPage" aria-live="polite" aria-atomic="true"></span>
      <button id="albumNext" aria-label="${tr('下一页|Next page')}">→</button>
    </div>
  </dialog>`;
}

export function mountAlbum(today) {
  const dialog=$('cardAlbum'), grid=$('albumGrid'), opener=$('openAlbum');
  const prev=$('albumPrev'), next=$('albumNext'), check=$('albumCheck');
  const sorts=dialog.querySelectorAll('[data-order]');
  const tiles=new Map();
  let album, ordered, page=0, size=0, order=get('albumOrder','first')==='deck'?'deck':'first';
  function tile({id,first}) {
    if(tiles.has(id))return tiles.get(id);
    const figure=document.createElement('figure');
    figure.dataset.id=id;
    figure.className=first?'lit':'unlit';
    const label=esc(name(cards[id]));
    const image=faceArt({id}).replace('<img ','<img decoding="async" draggable="false" ');
    const when=first?'✦ '+first.day.slice(5).replace('-','/'):tr('未获得|Not drawn');
    figure.innerHTML=`${first?`<button class="portrait" aria-label="${tr('放大|Enlarge')} ${label}">${image}</button>`:`<div>${image}</div>`}
      <figcaption><span>${label}</span><time>${when}</time></figcaption>`;
    tiles.set(id,figure);
    return figure;
  }
  function paint(){
    if(!dialog.open || !size)return;
    const pages=Math.ceil(ordered.length/size);
    page=Math.max(0,Math.min(page,pages-1));
    grid.replaceChildren(...ordered.slice(page*size,(page+1)*size).map(tile));
    $('albumPage').textContent=(page+1)+'  /  '+pages;
    prev.disabled=page===0;
    next.disabled=page===pages-1;
    for(const button of sorts)button.setAttribute('aria-pressed',String(order===button.dataset.order));
  }
  function layout(){
    if(!dialog.open)return;
    const w=grid.clientWidth,h=grid.clientHeight;
    if(!w||!h)return;
    const box=albumLayout(w,h,page*size);
    const {cols,rows,gap,cardWidth}=box;
    grid.style.setProperty('--cols',cols);
    grid.style.setProperty('--rows',rows);
    grid.style.setProperty('--gap',gap+'px');
    grid.style.setProperty('--cw',cardWidth+'px');
    if(size===box.size)return;
    size=box.size;
    page=box.page;
    paint();
  }
  const resize=new ResizeObserver(layout);
  opener.onclick=()=>{
    ordered ??= albumOrder(album,order);
    dialog.showModal();
    resize.observe(grid);
    layout();
  };
  dialog.onclose=()=>{
    if(dialog.open)return;
    resize.disconnect();
    if(opener.isConnected && !opener.closest('.hidden'))opener.focus({preventScroll:true});
  };
  $('albumClose').onclick=()=>dialog.close();
  check.onclick=()=>{dialog.close();$('openDaily').click()};
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  };
  for(const button of sorts)button.onclick=()=>{
    if(button.dataset.order===order)return;
    order=button.dataset.order;
    ordered=albumOrder(album,order);
    page=0;
    paint();
    put('albumOrder',order);
  };
  function turn(step){
    if(step<0?prev.disabled:next.disabled)return;
    const focusGrid=grid.contains(document.activeElement);
    page+=step;
    paint();
    if(focusGrid || (prev.disabled && document.activeElement===prev) || (next.disabled && document.activeElement===next)){
      (next.disabled?prev:next).focus({preventScroll:true});
    }
  }
  prev.onclick=()=>turn(-1);
  next.onclick=()=>turn(1);
  dialog.onkeydown=e=>{
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
    e.preventDefault();
    turn(e.key==='ArrowLeft'?-1:1);
  };
  let touch;
  grid.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null};
  grid.ontouchcancel=()=>{touch=null};
  grid.ontouchend=e=>{
    if(!touch)return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    const dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>36 && Math.abs(dx)>Math.abs(dy)*1.4){
      if(e.cancelable)e.preventDefault();
      turn(dx<0?1:-1);
    }
  };
  return (dates,daily,byDay)=>{
    const key='album.'+dates[0].slice(0,7);
    album=monthlyAlbum(dates,daily,byDay,get(key,{}));
    ordered=null;
    tiles.clear();
    grid.replaceChildren();
    page=size=0;
    const count=album.filter(card=>card.first).length;
    $('albumCount').textContent=count+' / 78';
    $('albumLit').textContent='✦ '+count+' / 78';
    $('albumProgress').style.width=count/78*100+'%';
    $('albumMonth').textContent=$('calDate').textContent;
    check.hidden=!dates.includes(today);
    check.textContent=daily[today]?tr('✓ 今日已打卡|✓ Checked in'):tr('今日打卡 ↗|Draw today ↗');
  };
}
