import { $, esc, reduceMotion } from '../../core/dom.js';
import { get, put } from '../../core/storage.js';
import { lang, t, tr } from '../../core/i18n.js';
import { dateKey, groupReadings } from '../archive-data.js';
import { entries } from '../answers/pages.js';
import { CosmosBridge } from '../astrology/bridge.js';
import { cards, name, keywords } from '../tarot/catalog.js';
import { orientation, titleOf } from '../tarot/rules.js';
import { faceArt } from '../tarot/decks.js';
import { starWords, summarize } from './data.js';
import { placeWords } from './constellation.js';
import { watchArtwork } from '../illumination.js';

const cardName=p=>name(cards[p.id])+orientation(p);
const labels=()=>tr('大阿尔卡纳 权杖 圣杯 宝剑 星币|Majors Wands Cups Swords Pentacles').split(' ');
const section=(number,title,content)=>`<section class="fold"><div class="letterNo">✧　${number}　✧</div><h3>${tr(title)}</h3>${content}</section>`;
function cloud(words, recorded = true) {
  const stars = Array.from({length:76}, (_,i) =>
    `<circle cx="${24+(i*137.5)%552}" cy="${34+(i*i*173.9)%328}" r="${.65+i%5*.4}" opacity="${.24+i%6*.09}"/>`
  ).join('');
  const glints = [[95,61,.87],[181,156,.49],[504,68,.58],[504,246,.83],[366,316,.48],[91,333,.65]];
  const jewels = glints.map(([x,y,s]) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0-18Q1-1 12 0Q1 1 0 18Q-1 1-12 0Q-1-1 0-18Z"/>`
  ).join('');
  const labels = placeWords(words).map(({text,count,row,start,end,size},i) => {
    const style = `grid-row:${row};grid-column:${start}/${end};--size:${size.toFixed(2)}cqw;` +
      `--period:${7+i%5}s;--phase:-${(i*2.1+.5).toFixed(1)}s;--swing:${i%2?2:-2}px`;
    const attrs = `class="lStar" data-word="${i}" style="${style}"`;
    const label = `<span>${esc(text)}</span>`;
    return recorded
      ? `<button type="button" ${attrs} aria-label="${esc(text)} · ${count}">${label}</button>`
      : `<div ${attrs}>${label}</div>`;
  }).join('');
  return `<div class="lCloud">
    <div class="lWindow" aria-hidden="true"><div class="lSpace"><div class="lAxis">
      <div class="lDust"></div>
      <svg viewBox="0 0 600 400" preserveAspectRatio="none" fill="#b48437">
        <g opacity=".56">${stars}</g>${jewels}
        <g fill="none" stroke="#b98740" stroke-width="1.35">
          <path d="M-14 118C111 7 262 18 358 61S533 87 613 24M-24 377C130 400 283 257 429 290S554 390 637 256" opacity=".53"/>
          <path d="M-10 128C136 -9 263 25 356 68S537 93 617 30M-24 385C130 408 285 264 428 298S554 401 637 265" stroke-dasharray="2 7" opacity=".72"/>
          <path d="M35 362Q198 268 292 263T573 101" opacity=".44" stroke-dasharray="1 7" stroke-linecap="round" stroke-width="2.4"/>
          <path d="M185 238 Q246 227 280 235 L300 231 L320 235 Q354 227 415 238M286 237L300 243L314 237"/>
        </g>
        <path d="M300 230l6 6-6 6-6-6z"/>
      </svg>
      <i class="lBranch"></i><i class="lBranch end"></i>
    </div></div></div>
    <div class="lWords">${labels}</div>
  </div>${recorded && words.length ? '<div class="lEcho" aria-live="polite"></div>' : ''}`;
}
function stats(rows,daily,count,s){
  const list=(values,names)=>values.map((n,i)=>n?`<div class="lBar"><span>${esc(names[i])}</span><i style="--level:${100*n/Math.max(...values)}%"></i><b>${n}</b></div>`:'').join('');
  const plans=[...s.plans].map(([plan,n])=>esc(titleOf({plan}))+' × '+n);
  if(daily)plans.unshift(tr('每日一牌|Daily card')+' × 1');
  const repeats=s.repeats.map(([id,n])=>esc(name(cards[id]))+' × '+n);
  const unknown=s.count-s.up-s.down;
  return `<div class="lCounts">${[[s.questions,'提问|Questions'],[count,'抽牌次数|Draws'],[s.count,'可回顾的牌|Cards logged']].map(([n,label])=>`<div><b>${n}</b>${tr(label)}</div>`).join('')}</div>
  <small>${tr('次数含每日一牌。问题和牌型只统计已记录的内容，空问题不计入提问。|Draws include the daily card. Only recorded cards and nonempty questions are analyzed.')}</small>
  ${s.count?`<div class="lTables">${rows.length?`<div><h4>${tr('关心的话题|Topics')}</h4>${list(s.topics,t().topics)}</div>`:''}
    <div><h4>${tr('牌的分布|Card families')}</h4>${list(s.suits,labels())}</div></div>
    <p>${plans.join('　')}</p><small>${tr('正位|Upright')} ${s.up}　${tr('逆位|Reversed')} ${s.down}${unknown?'　'+tr('无正逆|Unoriented')+' '+unknown:''}</small>
    ${repeats.length?`<p>${tr('再次相遇|Reappearing cards')} · ${repeats.join('　')}</p>`:''}`:''}`;
}
function observeFolds(d){
  if(reduceMotion.matches||!window.IntersectionObserver)return;
  const observer=new IntersectionObserver(items=>{
    for(const item of items)if(item.isIntersecting){
      item.target.classList.add('lUnfold');observer.unobserve(item.target);
    }
  },{root:d,threshold:0});
  d.querySelectorAll('.fold').forEach(el=>observer.observe(el));
  return ()=>observer.disconnect();
}
function parallax(node){
  if(!node||reduceMotion.matches||!matchMedia('(hover:hover)').matches)return;
  const sky=node.querySelector('.lSpace');
  let frame;
  node.onpointermove=e=>{
    if(frame||reduceMotion.matches||e.pointerType==='touch')return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const r=node.getBoundingClientRect();
      sky.style.transform='rotateX('+((.5-(e.clientY-r.top)/r.height)*9)+'deg) rotateY('+(((e.clientX-r.left)/r.width-.5)*11)+'deg)';
    });
  };
  node.onpointerleave=()=>{cancelAnimationFrame(frame);frame=0;sky.style.transform=''};
}
function mark(day,has){
  const cell=document.querySelector('#calDays [data-day="'+day+'"]');
  if(!cell)return;
  cell.querySelector('.hasLetter')?.remove();
  if(has)cell.insertAdjacentHTML('beforeend','<span class="hasLetter">✉</span>');
}

