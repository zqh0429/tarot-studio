import { suggestPair } from '../pair/prompt.js';
import { mountStarJar } from '../star-jar.js';
import { journalCards } from './reading-detail.js';
import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, citation, ensureNotes, keywords, name } from './catalog.js';
import { faceArt } from './decks.js';
import { Weave } from './interactions.js';
import { bindReading, spreadSlots } from './reading-slots.js';
import { parseReading } from './reading-response.js';
import { hint, keyOf, titleOf, verdict } from './rules.js';
import { plans } from './spreads.js';

export const ArcanaAI=(()=>{
 'use strict';
 const endpoint='/api/reading';
 let accessCode='';
 // Background-capable active job: closing the dialog hides UI while generation continues.
 let job=null;
 let jarGame=null;
 const text=(zh, en)=>lang==='zh'?zh:en;
 function stopJar(){
  const n=jarGame?.getFilled()||0;
  jarGame?.destroy();jarGame=null;
  body.querySelector('.readingSky')?.remove();
  return n;
 }
 function cardInput(r){
  return spreadSlots(r.plan,r.picks).map(({label,prompt},i)=>{
   const p=r.picks[i];
   const card={position:tr(label),...(prompt?{position_prompt:tr(prompt)}:{}),card:name(cards[p.id]),orientation:p.rev===null?text('不分正逆位','No orientation'):p.rev?t().reversed:t().upright};
   if(p.rev===null)return {...card,verdict:verdict(p.id)};
   return {...card,keywords:keywords(p),waite_meaning:citation(p).body};
  });
 }
 function inputFor(r,synthesis){
  const chart=r.cosmic?Cosmos.aiContext(r):null,withChart=!!chart;
  const draw=cardInput(r);
  return {
   route:withChart?'tarot_and_natal_chart':'tarot_only',
   language:lang==='zh'?'中文':'English',
   topic:t().topics[r.topic],
   question:r.question||text('未提供具体问题，请围绕牌阵主题解读。','No specific question was provided; use the spread theme.'),
   spread:{id:r.plan,title:titleOf(r),description:tr(plans[r.plan][1]),positions:draw.map(c=>c.position)},
   cards:draw,
   ...(withChart?{
    local_summary:{tarot:synthesis(r),card_relationships:Weave.clip(r)},
    natal_chart:chart
   }:{})
  };
 }
 const headers=extra=>({...extra,...(accessCode?{'X-Reading-Code':accessCode}:{})});
 async function api(data,signal){
  const response=await fetch(endpoint,{
   cache:'no-store',redirect:'error',mode:'same-origin',signal,
   ...(data?{method:'POST',headers:headers({'Content-Type':'application/json'}),body:JSON.stringify(data)}:{})
  });
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('SDK');
  const body=await response.json().catch(error=>{
   if(error instanceof SyntaxError)throw Error('INVALID_RESPONSE');
   throw error;
  });
  if(!response.ok)throw Error(body.error||'HTTP '+response.status);
  return body;
 }
 // The service streams one NDJSON event per live delta or finished section.
 // Older servers that only answer with JSON still work seamlessly.
 async function stream(data,signal,onEvent){
  const response=await fetch(endpoint,{
   cache:'no-store',redirect:'error',mode:'same-origin',signal,method:'POST',
   headers:headers({'Content-Type':'application/json',Accept:'application/x-ndjson, application/json'}),
   body:JSON.stringify(data)
  });
  const type=response.headers.get('content-type')||'';
  if(type.includes('application/json')){
   const body=await response.json().catch(()=>{throw Error('INVALID_RESPONSE')});
   if(!response.ok)throw Error(body.error||'HTTP '+response.status);
   return parseReading(body.content,data);
  }
  if(!type.includes('ndjson')||!response.body)throw Error(response.ok?'SDK':'HTTP '+response.status);
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let pending='',content=null;
  const handle=line=>{
   if(!line.trim())return;
   let event;
   try{event=JSON.parse(line)}catch{throw Error('INVALID_RESPONSE')}
   if(event.t==='error')throw Error(event.code||'INVALID_RESPONSE');
   if(event.t==='done')content=event.content;
   else onEvent(event);
  };
  try{
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    pending+=decoder.decode(value,{stream:true});
    const lines=pending.split('\n');
    pending=lines.pop();
    lines.forEach(handle);
   }
   handle(pending+decoder.decode());
  }finally{reader.cancel().catch(()=>{})}
  if(content===null)throw Error(signal.aborted?'TIMEOUT':'INTERRUPTED');
  return parseReading(content,data);
 }
 function message(code){
  return ({
   SDK:text('此站点未连接 AI 解读后台。','The AI reading service is unavailable on this site.'),
   KEY_REQUIRED:text('后台尚未配置模型密钥。','The server key has not been configured.'),
   ACCESS_REQUIRED:text('请在“AI 服务状态”中填写正确的访问码。','Enter the correct access code under AI service status.'),
   BAD_INPUT:text('本次牌阵数据不完整，请重新抽牌。','The spread data is incomplete. Please draw again.'),
   EMPTY_RESPONSE:text('模型没有返回内容。','The model returned no content.'),
   INVALID_RESPONSE:text('解读服务返回异常，请稍后重试。','The reading service returned an invalid response. Try again later.'),
   INVALID_JSON:text('解读文本格式异常，可用原牌阵重试。','The reading text was malformed. Retry with the same spread.'),
   INVALID_SCHEMA:text('解读内容不完整或与抽牌不符，可用原牌阵重试。','The reading is incomplete or does not match the draw. Retry with the same spread.'),
   AUTH:text('模型服务认证失败，请检查后台密钥。','Authentication failed. Check the server key.'),
   ORIGIN:text('请从解读服务所在站点打开页面。','Open the page from the reading service’s origin.'),
   DENIED:text('模型服务拒绝了请求，请检查访问权限。','The model provider denied access.'),
   MODEL:text('找不到模型，请检查后台配置。','Model not found. Check the server configuration.'),
   RATE:text('429 · 请求受限，请稍后再试。','429 · Rate limited. Try again later.'),
   LENGTH:text('模型输出被截断，请重试。','The model response was truncated.'),
   INTERRUPTED:text('连接中断了。已写好的段落保留在上方，可以重试。','The connection dropped. Finished sections are kept above; you can retry.'),
   UPSTREAM_NETWORK:text('解读服务暂时连接不上，牌阵已保留，可以直接重试。','The reading service could not connect. Retry with the same cards.'),
   TIMEOUT:text('解读超时，请稍后再试。','Request timed out. Try again later.')
  })[code]||text('请求失败，请检查服务和网络。','Check the service and network.')+(/^HTTP \d+$/.test(code)?` (${code})`:'');
 }
 async function openSettings(){
  const d=$('aiDialog');
  if(d.open)return;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6000);
  d.returnValue='';
  d.innerHTML=`<form method="dialog" class="aiForm"><h2>${t().ai.settings}</h2>
   <p role="status">${text('正在检查服务状态…','Checking service…')}</p>
   <button value="cancel" class="ghost">${text('关闭','Close')}</button></form>`;
  d.onclose=()=>{
   if(d.open)return;
   controller.abort();
   if(d.returnValue==='save')accessCode=$('readingCode').value.trim();
   d.replaceChildren();
  };
  d.showModal();
  const pending=d.firstChild;
  let cfg;
  try{cfg=await api(null,controller.signal)}catch{
   if(d.open&&pending.isConnected)pending.querySelector('p').textContent=message(controller.signal.aborted?'TIMEOUT':'SDK');
   return;
  }finally{clearTimeout(timeout)}
  if(!d.open||!pending.isConnected)return;
  d.innerHTML=`<form method="dialog" class="aiForm"><h2>${t().ai.settings}</h2>
   <p>${esc(cfg.model)}</p>
   <p class="sub">${cfg.configured?text('后台已配置密钥。查看状态不会调用模型。','Server key configured. Checking status does not call the model.'):message('KEY_REQUIRED')}</p>
   ${cfg.restricted?`<label>${text('站点访问码（请勿输入 API Key）','Site access code (never enter an API key)')}<input id="readingCode" type="password" autocomplete="off" pattern="[!-~]+"></label>`:''}
   <div class="actions">${cfg.restricted?`<button class="primary" value="save">${text('本页使用','Use on this page')}</button>`:''}
   <button value="cancel" class="ghost" formnovalidate>${text('关闭','Close')}</button></div></form>`;
  d.querySelector('input,button')?.focus({preventScroll:true});
 }
 // Every section owns a stable slot (data-k / data-i) so streamed text can
 // fill it in place, and the final report keeps the same layout and scroll.
 const unoriented=o=>/^(不分正逆位|No orientation)$/.test(o||'');
 const items=values=>(values||[]).map(s=>`<li>${esc(s)}</li>`).join('');
 function astroRibbon(astro){
  if(!astro?.hasChart||!astro.focus)return '';
  const tags=[astro.focus.theme,...astro.focus.planets.slice(0,2)];
  if(astro.activeTransit){
   const trs=astro.activeTransit;
   tags.push(`${text('行运','Transit')} ${trs.transit_planet}${trs.aspect}${trs.natal_planet}`);
  }
  return `<div class="astroAnchorBar" aria-label="${text('本次星盘联读锚点','Active chart anchors')}"><span>☽ ${text('传统星盘联读','Traditional chart synthesis')}</span>${tags.map(v=>`<em>${esc(v)}</em>`).join('')}</div>`;
 }
 function cardsSection(meta,rows,joint){
  if(!meta?.length)return '';
  return `<div class="readingCards"><h3>${text('逐张解读','Card by card')}</h3><ol>${meta.map((m,i)=>{
   const row=rows?.[i];
   const field=(k,tag,cls='')=>`<${tag} data-f="${k}"${cls?` class="${cls}"`:''}>${row?.[k]?esc(row[k]):''}</${tag}>`;
   return `<li data-i="${i}"${row?'':' class="inkPending"'}><div class="readingPosition">${i+1} · ${esc(m.position)} · ${esc(m.card)}${unoriented(m.orientation)?'':' · '+esc(m.orientation)}</div>${field('headline','h4')}${field('interpretation','p')}${joint?field('astro_note','p','cardAstroNote'):''}</li>`;
  }).join('')}</ol></div>`;
 }
 function renderUnified(r,meta,live,joint,astro){
  const slot=(tag,k,cls='')=>`<${tag} data-k="${k}"${cls?` class="${cls}"`:''}>${r[k]?esc(r[k]):''}</${tag}>`;
  const showAstro=joint||Boolean(r.astro_lens);
  return `<section class="tarotReading${live?' live':''}">
   ${astroRibbon(astro)}
   <div class="readingConclusion"><div class="readingLabel">${showAstro?text('AI 星盘联读 · 结论','AI tarot × chart · Conclusion'):text('AI 解读 · 结论','AI reading · Conclusion')}</div>
    ${slot('strong','conclusion')}</div>
   ${slot('p','overview','readingOverview')}
   ${showAstro?`<div class="readingAstroLens"><div class="readingLabel">☽ ${text('星盘共鸣 · 本命与牌阵对照','Astrological resonance · Chart × spread')}</div>${slot('p','astro_lens')}</div>`:''}
   ${live||r.insights?.length?`<div class="readingInsights"><h3>${text('关键启示','Key insights')}</h3><ul data-k="insights">${items(r.insights)}</ul></div>`:''}
   <div class="readingAdvice"><h3>${text('总结与建议','Summary & advice')}</h3>${slot('p','advice')}</div>
   ${live||r.follow_up?`<div class="readingFollow"><h3>${text('你可能还想问','A question you might ask next')}</h3>${slot('p','follow_up')}</div>`:''}
   ${cardsSection(meta,r.card_readings,showAstro)}
   <small>${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</small>
  </section>`;
 }
 // Preserve clean rendering for legacy saved journal entries created before schema unification.
 function renderLegacyJoint(r,meta){
  const cardRows=meta?.length;
  const fine=`<p class="fine">${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</p>`;
  const rowsHtml=cardRows?`<div class="readingCards"><h3>${text('逐张解读','Card by card')}</h3><ol>${meta.map((m,i)=>`<li><div class="readingPosition">${i+1} · ${esc(m.position)} · ${esc(m.card)}${unoriented(m.orientation)?'':' · '+esc(m.orientation)}</div><p>${esc(m.interpretation||'')}</p>${m.reflection?`<p class="fine">${esc(m.reflection)}</p>`:''}</li>`).join('')}</ol></div>`:'';
  return `<section class="aiReport"><div class="aiTop"><span>✦ ${text('外部 AI 解读','AI reading')}</span><b>${esc(r.title||'')}</b></div>${r.disclaimer?`<p class="fine">${esc(r.disclaimer)}</p>`:''}<p>${esc(r.overview||'')}</p>${rowsHtml}${cardRows?`<h3>${text('整合主题','Synthesis')}</h3>`:''}<p>${esc(r.synthesis||'')}</p><h3>${cardRows?text('可执行的一步','One practical step'):text('你可以这样做','What you can do')}</h3><p>${esc(r.action||'')}</p>${r.reflection_questions?.length?`<h3>${text('继续思考','Further reflection')}</h3><ul>${items(r.reflection_questions)}</ul>`:''}${r.disclaimer?'':fine}</section>`;
 }
 function render(result,{meta,live=false,joint,astro}={}){
  if(!result)return '';
  if(!live&&result.title&&result.synthesis&&!result.conclusion)return renderLegacyJoint(result,meta??result.card_readings);
  joint??=Boolean(result.astro_lens||result.route==='tarot_and_natal_chart');
  meta??=result.card_readings;
  return renderUnified(result,meta,live,joint,astro);
 }
 const dialog=$('readingDialog'),body=$('readingBody'),actions=$('readingActions');
 function show(markup,keepScroll=false){
  const top=keepScroll?body.scrollTop:0;
  body.innerHTML=markup;actions.replaceChildren();
  body.scrollTop=top;
  set('readingTitle','☽  '+text('AI 解读','AI reading')+'  ·  '+titleOf(getReading()));
  $('readingClose').setAttribute('aria-label',t().ai.close);
  if(!dialog.open)dialog.showModal();
  else if(!keepScroll)$('readingClose').focus({preventScroll:true});
 }
 function button(label,fn,primary=false){
  const b=document.createElement('button');b.type='button';b.className=primary?'primary':'ghost';
  b.textContent=label;b.onclick=fn;actions.append(b);return b;
 }
 function buildRitual(reading,astro){
  const elKeys=['Fire','Earth','Air','Water'];
  const elGlyph={Fire:'🜂',Earth:'🜃',Air:'🜁',Water:'🜄'};
  const counts=astro.spreadElements;
  const natal=astro.natalElements;
  const elBtns=elKeys.map(k=>{
   const label=tr(astro.elementMeta[k][0]);
   const n=counts[k]||0;
   const cN=natal?natal[k]||0:null;
   return `<button type="button" class="elPill${n?' has':''}" data-el="${k}" aria-pressed="false"><span>${elGlyph[k]} ${esc(label)}</span><b>${n}${cN!==null?`<small>/${cN}</small>`:''}</b></button>`;
  }).join('');
  const thumbs=reading.picks.map((p,i)=>{
   const cardMeta=astro.cards[i];
   const hasMatch=Boolean(cardMeta?.matches?.length);
   return `<button type="button" class="ritualCard${hasMatch?' matched':''}" data-peek="${i}" aria-pressed="false">${faceArt(p)}<span class="ritualPos">${i+1} · ${esc(cardMeta?.position||'')}</span><i class="ritualDot" aria-hidden="true"></i></button>`;
  }).join('');
  return `<section class="streamRitual" aria-label="${text('等待期互动牌阵罗盘','Interactive spread preview')}">
   <div class="ritualHead">
    <span>✦ ${text('能量罗盘 · 轻点元素或牌面先探线索','Energy compass · Tap elements or cards while writing')}</span>
    ${natal?`<small>${text('牌阵 / 本命','Spread / Natal')}</small>`:''}
   </div>
   <div class="ritualElements" role="group">${elBtns}</div>
   <p class="ritualNote" hidden></p>
   <div class="ritualDeck" role="group">${thumbs}</div>
   <div class="ritualPeek" hidden></div>
  </section>`;
 }
 function wireRitual(reading,astro){
  const box=body.querySelector('.streamRitual');
  if(!box)return;
  const note=box.querySelector('.ritualNote');
  const peek=box.querySelector('.ritualPeek');
  const key=keyOf(reading);
  const elBtns=box.querySelectorAll('[data-el]');
  elBtns.forEach(btn=>{
   btn.onclick=()=>{
    const activeNow=btn.getAttribute('aria-pressed')==='true';
    elBtns.forEach(b=>b.setAttribute('aria-pressed','false'));
    if(activeNow){note.hidden=true;return}
    btn.setAttribute('aria-pressed','true');
    const k=btn.dataset.el;
    const [nameStr,descStr]=astro.elementMeta[k];
    const n=astro.spreadElements[k]||0;
    const cN=astro.natalElements?astro.natalElements[k]||0:null;
    const dig=astro.dignities.find(d=>d.includes(tr(nameStr)))||astro.dignities[0]||'';
    note.textContent=`${tr(nameStr)}（${tr(descStr)}）：${text(`本次牌阵 ${n} 张`,`${n} in spread`)}${cN!==null?text(` · 本命个人星体 ${cN} 颗`,` · ${cN} personal natal`):''}${dig?' · '+dig:''}`;
    note.hidden=false;
   };
  });
  const cardBtns=box.querySelectorAll('[data-peek]');
  cardBtns.forEach(btn=>{
   btn.onclick=()=>{
    const i=Number(btn.dataset.peek);
    const activeNow=btn.getAttribute('aria-pressed')==='true';
    cardBtns.forEach(b=>b.setAttribute('aria-pressed','false'));
    if(activeNow){peek.hidden=true;return}
    btn.setAttribute('aria-pressed','true');
    const p=reading.picks[i],meta=astro.cards[i];
    const kw=key==='yn'?verdict(p.id):keywords(p);
    const prompt=hint(key,i);
    const matchText=meta?.matches?.length
     ?`☽ ${meta.matches.map(m=>`${m.body}·${m.sign}${m.house?text(`第${m.house}宫`,` H${m.house}`):''}（${m.kind}）`).join(' / ')}`
     :'';
    const doneRow=body.querySelector(`.live [data-i="${i}"]:not(.inkPending)`);
    peek.innerHTML=`<div class="peekTop"><strong>${i+1} · ${esc(meta.position)} · ${esc(meta.card)}</strong>${meta.attribution?`<span>Book T · ${esc(meta.attribution)}</span>`:''}</div>
     ${matchText?`<p class="peekMatch">${esc(matchText)}</p>`:''}
     <p><b>${text('传统关键词','Keywords')}：</b>${esc(kw)}</p>
     ${meta.bookMeaning?`<p class="fine">${esc(meta.bookMeaning)}</p>`:''}
     ${prompt?`<p class="peekPrompt">✧ ${esc(prompt)}</p>`:''}
     ${doneRow?`<button type="button" class="ghost peekJump">${text('这张牌已写完，跳过去读 ↓','Ready — jump to this card ↓')}</button>`:''}`;
    const jump=peek.querySelector('.peekJump');
    if(jump)jump.onclick=()=>doneRow.scrollIntoView({behavior:'smooth',block:'center'});
    peek.hidden=false;
   };
  });
 }
 function syncBgUI(){
  const btn=$('aiRead');
  if(!btn)return;
  if(job&&job.session===state.session&&!job.done){
   const total=job.data?.cards.length??state.selected.length;
   const done=job.cards.filter(Boolean).length;
   btn.disabled=false;
   btn.textContent=done>0
    ?text(`解读生成中 (${done}/${total}) · 点此查看`,`Generating (${done}/${total}) · View`)
    :text('解读生成中 · 点此回来查看','Generating… View progress');
   if(!dialog.open){
    set('aiStatus',text('☽ AI 正在后台继续解读，可稍后点击上方按钮随时回来查看。','☽ Generating in the background — reopen anytime above.'));
   }
  }
 }
 function progress(note){
  const el=body.querySelector('.streamStatus span');
  if(!el)return;
  const total=job.data.cards.length;
  const done=job.cards.filter(Boolean).length;
  const started=done||Object.keys(job.fields).length||Object.keys(job.streaming).length;
  const label=note||(!started
   ?text('正在为你写下解读…','Writing your reading…')
   :!job.fields.advice
    ?text('正在写下结论与建议…','Writing the conclusion and advice…')
    :done<total
     ?text(`正在逐张解读 · ${done}/${total}`,`Reading the cards · ${done}/${total}`)
     :text('正在整理最后的文字…','Finishing your reading…'));
  if(el.textContent!==label)el.textContent=label;
 }
 function liveActions(){
  button(text('先收起，后台继续','Continue in background'),()=>dialog.close());
  button(text('停止生成','Stop'),cancel);
 }
 function mountLiveDialog(activeJob){
  stopJar();
  const {reading,data,astro}=activeJob;
  if(!data){
   show(`<div class="lunarLoading readingPreparing" role="status"><strong>${text('正在整理你的牌阵…','Preparing your spread…')}</strong></div>`);
   liveActions();
   return;
  }
  const meta=data.cards.map(({position,card,orientation})=>({position,card,orientation}));
  show(`<div class="streamStatus" role="status" aria-live="polite"><i aria-hidden="true"></i><span></span></div>`+
   `<details class="ritualFold"><summary>✦ ${text('能量罗盘与牌面线索','Energy compass & card clues')}</summary>${buildRitual(reading,astro)}</details>`+
   render({},{meta,live:true,joint:data.route==='tarot_and_natal_chart',astro}));
  wireRitual(reading,astro);
  // Hydrate any sections/cards already received while the dialog was closed!
  const root=body.querySelector('.live');
  if(root){
   for(const [k,v] of Object.entries(activeJob.fields)){
    const el=root.querySelector(`[data-k="${k}"]`);
    if(!el)continue;
    if(Array.isArray(v))el.innerHTML=items(v);
    else el.textContent=String(v);
   }
   for(const [k,v] of Object.entries(activeJob.streaming)){
    if(k in activeJob.fields)continue;
    const el=root.querySelector(`[data-k="${k}"]`);
    if(!el)continue;
    el.classList.add('inkStreaming');
    el.textContent=String(v);
   }
   activeJob.cards.forEach((cardRow,i)=>{
    if(!cardRow)return;
    const li=root.querySelector(`[data-i="${i}"]`);
    if(!li)return;
    li.querySelectorAll('[data-f]').forEach(el=>{el.textContent=cardRow?.[el.dataset.f]||''});
    li.classList.remove('inkPending');
    body.querySelector(`.ritualCard[data-peek="${i}"]`)?.classList.add('ready');
   });
  }
  // Keep the canvas away from the controls and the streamed text.
  if(!matchMedia('(prefers-reduced-motion: reduce), (max-height: 480px)').matches){
   const sky=document.createElement('div');
   sky.className='readingSky';
   sky.innerHTML=`<small>${text('滑动星瓶，收集星光','Move the jar to catch stars')}</small>`;
   body.querySelector('.streamStatus').after(sky);
   jarGame=mountStarJar(sky,{compact:true,backdrop:true,initialFilled:activeJob.jarsFilled});
  }
  progress(activeJob.retryNote);
  liveActions();
 }
 function ink(el){
  el.classList.add('inkIn');
 }
 function recordEvent(activeJob,event){
  if(event.t==='delta'&&/^[a-z_]+$/.test(event.k)){
   activeJob.streaming[event.k]=String(event.v);
   activeJob.retryNote='';
  }else if(event.t==='field'&&/^[a-z_]+$/.test(event.k)){
   delete activeJob.streaming[event.k];
   activeJob.fields[event.k]=event.v;
   activeJob.retryNote='';
  }else if(event.t==='card'&&Number.isInteger(event.i)){
   activeJob.cards[event.i]=event.v;
   activeJob.retryNote='';
  }else if(event.t==='retry'){
   const from=event.from||0,to=Number.isInteger(event.to)?event.to:activeJob.data.cards.length;
   for(let i=from;i<to;i++)activeJob.cards[i]=null;
   if(from===0){activeJob.fields={};activeJob.streaming={}}
   activeJob.retryNote=text('有一段没通过校验，正在自动重写这一段…','A section failed validation; rewriting it…');
  }
 }
 function applyDOM(event){
  const root=body.querySelector('.live');
  if(!root)return;
  if(event.t==='delta'&&/^[a-z_]+$/.test(event.k)){
   const el=root.querySelector(`[data-k="${event.k}"]`);
   if(!el)return;
   el.classList.add('inkStreaming');
   if(el.textContent!==String(event.v))el.textContent=String(event.v);
  }else if(event.t==='field'&&/^[a-z_]+$/.test(event.k)){
   const el=root.querySelector(`[data-k="${event.k}"]`);
   if(!el)return;
   el.classList.remove('inkStreaming');
   if(Array.isArray(event.v))el.innerHTML=items(event.v);
   else el.textContent=String(event.v);
   ink(el);
  }else if(event.t==='card'&&Number.isInteger(event.i)){
   const li=root.querySelector(`[data-i="${event.i}"]`);
   if(!li)return;
   li.querySelectorAll('[data-f]').forEach(el=>{el.textContent=event.v?.[el.dataset.f]||''});
   li.classList.remove('inkPending');ink(li);
   body.querySelector(`.ritualCard[data-peek="${event.i}"]`)?.classList.add('ready');
  }else if(event.t==='retry'){
   const from=event.from||0,to=Number.isInteger(event.to)?event.to:Infinity;
   root.querySelectorAll('[data-i]').forEach(li=>{
    const idx=+li.dataset.i;
    if(idx<from||idx>=to)return;
    li.classList.add('inkPending');li.querySelectorAll('[data-f]').forEach(el=>el.replaceChildren());
    body.querySelector(`.ritualCard[data-peek="${idx}"]`)?.classList.remove('ready');
   });
   if(from===0)root.querySelectorAll('[data-k]').forEach(el=>{el.classList.remove('inkStreaming');el.replaceChildren()});
   return progress(text('有一段没通过校验，正在自动重写这一段…','A section failed validation; rewriting it…'));
  }else return;
  progress();
 }
 // Deltas contain the entire field so far. Paint only the newest value per frame.
 function flushStreaming(activeJob){
  for(const [k,v] of Object.entries(activeJob.streaming))applyDOM({t:'delta',k,v});
 }
 function receive(activeJob,event){
  if(!['delta','field','card','retry'].includes(event.t))return;
  recordEvent(activeJob,event);
  if(!dialog.open){
   if(event.t==='card'||event.t==='retry')syncBgUI();
   return;
  }
  if(event.t!=='delta'){
   applyDOM(event);
   return;
  }
  if(activeJob.frame)return;
  activeJob.frame=requestAnimationFrame(()=>{
   activeJob.frame=0;
   if(job!==activeJob||!dialog.open)return;
   flushStreaming(activeJob);
  });
 }
 function cancel(){
  stopJar();
  if(job){
   job.controller.abort();
   job=null;
  }
  if(dialog.open)dialog.close();
  const btn=$('aiRead');
  if(btn){
   btn.disabled=false;
   btn.textContent=state.session?.ai?tr('查看 AI 解读|View AI reading'):t().ai.read;
  }
  set('aiStatus','');
 }
 $('readingClose').onclick=()=>dialog.close();
 // Backdrop events target the dialog. Ignore clicks inside it and drags from the content.
 function onBackdrop(event){
  if(event.target!==dialog)return false;
  const {left,right,top,bottom}=dialog.getBoundingClientRect();
  return event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom;
 }
 let outside=false;
 dialog.addEventListener('pointerdown',event=>{outside=onBackdrop(event)});
 dialog.addEventListener('click',event=>{
  if(outside&&onBackdrop(event))dialog.close();
  outside=false;
 });
 // Closing the dialog only detaches the visual overlay; active AI generation keeps running!
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  const filledNow=stopJar();
  if(job&&!job.done)job.jarsFilled=filledNow;
  body.replaceChildren();actions.replaceChildren();
  syncBgUI();
 });
 function report(opts,keepScroll=false,jarsFilled=0){
  stopJar();
  const r=getReading();
  const isJoint=Boolean(r.ai?.route==='tarot_and_natal_chart'||r.ai?.astro_lens);
  const astro=isJoint&&r.cosmic?Cosmos.spreadAstroProfile(r,true):null;
  const badge=jarsFilled>0?`<p class="jarMemoryBadge">✦ ${text(`等待期间共接满 ${jarsFilled} 瓶主题星光`,`Filled ${jarsFilled} star ${jarsFilled>1?'jars':'jar'} while waiting`)}</p>`:'';
  show(badge+render(r.ai,{joint:isJoint,astro}),keepScroll);
  const hintEl=document.createElement('p');hintEl.className='readingLabel';
  hintEl.textContent=text('点击牌面，查看单张完整解读','Select a card for its full interpretation');
  body.append(hintEl,journalCards(r));
  suggestPair(body,state.session,r,()=>dialog.close());
  const note=document.createElement('p');note.className='notice';
  note.textContent=isJoint?t().ai.jointNotice:t().ai.notice;body.append(note);
  const shareButton=button(text('分享牌阵','Share spread'),()=>$('shareSpread').click());
  if(Cosmos.hasChart()){
   button(isJoint?text('纯塔罗重读','Tarot only'):text('☽ 结合星盘重读','☽ Read with chart'),async()=>{
    await Cosmos.attachToReading(!isJoint);
    opts.renderResults();
    interpret(opts,true);
   });
  }
  button(t().ai.retry,()=>interpret(opts,true));
  const saveButton=button(state.saved?t().saved:t().save,()=>{
   opts.save();saveButton.disabled=state.saved;
   saveButton.textContent=state.saved?t().saved:t().saveFail;
  },true);
  saveButton.disabled=state.saved;
  const pair=document.createElement('div');
  pair.className='reportPair';pair.append(shareButton,saveButton);actions.prepend(pair);
 }
 function failure(opts,current,code){
  stopJar();
  const msg=esc(message(code));
  const partial=body.querySelector('.live [data-k]:not(:empty), .live [data-i]:not(.inkPending)');
  if(partial){
   body.querySelector('.streamStatus')?.remove();
   body.querySelectorAll('.inkStreaming').forEach(el=>el.classList.remove('inkStreaming'));
   body.querySelector('.live')?.classList.add('halted');
   body.insertAdjacentHTML('afterbegin',`<div class="streamError" role="alert"><strong>${text('解读没有写完','Reading incomplete')}</strong><p>${msg}</p></div>`);
   body.scrollTop=0;actions.replaceChildren();
  }else show(`<div class="lunarLoading" role="alert"><strong>${text('暂时无法生成解读','Reading unavailable')}</strong><p>${msg}</p></div>`);
  if(current.ai)button(text('上次结果','Previous reading'),()=>report(opts));
  if(code==='ACCESS_REQUIRED')button(t().ai.settings,openSettings);
  button(text('重试','Retry'),()=>interpret(opts,true),true);
 }
 async function interpret(opts,refresh=false){
  if(!state.revealed)return;
  // Reopen the in-flight background reading seamlessly instead of starting a duplicate!
  if(job&&job.session===state.session&&!job.done){
   if(!refresh){
    if(!dialog.open)mountLiveDialog(job);
    return;
   }
   cancel();
  }else if(job){
   cancel();
  }
  if(state.session.ai&&!refresh){report(opts);return}
  const current=state.session,controller=new AbortController();
  const activeJob={
   session:current,reading:null,data:null,astro:null,controller,frame:0,
   fields:{},streaming:{},cards:[],retryNote:'',done:false,jarsFilled:0
  };
  job=activeJob;
  set('aiStatus','');
  // Streams stay alive with heartbeats, so only silence counts as a timeout.
  let idle,prepTimer;
  const beat=()=>{clearTimeout(idle);idle=setTimeout(()=>controller.abort(),90000)};
  const cap=setTimeout(()=>controller.abort(),360000);
  try{
   mountLiveDialog(activeJob);
   syncBgUI();
   // Supplemental references have local keyword/element fallbacks on slow networks.
   await Promise.race([
    Promise.allSettled([ensureNotes(),Cosmos.ensureSources()]),
    new Promise(resolve=>{prepTimer=setTimeout(resolve,1200)})
   ]);
   clearTimeout(prepTimer);
   if(job!==activeJob||current!==state.session)return;
   const reading=getReading(),data=inputFor(reading,opts.synthesis);
   const astro=Cosmos.spreadAstroProfile(reading,data.route==='tarot_and_natal_chart');
   activeJob.reading=reading;activeJob.data=data;activeJob.astro=astro;
   if(dialog.open)mountLiveDialog(activeJob);
   beat();
   const result=await stream(data,controller.signal,event=>{
    beat();
    if(job!==activeJob||current!==state.session)return;
    receive(activeJob,event);
   });
   if(job!==activeJob||current!==state.session)return;
   current.ai={...bindReading(reading,result),route:data.route,created_at:new Date().toISOString()};
   activeJob.done=true;
   const totalJars=dialog.open?stopJar():activeJob.jarsFilled;
   state.saved=false;set('toast','');opts.renderResults();
   if(dialog.open){
    report(opts,true,totalJars);
   }else{
    set('aiStatus',text('✦ AI 解读已生成完毕，点击上方按钮随时查看！','✦ Your AI reading is ready — click above to view!'));
   }
  }catch(e){
   if(job!==activeJob)return;
   if(dialog.open&&activeJob.frame)flushStreaming(activeJob);
   job=null;
   const code=controller.signal.aborted?'TIMEOUT':e.message;
   if(current!==state.session)return;
   opts.renderResults();
   if(dialog.open)failure(opts,current,code);
   else set('aiStatus',message(code));
  }finally{
   if(job===activeJob)job=null;
   cancelAnimationFrame(activeJob.frame);
   clearTimeout(prepTimer);clearTimeout(idle);clearTimeout(cap);
  }
 }
 return {openSettings,interpret,render,cancel};
})();
