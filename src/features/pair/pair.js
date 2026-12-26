import { $, esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { mountStarJar } from '../star-jar.js';
import { recommendSpread } from './solo.js';
import { mountTables, releaseTables } from './table.js';
import { button, idea, setup, invitationView, updateQuestion, header, draw, reveal, home } from './views.js';
import { saveWish, readWish, forgetWishes, chartFor } from './ritual.js';
import { topicFor } from './themes.js';
import { resonance } from './resonance.js';

const form = {question:{text:idea('rhythm',0),source:'pair'},plan:'resonance',mode:'private',theme:'rhythm',nickname:''};
let preset=0;
function chooseIdea(index){
  preset=index;
  form.question.text=idea(form.theme,index);
  if(!manualPlan)form.plan=index===0?'resonance':suggestion(form.question.text);
}
function suggestion(text){
  const plan=recommendSpread(text);
  return !plan||plan==='three'?'resonance':plan==='one'?'stars':plan;
}
let manualPlan = false;
let current, timer, recovery = '', cachedSession = null, warmingSession = null;
let pairJar = null, pairJarFilled = 0;
function stopPairJar(resetCount = true) {
  if (pairJar) pairJarFilled = resetCount ? 0 : pairJar.getFilled();
  pairJar?.destroy();
  pairJar = null;
}
const messages = {
  BAD_CODE: '恢复码无效，请核对。|Invalid recovery code.',
  CLOSED: '邀请已截止或已有人完成配对。|This invitation is closed or already taken.',
  NOT_FOUND: '链接无效或结果已过期。|Invalid link or expired result.',
  ACCESS_REQUIRED: '请填写正确的解读访问码。|Enter the correct reading access code.',
  KEY_REQUIRED: '服务端还未配置 AI。|AI is not configured on this server.',
  RATE: '请求过于频繁，请稍后再试。|Too many requests. Please try later.',
  SESSION: '请允许本站 Cookie，刷新后重试。|Allow cookies and reload.',
  UNAVAILABLE: '合盘需要支持此功能的 Worker 服务。|Paired tarot requires the Worker service.',
  LOGIN: '请先登录再发起邀请。|Sign in to host an invitation.',
  SHARE_REQUIRED: '请手动复制链接。|Please copy the link manually.',
};
async function api(action, data = {}, access = '') {
  const response = await fetch('/api/pair/' + action, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(access ? {'X-Reading-Code':access} : {}) },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => { throw Error('UNAVAILABLE'); });
  if (!response.ok) throw Error(result.error);
  return result;
}
const invitation = id => `${location.origin}/#pair/${id}`;
const resultOf = s => s.room?.results?.find(item => item.id === s.resultId) || s.room?.results?.[0];
function roomView(s) {
  const r = s.room, result = resultOf(s);
  if (!r.owner && !result && !r.closed) return s.accepted ? draw(r,true,s) : invitationView(r);
  const host = r.owner ? `<p>${tr('参与人数：|Participants: ')}${r.count} · ${r.closed ? tr('已截止|Closed') : tr('邀请截止：|Join until: ') + new Date(r.expires).toLocaleString()}</p>
    ${!r.closed ? `<input aria-label="${tr('邀请链接|Invitation URL')}" readonly value="${esc(invitation(r.id))}">
    <div class="actions">${button('copy','复制邀请链接|Copy invitation',true)}${navigator.share ? button('send','分享|Share') : ''}${button('poster','分享邀请卡 ↗|Invitation card')}${!r.count ? button('cancel','取消邀请|Cancel invite') : ''}</div>
` : ''}
    ${!r.count && !r.closed ? `<div class="duetWaiting">${tr("你的牌已封存 · 静候赴约|Sealed · Waiting for your guest")}</div><div class="deck" data-hand="sealed"></div><p>${tr('牌面已封存，等待对方确认抽牌。|Your cards are hidden until the other person confirms.')}</p>` : ''}
    ${r.mode === 'open' ? `<p>${tr('对方主动共享后，才会在这里展示结果。|Results appear here only when shared by a guest.')}</p>` : ''}
    ${r.results.length > 1 ? `<div class="actions">${r.results.map((item,i) => button('result:'+item.id, `配对 ${i+1}|Pair ${i+1}`,result.id === item.id)).join('')}</div>` : ''}` : '';
  return `${header(r)}${host}${result ? reveal(r,result,s.session.restricted,s.wish || readWish(r),s.quiet?.has(result.id)) + `<p>${tr('结果保留至 |Available until ')}${new Date(result.until).toLocaleString()}</p>` : !r.owner ? `<p>${tr(messages.CLOSED)}</p>` : ''}
    <div class="actions">${button('refresh','刷新状态|Refresh')}${r.owner ? home() : button('home','我也要发起邀请|Host my own',true)}</div>`;
}
function warm() {
  if (cachedSession) return Promise.resolve(cachedSession);
  return (warmingSession ??= api('session')
    .then((info) => {
      cachedSession = info;
      return info;
    })
    .catch(() => null)
    .finally(() => {
      warmingSession = null;
    }));
}
function render() {
  const s = current;
  if (!s) return;
  if (preset!==null) form.question.text=idea(form.theme,preset);
  const fallbackSession = !s.id && !s.session ? { account: false, history: [], warming: true } : s.session;
  const body = s.failed ? button('refresh','重试|Retry') + (s.id ? home() : '') : (s.id && (!s.session || !s.room)) ? ''
    : s.room ? roomView(s) : s.drawing ? draw(form,false,s) : setup(form,fallbackSession,recovery);
  const waiting = (s.busy && !s.silent) || Boolean(resultOf(s)?.busy);
  if (pairJar) {
    pairJarFilled = pairJar.getFilled();
    pairJar.destroy();
    pairJar = null;
  }
  $('pairView').innerHTML = `<div class="panel${waiting ? ' jarActive' : ''}"><div class="eyebrow">ARCANA · DUET</div><h2>${tr('双人合盘|Paired tarot')}</h2><div ${s.busy && !s.silent ? 'inert' : ''}>${body}</div><div role="status">${esc(tr(s.message || '|'))}</div></div>`;
  updateQuestion($('pairView'),form,recovery);
  const panel = $('pairView').querySelector('.panel');
  if (waiting && panel && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    pairJar = mountStarJar(panel, { backdrop: true, initialFilled: pairJarFilled });
  } else {
    pairJarFilled = 0;
  }
  mountTables($('pairView'), s, (s.room || form).plan, resultOf(s));
}
function schedule(s) {
  clearTimeout(timer);
  const r = s.room;
  if (!r || s.busy || s.failed || !(
    r.owner && !r.closed || r.results.some(item=>item.busy ||
      (item.shared && !s.finishedPolling && (!item.reading || (item.myHeart && !item.mutual))))
  )) return;
  timer = setTimeout(async () => {
    if (s !== current) return;
    if (!document.hidden && !document.querySelector('dialog[open]') && !s.preparing) {
      try {
        const room = await api('room',{id:s.id});
        if (s !== current || s.busy || s.room !== r) return;
        if (JSON.stringify(s.room) !== JSON.stringify(room)) {
          s.room = room; s.message = ''; render();
        }
        if (room.closed && ++s.polls >= 24) s.finishedPolling = true;
      } catch { s.message = '未能自动更新，请手动刷新。|Auto-refresh failed. Refresh manually.'; if (s === current) render(); }
    }
    if (s === current) schedule(s);
  },8000);
}
async function run(s, action, silent = false) {
  if (s.busy) return;
  let chart;
  if(action==='submit' && s.withSky){
    s.busy=true;
    const issue=$('duetIssue');
    const ritual=issue.closest('.duetRitual');
    ritual.inert=true;
    issue.textContent=tr('正在本机计算星盘…|Calculating locally…');
    try {
      chart=await chartFor(s,s.room?.question || {theme:form.theme});
    } catch {
      issue.textContent=tr('无法计算星盘。请检查日期、时间与城市，或取消星盘继续抽牌。|Check birth date, time and city or turn off the chart to continue.');
      issue.scrollIntoView({block:'center'});
      return;
    } finally { s.busy=false;ritual.inert=false; }
    if(current!==s)return;
    if(!s.withSky)chart=undefined;
  }
  clearTimeout(timer);
  const code = $('pairCode')?.value.trim(), access = $('pairAccess')?.value.trim();
  const payload = {id:s.id, result:resultOf(s)?.id};
  s.busy = true;
  s.silent = silent;
  if (!silent) {
    s.message = action === 'read' ? '正在对照两组牌，请稍候…|Comparing both draws…' : '请稍候…|Please wait…';
    render();
  }
  try {
    if (!silent) s.message = '';
    if (action === 'refresh') {
      const nextSession = await (warmingSession || api('session'));
      if (nextSession) {
        cachedSession = nextSession;
        s.session = nextSession;
      } else if (!s.session) {
        s.session = await api('session');
        cachedSession = s.session;
      }
      if (s.id) s.room = await api('room',{id:s.id});
      s.failed = false;
    } else if (['register','login','logout'].includes(action)) {
      const info = await api(action,{code});
      if(action!=='register'){forgetWishes();form.nickname='';s.wish='';}
      recovery = info.code || '';
      delete info.code;
      cachedSession = info;
      s.session = info;
    } else if (action === 'submit') {
      if (s.id) {
        s.room = await api('join',{id:s.id,selected:s.table.state.selected,nickname:s.nickname,chart});
        saveWish(s.room,s.wish);
        delete s.date;delete s.city;delete s.time;
      }
      else {
        const room = await api('create',{...form,chart,selected:s.table.state.selected, language:lang});
        saveWish(room,s.wish);
        cachedSession = null;
        if (current === s) open(room.id,room,s.session,s.wish);
      }
    } else if (action === 'copy' || action === 'copyCode') {
      await navigator.clipboard.writeText(action === 'copy' ? invitation(s.id) : recovery);
      s.message = '已复制|Copied';
    } else if (action === 'send') await navigator.share({url:invitation(s.id),title:tr('双人合盘|Paired tarot')});
    else if (action === 'cancel') {
      await api('cancel',{id:s.id});
      cachedSession = null;
      if (s === current) open();
    } else if (action === 'heart'){
      s.room = await api('heart',{...payload,willing:true,consent:true});
      s.finishedPolling=false;s.polls=0;
    } else if (action === 'share' || action === 'read') s.room = await api(action,payload,access);
  } catch (error) {
    if (!s.session || (s.id && !s.room)) s.failed = true;
    if (error.message==='CLOSED' && s.id) s.room=await api('room',{id:s.id}).catch(()=>s.room);
    if (error.name !== 'AbortError') s.message = messages[error.message] || (action.startsWith('copy') ? messages.SHARE_REQUIRED : '操作未完成，请稍后重试。|Could not complete. Please try again.');
  } finally {
    s.busy = false;
    s.silent = false;
    if (current === s) {
      render();
      if (!s.message && ['submit','register','login'].includes(action)) window.scrollTo(0,0);
      schedule(s);
    }
  }
}
function open(id = '',room = null,session = null,wish='') {
  clearTimeout(timer);
  releaseTables(current);
  const initialSession = session || (!id ? cachedSession : null);
  const s = current = {id,room,wish,session:initialSession,polls:0};
  history.replaceState(null,'',id ? '#pair/'+encodeURIComponent(id) : '#pair');
  window.scrollTo(0,0);
  if (!room) {
    render();
    run(s,'refresh', Boolean(!id));
  } else { render(); schedule(s); }
}
function leave() {
  stopPairJar();
  releaseTables(current);
  current = null;
  clearTimeout(timer);
  $('pairView').replaceChildren();
  if (location.hash.startsWith('#pair')) history.replaceState(null,'',location.pathname+location.search);
}
$('pairView').oninput = event => {
  const binding={duetDate:'date',duetTime:'time',duetCity:'city',duetWish:'wish'}[event.target.id];
  if(binding){current[binding]=event.target.value;return}
  if (event.target.id === 'pairName') {
    (current.id ? current : form).nickname = event.target.value;
    return;
  }
  if (event.target.id !== 'pairQuestion') return;
  preset=null;
  $('pairView').querySelectorAll('.duetIdeas button').forEach(b=>b.setAttribute('aria-pressed','false'));
  form.question.text = event.target.value;
  if(form.question.text.trim()){
    form.theme=topicFor(form.question,form.theme);
    $('pairView').querySelectorAll('.duetTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action==='theme:'+form.theme)));
  }
  if (!form.question.text.trim()) manualPlan = false;
  if (!manualPlan) form.plan = suggestion(form.question.text);
  updateQuestion($('pairView'),form,recovery);
};
$('pairView').onchange = event => {
  const {id,value} = event.target;
  if(id==='duetSky'){
    current.withSky=event.target.checked;
    $('duetBirth').hidden=!current.withSky;
    $('duetIssue').textContent='';
    return;
  }
  if (id === 'pairSpread') {
    manualPlan = true;
    form.plan = value;
  } else if (id === 'pairMode') form.mode = value;
  else return;
  render();
};
$('pairView').onclick = event => {
  const s = current, el = event.target.closest('[data-action]');
  if (!el || !s || (s.busy && !s.silent)) return;
  const [action,arg] = el.dataset.action.split(':');
  s.message = '';
  if(action==='accept'){
    s.accepted=true;render();window.scrollTo(0,0);return;
  }
  if(action==='quiet'){
    (s.quiet??=new Set()).add(resultOf(s).id);render();return;
  }
  if(action==='heart' && !confirm(tr('我愿意靠近，也同意在双方都选择愿意时向对方揭晓。确认后无法撤回。|I agree to reveal my yes only if we both say yes. This cannot be undone.')))return;
  if (action==='poster' || action==='keepsake') {
    if (s.preparing) return;
    const result=action==='keepsake'?resultOf(s):null;
    s.preparing=true;
    el.setAttribute('aria-busy','true');
    import('./poster.js').then(m=>{
      if(current===s && el.isConnected)m.showPoster(s.room,result,()=>api('poster',{id:s.id,publicCard:!!result}));
    }).catch(()=>{if(current===s){s.message='海报加载失败，请重试|Please retry';render()}})
      .finally(()=>{s.preparing=false;el.removeAttribute('aria-busy')});
    return;
  }
  if (action==='talk') {
    const text=tr(resonance(resultOf(s)).theme[4]);
    navigator.clipboard?.writeText(text).then(()=>el.textContent=tr('已复制|Copied')).catch(()=>window.prompt(tr('复制话题|Copy prompt'),text)) ?? window.prompt(tr('复制话题|Copy prompt'),text);
    return;
  }
  if (action==='share' && !confirm(tr('发起人将看到你的昵称、牌面和解读，共享后无法撤回。确认共享吗？|The host will see your nickname, cards and reading permanently for this pair. Share?')))return;
  if (action==='again') {
    manualPlan=false;
    form.theme=topicFor(s.room.question);
    form.nickname='';form.mode='private';chooseIdea(0);
    return open();
  }
  if (action==='theme' || action==='idea') {
    if (action==='theme')form.theme=arg;
    chooseIdea(action==='idea'?Number(arg):0);
    render();
    $('pairView').querySelector('[data-action="'+el.dataset.action+'"]')?.focus({preventScroll:true});
    return;
  }
  if (action === 'start' || action==='saved') {
    recovery='';s.drawing=true;window.scrollTo({top:0,behavior:'instant'});
  }
  else if (action === 'home') {if(s.id){form.nickname='';manualPlan=false;form.mode='private';chooseIdea(0)}return open()}
  else if (action === 'visit') return open(arg);
  else if (action === 'result') s.resultId = arg;
  else return run(s,action);
  render();
  schedule(s);
};
export const Pair = {open,leave,render,warm};
export { api, invitation, messages };
