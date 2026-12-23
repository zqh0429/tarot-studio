import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, citation, keywords, name } from './catalog.js';
import { Weave } from './interactions.js';
import { bindReading, spreadSlots } from './reading-slots.js';
import { titleOf, verdict } from './rules.js';
import { plans } from './spreads.js';
import { systemPrompt } from './reading-prompts.js';

export const ArcanaAI=(()=>{
 'use strict';
 // Fill this only for temporary front-end testing; it is visible to every site visitor.
 const FRONTEND_API_KEY='';
 const endpoint='https://wochovy.cc/v1/chat/completions';
 const model='deepseek-v4.1-flash-1214';
 let frontendKey=FRONTEND_API_KEY;
 let active=null;
 const text=(zh, en)=>lang==='zh'?zh:en;
 const cleanJSON=value=>{
  const raw=typeof value==='string'?value:value?.content;
  if(!raw)throw Error('EMPTY_RESPONSE');
  const trimmed=raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  try{return JSON.parse(trimmed)}catch{
   const start=trimmed.indexOf('{'),end=trimmed.lastIndexOf('}');
   if(start<0||end<=start)throw Error('INVALID_JSON');
   try{return JSON.parse(trimmed.slice(start,end+1))}catch{throw Error('INVALID_JSON')}
  }
 };
 const requiredString=(obj,key)=>typeof obj?.[key]==='string'&&obj[key].trim();
 function validate(result,draw,withChart){
  const fields=withChart?['title','overview','synthesis','action','disclaimer']:['conclusion','overview','advice','follow_up'];
  const list=withChart?result?.reflection_questions:result?.insights;
  if(!fields.every(k=>requiredString(result,k))||!Array.isArray(list)||!list.length||
     !list.every(s=>typeof s==='string'&&s.trim())||!Array.isArray(result.card_readings)||
     result.card_readings.length!==draw.length)throw Error('INVALID_SCHEMA');
  if(!withChart&&(list.length<2||list.length>3||!/^\s*[^?？]+[?？]\s*$/.test(result.follow_up)))throw Error('INVALID_SCHEMA');
  const parts=withChart?['interpretation','reflection']:['headline','meaning','signal','interpretation'];
  const card_readings=draw.map(({position,card,orientation},i)=>{
   const item=result.card_readings[i];
   if(item?.position!==position||item.card!==card||item.orientation!==orientation||
      !parts.every(k=>requiredString(item,k)))throw Error('INVALID_SCHEMA');
   const row={position,card,orientation};
   for(const k of parts)row[k]=item[k];
   return row;
  });
  if(withChart)return {...result,card_readings};
  const {conclusion,overview,insights,advice,follow_up}=result;
  return {conclusion,overview,insights,card_readings,advice,follow_up};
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
 function messagesFor(data){
  return [{role:'system',content:systemPrompt(data.route,data.language)},{role:'user',content:JSON.stringify(data)}];
 }
 async function api(data,signal){
  if(!frontendKey.trim())throw Error('KEY_REQUIRED');
  const response=await fetch(endpoint,{
   method:'POST',cache:'no-store',redirect:'error',signal,
   headers:{'Content-Type':'application/json',Authorization:`Bearer ${frontendKey.trim()}`},
   body:JSON.stringify({model,messages:messagesFor(data)})
  });
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('SDK');
  const body=await response.json();
  if(!response.ok){
   const code=({401:'AUTH',403:'DENIED',404:'MODEL',429:'RATE'})[response.status];
   throw Error(code||`HTTP ${response.status}`);
  }
  const choice=body.choices?.[0];
  if(choice?.finish_reason==='length')throw Error('LENGTH');
  if(!choice?.message?.content?.trim())throw Error('EMPTY_RESPONSE');
  return choice.message.content;
 }
 async function request(data,signal){
  const content=await api(data,signal);
  return validate(cleanJSON(content),data.cards,!!data.natal_chart);
 }
 function message(code){
  return ({
   SDK:text('模型接口没有返回 JSON，请检查网络或接口地址。','The model endpoint did not return JSON. Check the network or endpoint.'),
   KEY_REQUIRED:text('请先点击“AI 服务状态”填写 API Key。','Click “AI service status” and enter an API key first.'),
   BAD_INPUT:text('本次牌阵数据不完整，请重新抽牌。','The spread data is incomplete. Please draw again.'),
   EMPTY_RESPONSE:text('模型没有返回内容。','The model returned no content.'),
   INVALID_JSON:text('返回的 JSON 无法解析。','Invalid model JSON.'),
   INVALID_SCHEMA:text('返回格式或牌面与本次抽牌不符，请重试。','Response format or cards did not match the draw. Try again.'),
   AUTH:text('模型服务认证失败，请检查后台密钥。','Authentication failed. Check the server key.'),
   ORIGIN:text('请从解读服务所在站点打开页面。','Open the page from the reading service’s origin.'),
   DENIED:text('模型服务拒绝了请求，请检查访问权限。','The model provider denied access.'),
   MODEL:text('找不到模型，请检查后台配置。','Model not found. Check the server configuration.'),
   RATE:text('429 · 请求受限，请稍后再试。','429 · Rate limited. Try again later.'),
   LENGTH:text('模型输出被截断，请重试。','The model response was truncated.'),
   TIMEOUT:text('解读超时，请稍后再试。','Request timed out. Try again later.')
  })[code]||text('请求失败，请检查服务和网络。','Check the service and network.')+(/^HTTP \d+$/.test(code)?` (${code})`:'');
 }
 async function openSettings(){
  const d=$('aiDialog');
  if(d.open)return;
  d.innerHTML=`<form method="dialog" class="aiForm"><h2>${t().ai.settings}</h2>
   <p>${esc(model)}</p>
   <p class="sub">${text('密钥只保存在当前页面，刷新后会清空。','The key stays on this page and is cleared on refresh.')}</p>
   <label>${text('API Key','API Key')}<input id="aiKey" type="password" autocomplete="off" placeholder="sk-..."></label>
   <div class="actions"><button value="save" class="primary">${text('保存到本页','Use on this page')}</button><button value="cancel" class="ghost">${text('关闭','Close')}</button></div></form>`;
  d.onclose=()=>{
   if(d.returnValue==='save')frontendKey=$('aiKey')?.value.trim()||'';
   d.replaceChildren();
  };
  d.showModal();
 }
 function renderTarot(result){
  return `<section class="tarotReading">
   <div class="readingConclusion"><div class="readingLabel">${text('AI 解读 · 结论','AI reading · Conclusion')}</div>
    <strong>${esc(result.conclusion)}</strong></div>
   <p class="readingOverview">${esc(result.overview)}</p>
   <div class="readingInsights"><h3>${text('关键启示','Key insights')}</h3><ul>${result.insights.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
   <div class="readingAdvice"><h3>${text('总结与建议','Summary & advice')}</h3><p>${esc(result.advice)}</p></div>
   <div class="readingFollow"><h3>${text('你可能还想问','A question you might ask next')}</h3><p>${esc(result.follow_up)}</p></div>
   <small>${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</small>
  </section>`;
 }
 function render(result){
  if(!result)return '';
  if(result.conclusion&&result.insights)return renderTarot(result);
  const cardRows=result.card_readings?.length;
  const details=cardRows?`<h3>${text('整合主题','Synthesis')}</h3>`:'';
  return `<section class="aiReport"><div class="aiTop"><span>✦ ${text('外部 AI 解读','AI reading')}</span><b>${esc(result.title)}</b></div>${result.disclaimer?`<p class="fine">${esc(result.disclaimer)}</p>`:''}<p>${esc(result.overview)}</p>${details}<p>${esc(result.synthesis)}</p><h3>${cardRows?text('可执行的一步','One practical step'):text('你可以这样做','What you can do')}</h3><p>${esc(result.action)}</p>${result.reflection_questions?.length?`<h3>${text('继续思考','Further reflection')}</h3><ul>${result.reflection_questions.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}${result.disclaimer?'':`<p class="fine">${text('象征性解读，仅供自我反思，不是预测或专业建议。','Symbolic reflection, not a prediction or professional advice.')}</p>`}</section>`;
 }
 function cancel(){
  active?.abort();active=null;
  $('aiRead').disabled=false;set('aiStatus','');
 }
 async function interpret({synthesis,renderResults,renderDeck}){
  if(!state.revealed||active)return;
  const current=state.session,controller=new AbortController();
  active=controller;$('aiRead').disabled=true;
  const timer=setTimeout(()=>controller.abort(),120000);
  try{
   const reading=getReading();
   const data=inputFor(reading,synthesis);
   set('aiStatus',text('正在请求外部模型…','Requesting the model…'));
   const result=await request(data,controller.signal);
   if(active!==controller||current!==state.session)return;
   current.ai={...bindReading(reading,result),route:data.route,created_at:new Date().toISOString()};
   state.saved=false;set('toast','');renderDeck();renderResults();
   set('aiStatus',text('AI 解读已生成，保存可写入日记。','AI reading generated. Save to add it to your journal.'));
   if(state.view==='read'){
    const deck=$('deck');
    const top=Math.min(...[...deck.querySelectorAll('.turned')].map(el=>el.getBoundingClientRect().top));
    const bottom=$('aiReport').getBoundingClientRect().top;
    if(bottom-top<window.innerHeight*.65)window.scrollBy(0,top-20);
    else $('status').scrollIntoView({block:'start'});
   }
  }catch(e){if(active===controller)set('aiStatus',message(controller.signal.aborted?'TIMEOUT':e.message))}
  finally{
   clearTimeout(timer);
   if(active===controller){active=null;$('aiRead').disabled=false}
  }
 }
 return {openSettings,interpret,render,cancel};
})();