export function openLetter(day,daily){
  if($('starLetter'))return;
  const d=document.createElement('dialog');
  d.id='starLetter';d.setAttribute('aria-labelledby','lTitle');
  document.body.append(d);
  const key='letter.'+day,autoKey='letterRows.'+day;
  const stored=get(key,null);
  let result=stored,dispose,controller;
  const auto=get(autoKey,[]);
  const record=groupReadings([...get('journal',[]),...auto],get('drawCounts',{})).get(day);
  const rows=record?.saved||[],s=summarize(rows,daily),words=starWords(rows);
  const diary=entries().filter(x=>x.date===day).map(x=>[x.doubt,x.mood,x.thought,x.later].filter(Boolean).join(' · ').slice(0,600)).filter(Boolean);
  const sources=rows.map(r=>({
    q:r.question?.trim()?t().topics[r.topic]+' · '+r.question.trim():'',
    cards:titleOf(r)+' · '+r.picks.map(cardName).join(' / '),
  }));
  let sky=[];
  const localQuote=tr('愿你在等待答案的时候，也有心情看看月亮。|May there be room for moonlight while you wait for answers.');
  const cardWords=[...new Set((daily?[daily]:[]).concat(rows.flatMap(r=>r.picks)).flatMap(p=>keywords(p).split(/、|, /)))].slice(0,7);
  const noText=tr('今天没有留下足够的关键词。这里为你留了一片安静的星空。|There are no keywords yet. A quiet sky is yours today.');
  const saveMode=tr('以后自动记录普通抽牌的问题与牌面，仅存此浏览器|Automatically record future spreads and questions in this browser');
  const inputs=(data,kind,checked=false)=>data.map((v,i)=>`<label><input type="checkbox" data-source="${kind}" value="${i}" ${checked?'checked':''}><span>${esc(v)}</span></label>`).join('');
  const hasEntries=!!(daily||sources.length||diary.length);
  const today=day===dateKey();
  const readLabel=tr('重读来信|Read your letter');
  const startLabel=hasEntries?tr('准备收信 ↓|Prepare my letter ↓'):today?tr('抽一张今日牌 ↗|Draw today’s card ↗'):tr('读一张小笺 ↓|Read a note ↓');
  const note=tr('点「收信」时，勾选的内容将发给外部 AI。来信只存在此浏览器，再写一封会替换旧信。|Receive sends checked entries to external AI. Letters stay in this browser. Rewriting replaces the previous letter.');
  d.innerHTML=`<button class="lClose" aria-label="${tr('关闭|Close')}">×</button><article class="lPaper">
    <div class="lHead"><small>A R C A N A　·　${day.replaceAll('-',' . ')}</small>
    <h2 id="lTitle">${tr('星月来信|Letters from the Stars')}</h2>
    <button class="lSeal" aria-label="${stored?readLabel:startLabel}"><span>☾</span></button>
    <p>${stored?tr('那天留给你的话，还在这里。|Your letter is here, just as you left it.'):hasEntries?tr('把这一天的心事，写成一封给你的信。|Let the day’s thoughts become a letter to you.'):today?tr('从一张牌开始，<br>给今天的自己留一封信。|Start with a card for a letter to yourself.'):tr('那天没有留下记录。|There are no entries for this day.')}</p>
    <button class="lJump">${stored?readLabel:startLabel}</button>
    <button class="lGuide">${tr('看心事星图 ↓|View constellation ↓')}</button></div>
    ${section('I','心事星图|Your constellation',words.length?cloud(words):cardWords.length?
      '<small>'+tr('还没有问题关键词，先看看牌面的象征。|No question keywords yet. These words come from the cards.')+'</small>'+cloud(cardWords.map(text=>({text,indices:[0]})),false):
      cloud([])+'<p>'+noText+'</p>')}
    ${section('II','一天的轨迹|Traces of the day',stats(rows,daily,(record?.total||0)+Number(!!daily),s))}
    ${section('III','牌与星辰|Cards & stars',`
    ${daily?`<div class="lCard">${faceArt(daily)}<div><small>${tr('每日一牌|Daily card')}</small><h4>${esc(cardName(daily))}</h4>${esc(keywords(daily))}</div></div>`:''}
    <div class="lSky"></div>
    <details class="lOptions" ${stored?'':'open'}><summary>${stored?tr('想再收一封信？|Request another letter'):tr('想让信里写下哪些事？|What belongs in the letter?')}</summary>
    ${daily?inputs([tr('每日一牌|Daily card')+' · '+cardName(daily)],'daily',true):''}
    ${inputs(sources.map(v=>[v.q,v.cards].filter(Boolean).join(' — ')),'row',true)}
    ${diary.length?'<h4>'+tr('答案之书 · 日记摘录|Book of Answers · Notes')+'</h4>'+inputs(diary,'notes'):''}
    <div class="lSkyOpt"></div>
    <small>${note}</small><input class="lCode" type="password" hidden placeholder="${tr('访问码|Access code')}">
    <button class="lWrite">${stored?tr('再收一封信|Rewrite letter'):tr('收信|Receive')}</button>
    <p role="status"></p></details>`)}
    ${section('IV','写给你|Dear you','<div class="lText"></div>')}
    <details class="lSettings"><summary>${tr('记录与隐私|Records & privacy')}</summary>
      <label><input class="lAuto" type="checkbox" ${get('letterAuto',false)?'checked':''}>${saveMode}</label>
      <small>${tr('可在抽牌页跳过单次记录。关闭不会清除旧记录。双人合盘不参与。|Skip individual draws on the reading page. Turning off keeps prior records. Paired sessions stay separate.')}</small>
      <button class="lClear">${tr('删除当日来信与自动记录|Erase this letter and automatic records')}</button></details>
    <div class="lEnd">☽　✧　☾</div></article>`;
  const q=sel=>d.querySelector(sel);
  const stopSky=watchArtwork(q('.lCloud'));
  d.onclose=()=>{controller?.abort();dispose?.();stopSky();q('.lPreview')?.release?.();d.remove()};
  q('.lClose').onclick=()=>d.close();
  const jump=target=>q(target).scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
  q('.lGuide').onclick=()=>jump('.fold');
  q('.lJump').onclick=q('.lSeal').onclick=()=>{
    if(result)return jump('.lText');
    if(!hasEntries){
      if(!today)return jump('.lText');
      d.close();
      $('dailyNav').click();
      return;
    }
    q('.lOptions').open=true;
    jump('.lOptions');
  };
  d.showModal();
  d.scrollTop=0;
  dispose=observeFolds(d);
  parallax(q('.lCloud'));
  const echo=q('.lEcho');
  const stars=d.querySelectorAll('button.lStar');
  function selectWord(el,i,expand){
    const word=words[i];
    stars.forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
    echo.innerHTML=`<details ${expand?'open':''}><summary>${esc(word.text)} · ${word.indices.length}${tr(' 个问题，点开回看| questions · view')}</summary>${word.indices.map(j=>'<p>'+esc(rows[j].question)+'</p>').join('')}</details>`;
  }
  stars.forEach((el,i)=>el.onclick=()=>selectWord(el,i,true));
  if(words.length)selectWord(stars[0],0,false);
  if(CosmosBridge.hasChart()) CosmosBridge.ensure().then(c=>{
    if(!d.open)return;
    sky=c.letterSky(day);
    if(!sky.length)return;
    q('.lSky').textContent=sky.join('　');
    q('.lSkyOpt').innerHTML=inputs([tr('加入星盘摘要，不含出生资料|Include signs without birth details')],'sky');
  }).catch(()=>{q('.lSky').textContent=tr('星盘暂不可用|Chart unavailable')});
  q('.lAuto').onchange=e=>{
    const on=e.target.checked;
    put('letterAuto',on);
    $('skipLetterRow').hidden=!on;
    $('skipLetter').checked=false;
  };
  q('.lClear').onclick=()=>{
    if(!confirm(tr('删除这一天的来信和自动记录？原始日记、每日一牌及次数将保留。|Erase this day’s letter and auto records? Original journals, daily card and counts remain.')))return;
    controller?.abort();
    put(key,null);put(autoKey,[]);mark(day,false);d.close();
  };
  function showText(){
    q('.lPreview')?.release?.();
    const text=q('.lText');
    const excerpt=words[0]?.text;
    const local=excerpt?(lang==='zh'?'翻过这一天的提问，「'+excerpt+'」留在了纸上。写下它的那一刻，你或许还有许多话没来得及说完。':'One word stayed on the page: “'+excerpt+'”. There may have been more to say when you wrote it.'): 
      tr('有些日子，心里的话还没有变成句子。这一页也可以只留给安静。|Some days our thoughts are not yet sentences. This page can hold the quiet, too.');
    const quote=result?.closing||localQuote;
    text.innerHTML=`<small>${result?tr('星月来信 · AI 书写|A letter written with AI'):tr('随信小笺|A little note')}</small>
      ${(result?.paragraphs||[local]).map((v,i)=>`<p style="--wait:${i*.14}s">${esc(v)}</p>`).join('')}
      <blockquote>${esc(quote)}</blockquote>
      <button class="lQuote">${tr('保存或分享寄语 ↗|Save or share keepsake ↗')}</button>
      <div class="lPreview"></div><small>${tr('塔罗与星象仅作象征性回顾。|Cards and astrology are symbolic reflections.')}</small>`;
    if(result){
      q('.lJump').textContent=readLabel;
      q('.lSeal').setAttribute('aria-label',readLabel);
    }
    q('.lQuote').onclick=async()=>{
      q('.lQuote').disabled=true;
      try{
        const {keepsake}=await import('./keepsake.js');
        await keepsake(q('.lPreview'),quote,day);
        if(d.open)jump('.lPreview');
      }
      catch{q('.lPreview').textContent=tr('暂时无法生成，请重试。|Try again later.')}
      finally{q('.lQuote').disabled=false}
    };
  }
  showText();
  if(!hasEntries){
    q('.lOptions').hidden=true;
    if(!CosmosBridge.hasChart()){
      q('.lOptions').closest('.fold').hidden=true;
      q('.lText').closest('.fold').querySelector('.letterNo').textContent='✧　III　✧';
    }
  }
  const selected=kind=>[...d.querySelectorAll('[data-source="'+kind+'"]:checked')].map(el=>Number(el.value));
  const write=q('.lWrite'),status=q('[role=status]');
  write.onclick=async()=>{
    if(controller){controller.abort();return}
    const chosen=selected('row').map(i=>sources[i]),notes=selected('notes').map(i=>diary[i]);
    const data={lang,questions:chosen.map((x,i)=>x.q&&'#'+(i+1)+' '+x.q).filter(Boolean),notes,
      cards:[...(selected('daily').length?[tr('每日一牌|Daily card')+' · '+cardName(daily)]:[]),...chosen.map((x,i)=>'#'+(i+1)+' '+x.cards)],
      sky:selected('sky').length?sky:[]};
    if(!data.cards.length&&!notes.length){status.textContent=tr('请至少选一条记录。|Select at least one entry.');return}
    if(chosen.length>24||notes.length>6){status.textContent=tr('每封信最多选择 24 次抽牌、6 条日记。|Choose up to 24 draws and 6 notes.');return}
    controller=new AbortController();
    const controls=d.querySelectorAll('.lOptions input');
    controls.forEach(el=>el.disabled=true);
    write.textContent=tr('停止写信|Cancel');
    status.textContent=tr('正在把星光写进信里…|Writing your letter…');
    const code=q('.lCode');
    const timer=setTimeout(()=>controller?.abort(),100000);
    try{
      const response=await fetch('/api/daily-report',{method:'POST',signal:controller.signal,
        headers:{'Content-Type':'application/json',...(code.value?{'X-Reading-Code':code.value.trim()}:{})},body:JSON.stringify(data)});
      const value=await response.json();
      if(!d.open||controller.signal.aborted)return;
      if(value.error==='ACCESS_REQUIRED'){code.hidden=false;code.disabled=false;code.focus();status.textContent=tr('请输入访问码。|Enter your access code.');return}
      if(!response.ok||!value.paragraphs?.length)throw Error();
      result=value;
      const saved=put(key,value);
      status.textContent='';
      q('.lOptions').open=!saved;
      if(!saved)status.textContent=tr('存储空间不足，本次未保存。|Unable to save locally.');
      if(saved)mark(day,true);
      showText();
      q('.lText').scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
    }catch(e){
      status.textContent=e.name==='AbortError'?tr('已停止，可重新写信。|Stopped. You can retry.'):tr('暂时没能寄达，原有内容仍在。请稍后再试。|Could not deliver. Your previous text is safe. Try later.');
    }finally{
      clearTimeout(timer);controller=null;controls.forEach(el=>el.disabled=false);
      write.textContent=result?tr('再收一封信|Rewrite letter'):tr('收信|Receive');
    }
  };
}
