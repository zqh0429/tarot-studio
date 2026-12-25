import { suggestPair } from '../pair/prompt.js';
import { journalCards } from './reading-detail.js';
import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, citation, keywords, name } from './catalog.js';
import { Weave } from './interactions.js';
import { bindReading, spreadSlots } from './reading-slots.js';
import { parseReading } from './reading-response.js';
import { titleOf, verdict } from './rules.js';
import { plans } from './spreads.js';

export const ArcanaAI=(()=>{
 'use strict';
 const endpoint='/api/reading';
 let accessCode='';
 let active=null;
 const text=(zh, en)=>lang==='zh'?zh:en;
 function cardInput(r){
  return spreadSlots(r.plan,r.picks).map(({label,prompt},i)=>{
   const p=r.picks[i];
   const card={position:tr(label),...(prompt?{position_prompt:tr(prompt)}:{}),card:name(cards[p.id]),orientation:p.rev===null?text('不分正逆位','No orientation'):p.rev?t().reversed:t().upright};
   if(p.rev===null)return {...card,verdict:verdict(p.id)};
   return {...card,keywords:keywords(p),waite_meaning:citation(p).body};
  });
 }
 function inputFor(r,synthesis){
  const chart=r.cosmic?Cosmos.aiContext():null,withChart=!!chart;
  const draw=cardInput(r);
  return {
   route:withChart?'tarot_and_natal_chart':'tarot_only',
   language:lang==='zh'?'中文':'English',
   topic:t().topics[r.topic],
   question:r.question||text('未提供具体问题，请围绕牌阵主题解读。','No specific question was provided; use the spread theme.'),
   spread:{id:r.plan,title:titleOf(r),description:tr(plans[r.plan][1]),positions:draw.map(c=>c.position)},
   cards:draw,
   ...(withChart?{
    local_summary:{tarot:synthesis(r),card_relationships:Weave.clip(r),chart_reflection:Cosmos.clip(r)},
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
 // The service streams one NDJSON event per finished section. Older servers
 // that only answer with JSON still work; they simply show everything at once.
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
   TIMEOUT:text('解读超时，请稍后再试。','Request timed out. Try again later.')
  })[code]||text('请求失败，请检查服务和网络。','Check the service and network.')+(/^HTTP \d+$/.test(code)?` (${code})`:'');
 }
 async function openSettings(){
  const d=$('aiDialog');
  if(d.open)return;
  let cfg;
  try{cfg=await api(null,AbortSignal.timeout(6000))}catch{
   set('aiStatus',message('SDK'));return
  }
  if(d.open)return;
  d.returnValue='';
  d.innerHTML=`<form method="dialog" class="aiForm"><h2>${t().ai.settings}</h2>
   <p>${esc(cfg.model)}</p>
   <p class="sub">${cfg.configured?text('后台已配置密钥。查看状态不会调用模型。','Server key configured. Checking status does not call the model.'):message('KEY_REQUIRED')}</p>
   ${cfg.restricted?`<label>${text('站点访问码（请勿输入 API Key）','Site access code (never enter an API key)')}<input id="readingCode" type="password" autocomplete="off" pattern="[!-~]+"></label>`:''}
   <div class="actions">${cfg.restricted?`<button class="primary" value="save">${text('本页使用','Use on this page')}</button>`:''}
   <button value="cancel" class="ghost" formnovalidate>${text('关闭','Close')}</button></div></form>`;
  d.onclose=()=>{
   if(d.returnValue==='save')accessCode=$('readingCode').value.trim();
   d.replaceChildren();
  };
  d.showModal();
 }
 // Every section owns a stable slot (data-k / data-i) so streamed text can
 // fill it in place, and the final report keeps the same layout and scroll.
 const unoriented=o=>/^(不分正逆位|No orientation)$/.test(o||'');
 const items=values=>(values||[]).map(s=>`<li>${esc(s)}</li>`).join('');
 function cardsSection(meta,rows,joint){
  if(!meta?.length)return '';
  return `<div class="readingCards"><h3>${text('逐张解读','Card by card')}</h3><ol>${meta.map((m,i)=>{
   const row=rows?.[i];
   const field=(k,tag,cls='')=>`<${tag} data-f="${k}"${cls?` class="${cls}"`:''}>${row?.[k]?esc(row[k]):''}</${tag}>`;
   return `<li data-i="${i}"${row?'':' class="inkPending"'}><div class="readingPosition">${i+1} · ${esc(m.position)} · ${esc(m.card)}${unoriented(m.orientation)?'':' · '+esc(m.orientation)}</div>${joint?field('interpretation','p')+field('reflection','p','fine'):field('headline','h4')+field('interpretation','p')}</li>`;
  }).join('')}</ol></div>`;
 }
 function renderTarot(r,meta,live){
  const slot=(tag,k,cls='')=>`<${tag} data-k="${k}"${cls?` class="${cls}"`:''}>${r[k]?esc(r[k]):''}</${tag}>`;
  return `<section class="tarotReading${live?' live':''}">
   <div class="readingConclusion"><div class="readingLabel">${text('AI 解读 · 结论','AI reading · Conclusion')}</div>
    ${slot('strong','conclusion')}</div>
   ${slot('p','overview','readingOverview')}
   ${live||r.insights?.length?`<div class="readingInsights"><h3>${text('关键启示','Key insights')}</h3><ul data-k="insights">${items(r.insights)}</ul></div>`:''}
   ${cardsSection(meta,r.card_readings,false)}
   <div class="readingAdvice"><h3>${text('总结与建议','Summary & advice')}</h3>${slot('p','advice')}</div>
   ${live||r.follow_up?`<div class="readingFollow"><h3>${text('你可能还想问','A question you might ask next')}</h3>${slot('p','follow_up')}</div>`:''}
   <small>${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</small>
  </section>`;
 }
 function renderJoint(r,meta,live){
  const slot=(tag,k,cls='')=>`<${tag} data-k="${k}"${cls?` class="${cls}"`:''}>${r[k]?esc(r[k]):''}</${tag}>`;
  const cardRows=meta?.length;
  const fine=`<p class="fine">${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</p>`;
  return `<section class="aiReport${live?' live':''}"><div class="aiTop"><span>✦ ${text('外部 AI 解读','AI reading')}</span>${slot('b','title')}</div>${live||r.disclaimer?slot('p','disclaimer','fine'):''}${slot('p','overview')}${cardsSection(meta,r.card_readings,true)}${cardRows?`<h3>${text('整合主题','Synthesis')}</h3>`:''}${slot('p','synthesis')}<h3>${cardRows?text('可执行的一步','One practical step'):text('你可以这样做','What you can do')}</h3>${slot('p','action')}${live||r.reflection_questions?.length?`<h3>${text('继续思考','Further reflection')}</h3><ul data-k="reflection_questions">${items(r.reflection_questions)}</ul>`:''}${r.disclaimer?'':fine}</section>`;
 }
 function render(result,{meta,live=false,joint}={}){
  if(!result)return '';
  joint??=!(result.conclusion&&result.insights);
  meta??=result.card_readings;
  return joint?renderJoint(result,meta,live):renderTarot(result,meta,live);
 }
 const dialog=$('readingDialog'),body=$('readingBody'),actions=$('readingActions');
 function show(markup,keepScroll=false){
  const top=body.scrollTop;
  body.innerHTML=markup;body.scrollTop=keepScroll?top:0;actions.replaceChildren();
  set('readingTitle','☽  '+text('AI 解读','AI reading')+'  ·  '+titleOf(getReading()));
  $('readingClose').setAttribute('aria-label',t().ai.close);
  if(!dialog.open)dialog.showModal();
  else if(!keepScroll)$('readingClose').focus({preventScroll:true});
 }
 function button(label,fn,primary=false){
  const b=document.createElement('button');b.type='button';b.className=primary?'primary':'ghost';
  b.textContent=label;b.onclick=fn;actions.append(b);return b;
 }
 function progress(note){
  const el=body.querySelector('.streamStatus span');
  if(!el)return;
  const total=body.querySelectorAll('.live [data-i]').length;
  const done=body.querySelectorAll('.live [data-i]:not(.inkPending)').length;
  const started=done||body.querySelector('.live [data-k]:not(:empty)');
  el.textContent=note||(!started
   ?text('正在读牌，第一段马上出现…','Reading the spread; the first section is on its way…')
   :done<total
    ?text(`正在逐段书写 · 已完成 ${done} / ${total} 张`,`Writing section by section · ${done} of ${total} cards`)
    :text('正在收束总结与建议…','Finishing the summary and advice…'));
 }
 function live(data){
  const meta=data.cards.map(({position,card,orientation})=>({position,card,orientation}));
  show(`<div class="streamStatus" role="status" aria-live="polite"><i aria-hidden="true"></i><span></span></div>`+
   render({},{meta,live:true,joint:data.route==='tarot_and_natal_chart'}));
  progress();
  button(text('停止解读','Stop'),()=>dialog.close());
 }
 function ink(el){
  el.classList.remove('inkIn');void el.offsetWidth;el.classList.add('inkIn');
 }
 function apply(event){
  const root=body.querySelector('.live');
  if(!root)return;
  if(event.t==='field'&&/^[a-z_]+$/.test(event.k)){
   const el=root.querySelector(`[data-k="${event.k}"]`);
   if(!el)return;
   if(Array.isArray(event.v))el.innerHTML=items(event.v);
   else el.textContent=String(event.v);
   ink(el);
  }else if(event.t==='card'&&Number.isInteger(event.i)){
   const li=root.querySelector(`[data-i="${event.i}"]`);
   if(!li)return;
   li.querySelectorAll('[data-f]').forEach(el=>{el.textContent=event.v?.[el.dataset.f]||''});
   li.classList.remove('inkPending');ink(li);
  }else if(event.t==='retry'){
   root.querySelectorAll('[data-i]').forEach(li=>{
    if(+li.dataset.i<event.from)return;
    li.classList.add('inkPending');li.querySelectorAll('[data-f]').forEach(el=>el.replaceChildren());
   });
   if(event.from===0)root.querySelectorAll('[data-k]').forEach(el=>el.replaceChildren());
   return progress(text('有一段没通过校验，正在重写这一段…','A section failed validation; rewriting it…'));
  }else return;
  progress();
 }
 function cancel(){
  active?.abort();active=null;
  if(dialog.open)dialog.close();
  $('aiRead').disabled=false;set('aiStatus','');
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
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  cancel();body.replaceChildren();actions.replaceChildren();
 });
 function report(opts,keepScroll=false){
  const r=getReading();
  show(render(r.ai),keepScroll);
  const hint=document.createElement('p');hint.className='readingLabel';
  hint.textContent=text('点击牌面，查看单张完整解读','Select a card for its full interpretation');
  body.append(hint,journalCards(r));
  suggestPair(body,state.session,r,()=>dialog.close());
  const note=document.createElement('p');note.className='notice';
  note.textContent=r.cosmic?t().ai.jointNotice:t().ai.notice;body.append(note);
  const shareButton=button(text('分享牌阵','Share spread'),()=>$('shareSpread').click());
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
  const msg=esc(message(code));
  const partial=body.querySelector('.live [data-k]:not(:empty), .live [data-i]:not(.inkPending)');
  if(partial){
   // Keep every finished paragraph on screen; only the unfinished slots dim.
   body.querySelector('.streamStatus')?.remove();
   body.querySelector('.live')?.classList.add('halted');
   body.insertAdjacentHTML('afterbegin',`<div class="streamError" role="alert"><strong>${text('解读没有写完','Reading incomplete')}</strong><p>${msg}</p></div>`);
   body.scrollTop=0;actions.replaceChildren();
  }else show(`<div class="lunarLoading" role="alert"><strong>${text('暂时无法生成解读','Reading unavailable')}</strong><p>${msg}</p></div>`);
  if(current.ai)button(text('上次结果','Previous reading'),()=>report(opts));
  if(code==='ACCESS_REQUIRED')button(t().ai.settings,openSettings);
  button(text('重试','Retry'),()=>interpret(opts,true),true);
 }
 async function interpret(opts,refresh=false){
  if(!state.revealed||active)return;
  if(state.session.ai&&!refresh){report(opts);return}
  const current=state.session,controller=new AbortController();
  active=controller;$('aiRead').disabled=true;set('aiStatus','');
  // Streams stay alive with heartbeats, so only silence counts as a timeout.
  let idle;
  const beat=()=>{clearTimeout(idle);idle=setTimeout(()=>controller.abort(),90000)};
  const cap=setTimeout(()=>controller.abort(),360000);
  try{
   const reading=getReading(),data=inputFor(reading,opts.synthesis);
   live(data);beat();
   const result=await stream(data,controller.signal,event=>{
    beat();
    if(active===controller&&dialog.open)apply(event);
   });
   if(active!==controller||current!==state.session||!dialog.open)return;
   current.ai={...bindReading(reading,result),route:data.route,created_at:new Date().toISOString()};
   state.saved=false;set('toast','');opts.renderDeck();opts.renderResults();report(opts,true);
  }catch(e){
   if(active!==controller||!dialog.open)return;
   failure(opts,current,controller.signal.aborted?'TIMEOUT':e.message);
  }finally{
   clearTimeout(idle);clearTimeout(cap);
   if(active===controller){active=null;$('aiRead').disabled=false}
  }
 }
 return {openSettings,interpret,render,cancel};
})();
