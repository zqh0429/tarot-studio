import { $, esc } from '../core/dom.js';
import { lang, tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { faceArt } from './tarot/decks.js';

export function dateKey(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function monthGrid(year, month) {
  const start = new Date(year, month, 1, 12);
  const count = new Date(year, month+1, 0).getDate();
  return { offset:(start.getDay()+6)%7, dates:Array.from({length:count},(_,i)=>dateKey(new Date(year,month,i+1,12))) };
}
function valid(card) {
  return card && Number.isInteger(card.id) && card.id>=0 && card.id<78 && typeof card.rev==='boolean';
}
export function history() {
  const all = get('dailyCards', {});
  const saved = {};
  for(const [key,card] of Object.entries(all || {})) {
    if(/^\d{4}-\d\d-\d\d$/.test(key) && valid(card)) saved[key]=card;
  }
  const old = get('daily',null);
  if (valid(old?.card) && /^\d{4}-\d\d-\d\d$/.test(old.date) && !saved[old.date]) {
    saved[old.date]={id:old.card.id,rev:old.card.rev};
    put('dailyCards',saved);
  }
  return saved;
}

export function renderCalendar(today, records, reading) {
  const root=$('dailyCalendar');
  root.dataset.today=today;
  const locale=lang==='zh'?'zh-CN':'en-US';
  const current=new Date(today+'T12:00:00');
  let year=current.getFullYear(), month=current.getMonth();
  const weekdays=tr('一 二 三 四 五 六 日|Mo Tu We Th Fr Sa Su').split(' ');
  root.innerHTML=`
    <div class="calHeading"><h2 id="calTitle">${tr('每日塔罗日历|Tarot calendar')}</h2>
      <button id="calToday">${tr('回到本月|This month')}</button></div>
    <div class="calMonth"><button id="calPrev" aria-label="${tr('上个月|Previous month')}">‹</button>
      <strong id="calDate" aria-live="polite"></strong><button id="calNext" aria-label="${tr('下个月|Next month')}">›</button></div>
    <div id="calStats" aria-live="polite"></div>
    <div class="calGrid">${weekdays.map(d=>'<span>'+d+'</span>').join('')}</div>
    <div class="calGrid" id="calDays"></div>
    <div id="calEntry" aria-live="polite"></div>
    <div class="archiveFoot"><button id="openDaily">${records[today]?tr('查看今日牌 ↗|Today’s card ↗'):tr('抽取今日一牌 ↗|Draw today’s card ↗')}</button></div>
    <small>${tr('点有牌的日期回看解读。记录仅保存在此浏览器。|Select a card to revisit it. Draws are stored in this browser only.')}</small>`;
  function display(key) {
    const card=records[key], model=reading(card,key);
    $('calEntry').innerHTML=`<div>${faceArt(card)}</div><div><time>${key}</time>
      <h3>${esc(model.title)} · ${esc(model.orientation)}</h3><p>${esc(model.message)}</p></div>`;
    root.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.day===key)));
    $('calEntry').scrollIntoView({block:'nearest'});
  }
  function monthView(delta) {
    const first=new Date(year,month+delta,1,12);
    year=first.getFullYear(); month=first.getMonth();
    const {offset,dates}=monthGrid(year,month);
    const draws=dates.map(key=>records[key]).filter(Boolean);
    const reversed=draws.filter(card=>card.rev).length;
    const stats=[[tr('抽牌天数|Days drawn'),draws.length],[tr('正位|Upright'),draws.length-reversed],[tr('逆位|Reversed'),reversed]];
    $('calStats').innerHTML=stats.map(([label,value])=>`<div><b>${value}</b>${label}</div>`).join('');
    $('calNext').disabled=dates[0].slice(0,7)>=today.slice(0,7);
    $('calDate').textContent=first.toLocaleDateString(locale,{month:'long',year:'numeric'});
    $('calEntry').replaceChildren();
    const days=$('calDays');
    days.replaceChildren();
    dates.forEach((key,i)=>{
      const card=records[key], el=document.createElement(card?'button':'span');
      if (!i) el.style.gridColumnStart=offset+1;
      if (today===key) el.setAttribute('aria-current','date');
      el.innerHTML='<time datetime="'+key+'">'+(i+1)+'</time>';
      if (card) {
        el.dataset.day=key;
        const model=reading(card,key);
        el.setAttribute('aria-label',key+' '+model.title+' '+model.orientation);
        el.setAttribute('aria-pressed','false');
        el.insertAdjacentHTML('beforeend',faceArt(card));
        const image=el.querySelector('img');
        image.decoding='async';
        image.fetchPriority='low';
        image.loading='lazy';
        el.onclick=()=>display(key);
      }
      days.append(el);
    });
  }
  $('openDaily').onclick=()=>{
    $('dailyNav').click();
    window.scrollTo(0,0);
  };
  $('calPrev').onclick=()=>monthView(-1);
  $('calNext').onclick=()=>monthView(1);
  $('calToday').onclick=()=>{year=current.getFullYear();month=current.getMonth();monthView(0)};
  monthView(0);
}
