import { $, esc } from '../core/dom.js';
import { lang, tr, t } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { faceArt } from './tarot/decks.js';

import { dateKey, monthGrid, groupReadings, topicStats, monthlyAlbum, albumOrder } from './archive-data.js';
import { cards, name } from './tarot/catalog.js';
import { orientation, verdict } from './tarot/rules.js';
export { dateKey, monthGrid };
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

const colors=['#a0445f','#ce7882','#be864d','#648684','#73648d'];
function result(p) {
  return esc(name(cards[p.id])+(p.rev==null?' · '+verdict(p.id):orientation(p)));
}

function charts(rows) {
  const groups=topicStats(rows), labels=t().topics;
  const sides=[t().upright,t().reversed,tr('不分正逆|Unoriented')];
  let angle=0;
  const stops=groups.flatMap(({sessions},i)=>{
    if(!sessions)return [];
    const start=angle;
    angle+=360*sessions/rows.length;
    return [colors[i]+' '+start+'deg '+angle+'deg'];
  });
  const box=$('insights');
  if(!rows.length) {
    box.innerHTML='<p class="noReadings">'+tr('这段时间没有保存的塔罗日记。解读后点「保存」，这里就会显示各类问题的抽牌结果。|No saved readings in this period. Save a tarot reading to see its results here.')+'</p>';
    return;
  }
  const max=Math.max(...groups.map(g=>g.sessions));
  box.innerHTML=`<div class="topicChart">
    <div class="topicRing" style="background:conic-gradient(${stops.join(',')})"><div><b>${rows.length}</b>${tr('已保存|Saved')}</div></div>
    <div class="topicBars">${groups.map(({sessions},i)=>`
      <button data-topic="${i}" style="--tint:${colors[i]}" ${sessions?'':'disabled'}>
        <span>${esc(labels[i])}</span><i><i style="width:${100*sessions/max}%"></i></i>
        <b>${sessions}</b><em>${Math.round(100*sessions/rows.length)}%</em>
      </button>`).join('')}</div></div>
    <div id="topicResult" aria-live="polite"></div>`;
  function select(i) {
    const group=groups[i], total=group.counts.reduce((a,b)=>a+b,0);
    box.querySelectorAll('[data-topic]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.topic===i)));
    const ranked=[...group.cards.values()].sort((a,b)=>b.n-a.n);
    const list=ranked.map(p=>`<li>${faceArt(p).replace('<img ','<img loading="lazy" ')}<span>${result(p)}</span><b>× ${p.n}</b></li>`);
    $('topicResult').innerHTML=`<div class="resultHead"><strong>${esc(labels[i])}</strong>
      <span>${group.sessions}${tr(' 次 · | readings · ')}${total}${tr(' 张牌| cards')}</span></div>
      <div class="sideBar" aria-hidden="true">${group.counts.map(n=>`<i style="width:${n*100/total}%"></i>`).join('')}</div>
      <div class="sideKey">${sides.map((label,k)=>k===2&&!group.counts[k]?'':`<span>${label} ${group.counts[k]}</span>`).join('')}</div>
      <ul>${list.slice(0,3).join('')}</ul>
      ${list.length>3?`<details><summary>${tr('更多牌面|More cards')} · ${list.length-3}</summary><ul>${list.slice(3).join('')}</ul></details>`:''}`;
  }
  box.querySelectorAll('[data-topic]').forEach(button=>button.onclick=()=>select(+button.dataset.topic));
  select(groups.findIndex(g=>g.sessions===max));
}

function mountAlbum(root) {
  let album, order=get('albumOrder','first')==='deck'?'deck':'first';
  const grid=$('albumGrid');
  function paint(){
    for(const button of root.querySelectorAll('[data-order]')){
      button.setAttribute('aria-pressed',String(order===button.dataset.order));
    }
    grid.replaceChildren();
    if(!root.open)return;
    grid.innerHTML=albumOrder(album,order).map(({id,first})=>{
      const label=esc(name(cards[id]));
      const image=faceArt({id}).replace('<img ','<img loading="lazy" decoding="async" fetchpriority="low" ');
      const when=first?first.day.slice(5).replace('-','/'):tr('未获得|Not drawn');
      return `<figure class="${first?'lit':'unlit'}" data-id="${id}">
        ${first?`<button class="portrait" aria-label="${tr('放大|Enlarge')} ${label}">${image}</button>`:`<div>${image}</div>`}
        <figcaption>${label}<time>${first?'✦ ':''}${when}</time></figcaption>
      </figure>`;
    }).join('');
  }
  root.ontoggle=paint;
  $('albumClose').onclick=()=>{
    root.open=false;
    root.querySelector('summary').focus({preventScroll:true});
    root.scrollIntoView({block:'start'});
  };
  for(const button of root.querySelectorAll('[data-order]')){
    button.onclick=()=>{
      order=button.dataset.order;
      put('albumOrder',order);
      paint();
    };
  }
  return (dates,daily,byDay)=>{
    const key='album.'+dates[0].slice(0,7);
    album=monthlyAlbum(dates,daily,byDay,get(key,{}));
    const count=album.filter(card=>card.first).length;
    $('albumCount').textContent=count+' / 78';
    $('albumProgress').style.width=count/78*100+'%';
    paint();
  };
}

export function renderCalendar(today, records, reading) {
  const root=$('dailyCalendar');
  root.dataset.today=today;
  const byDay=groupReadings(get('journal',[]),get('drawCounts',{}));
  const locale=lang==='zh'?'zh-CN':'en-US';
  const current=new Date(today+'T12:00:00');
  let year=current.getFullYear(), month=current.getMonth(), monthRows=[];
  const weekdays=tr('一 二 三 四 五 六 日|Mo Tu We Th Fr Sa Su').split(' ');
  const total=key=>(byDay.get(key)?.total||0)+Number(!!records[key]);
  root.innerHTML=`
    <div class="calHeading"><h2 id="calTitle">${tr('塔罗日历|Tarot calendar')}</h2>
      <button id="calToday">${tr('回到本月|This month')}</button></div>
    <div class="calMonth"><button id="calPrev" aria-label="${tr('上个月|Previous month')}">‹</button>
      <strong id="calDate" aria-live="polite"></strong><button id="calNext" aria-label="${tr('下个月|Next month')}">›</button></div>
    <div id="calStats"></div>
    <details id="cardAlbum">
      <summary><span>${tr('月度图鉴|Monthly collection')}</span><i><i id="albumProgress"></i></i><b id="albumCount"></b></summary>
      <div class="albumSort"><button data-order="first">${tr('获得顺序|First drawn')}</button><button data-order="deck">${tr('塔罗牌顺序|Deck order')}</button></div>
      <small>${tr('正逆位共用一格，日期为当月首次抽到的日子。|Both orientations share a slot. Dates show the first draw this month.')}</small>
      <div id="albumGrid"></div>
      <button id="albumClose">${tr('收起图鉴 ↑|Close collection ↑')}</button>
    </details>
    <div class="calGrid">${weekdays.map(d=>'<span>'+d+'</span>').join('')}</div>
    <div class="calGrid" id="calDays"></div>
    <small>${tr('日期下方的数字为抽牌次数，含每日一牌。每副牌阵计一次。|Counts include the daily card and one draw per completed spread.')}</small>
    <div id="calEntry" aria-live="polite"></div>
    <div class="archiveFoot"><button id="openDaily">${records[today]?tr('查看今日牌 ↗|Today’s card ↗'):tr('抽取今日一牌 ↗|Draw today’s card ↗')}</button></div>
    <section class="archiveCharts">
      <div class="chartHead"><h3>${tr('问题分类|Topics')}</h3><div>
        <button id="dayScope" disabled>${tr('当日|Day')}</button>
        <button id="monthScope">${tr('当月|Month')}</button>
        <button id="allScope">${tr('全部|All')}</button></div></div>
      <div id="archivePeriod"></div>
      <small>${tr('仅统计保存的塔罗日记，点选分类查看牌面。|Saved tarot journal entries only. Select a topic for card results.')}</small>
      <div id="insights"></div>
    </section>
    <small>${tr('记录仅保存在此浏览器。旧版未保存的抽牌无法补计。|Stored in this browser. Earlier unsaved readings cannot be counted.')}</small>`;
  const updateAlbum=mountAlbum($('cardAlbum'));
  let selected;
  function scope(which){
    for(const id of ['day','month','all'])$(id+'Scope').setAttribute('aria-pressed',String(which===id));
    $('archivePeriod').textContent=which==='day'?selected:which==='month'?$('calDate').textContent:tr('全部记录|All time');
    charts(which==='day'?byDay.get(selected)?.saved||[]:which==='month'?monthRows:[...byDay.values()].flatMap(d=>d.saved));
  }
  for(const id of ['day','month','all'])$(id+'Scope').onclick=()=>scope(id);
  function display(key) {
    selected=key;
    const card=records[key], model=card&&reading(card,key);
    const saved=byDay.get(key)?.saved||[];
    $('calEntry').innerHTML=`<div class="resultHead"><time>${key}</time><strong>${tr('抽牌 |Draws ')}${total(key)}${tr(' 次 · 已保存 | · Saved ')}${saved.length}</strong></div>
      ${card?`<div class="dayCard"><div>${faceArt(card)}</div><div><h3>${esc(model.title)} · ${esc(model.orientation)}</h3><p>${esc(model.message)}</p></div></div>`:`<p>${tr('这一天没有每日一牌。|No daily card for this date.')}</p>`}
      ${saved.map(r=>`<details><summary>${esc(t().topics[r.topic])} · ${esc(r.question||tr('未填写问题|No question'))}</summary><p>${r.picks.map(result).join(' · ')}</p></details>`).join('')}`;
    root.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.day===key)));
    $('dayScope').disabled=false;
    scope('day');
    $('calEntry').scrollIntoView({block:'nearest'});
  }
  function monthView(delta) {
    const first=new Date(year,month+delta,1,12);
    year=first.getFullYear();month=first.getMonth();
    const {offset,dates}=monthGrid(year,month);
    updateAlbum(dates,records,byDay);
    monthRows=dates.flatMap(key=>byDay.get(key)?.saved||[]);
    const stats=[[tr('抽牌天数|Active days'),dates.filter(total).length],[tr('抽牌次数|Draws'),dates.reduce((n,key)=>n+total(key),0)],[tr('已存日记|Saved'),monthRows.length]];
    $('calStats').innerHTML=stats.map(([label,value])=>`<div><b>${value}</b>${label}</div>`).join('');
    $('calNext').disabled=dates[0].slice(0,7)>=today.slice(0,7);
    $('calDate').textContent=first.toLocaleDateString(locale,{month:'long',year:'numeric'});
    $('calEntry').replaceChildren();
    $('dayScope').disabled=true;
    scope('month');
    const days=$('calDays');
    days.replaceChildren();
    dates.forEach((key,i)=>{
      const card=records[key], n=total(key), el=document.createElement(key<=today?'button':'span');
      if (!i) el.style.gridColumnStart=offset+1;
      if (today===key) el.setAttribute('aria-current','date');
      el.innerHTML='<time datetime="'+key+'">'+(i+1)+'</time>';
      if (key<=today) {
        el.dataset.day=key;
        el.setAttribute('aria-label',key+' · '+n+tr(' 次| draws')+(card?' · '+result(card):''));
        el.setAttribute('aria-pressed','false');
        if(n)el.insertAdjacentHTML('beforeend',`<span class="dayCount">${card?faceArt(card).replace('<img ','<img loading="lazy" decoding="async" fetchpriority="low" '):'✧'} ${n}</span>`);
        el.onclick=()=>display(key);
      }
      days.append(el);
    });
  }
  $('openDaily').onclick=()=>{$('dailyNav').click();window.scrollTo(0,0)};
  $('calPrev').onclick=()=>monthView(-1);
  $('calNext').onclick=()=>monthView(1);
  $('calToday').onclick=()=>{year=current.getFullYear();month=current.getMonth();monthView(0)};
  monthView(0);
}
