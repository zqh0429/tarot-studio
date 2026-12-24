import { $, esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { questions, triangleDeal } from './catalog.js';
import { button, setup, header, draw, reveal, home } from './views.js';
import { poster } from './poster.js';

const form = { question: 'needs', plan: 'three', mode: 'private' };
let current, timer, recovery = '';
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
  if (!r.owner && !result && !r.closed) return draw(r,s.selected,true);
  const host = r.owner ? `<p>${tr('参与人数：|Participants: ')}${r.count} · ${r.closed ? tr('已截止|Closed') : tr('邀请截止：|Join until: ') + new Date(r.expires).toLocaleString()}</p>
    ${!r.closed ? `<input aria-label="${tr('邀请链接|Invitation URL')}" readonly value="${esc(invitation(r.id))}">
    <div class="actions">${button('copy','复制邀请链接|Copy invitation',true)}${navigator.share ? button('send','分享|Share') : ''}${button('poster','二维码海报|QR poster')}${!r.count ? button('cancel','取消邀请|Cancel invite') : ''}</div>
    ${s.poster ? `<img class="pairPoster" src="${s.poster}" alt="QR"><a download="arcana-pair.png" href="${s.poster}">${tr('保存海报，手机可长按|Save poster or long press')}</a>` : ''}` : ''}
    ${!r.count && !r.closed ? `<p>${tr('牌面已封存，等待对方确认抽牌。|Your cards are hidden until the other person confirms.')}</p>` : ''}
    ${r.mode === 'open' ? `<p>${tr('对方主动共享后，才会在这里展示结果。|Results appear here only when shared by a guest.')}</p>` : ''}
    ${r.results.length > 1 ? `<div class="actions">${r.results.map((item,i) => button('result:'+item.id, `配对 ${i+1}|Pair ${i+1}`,result.id === item.id)).join('')}</div>` : ''}` : '';
  return `${header(r)}${host}${result ? reveal(r,result,s.session.restricted) + `<p>${tr('结果保留至 |Available until ')}${new Date(result.until).toLocaleString()}</p>` : !r.owner ? `<p>${tr(messages.CLOSED)}</p>` : ''}
    <div class="actions">${button('refresh','刷新状态|Refresh')}${r.owner ? home() : button('home','我也要发起邀请|Host my own',true)}</div>`;
}
function render() {
  const s = current;
  if (!s) return;
  const body = s.failed ? button('refresh','重试|Retry') + (s.id ? home() : '') : !s.session || (s.id && !s.room) ? ''
    : s.room ? roomView(s) : s.drawing ? draw(form,s.selected,false) : setup(form,s.session,recovery);
  $('pairView').innerHTML = `<div class="panel"><div class="eyebrow">ARCANA · DUET</div><h2>${tr('双人合盘|Paired tarot')}</h2><div ${s.busy ? 'inert' : ''}>${body}</div><div role="status">${esc(tr(s.message || '|'))}</div></div>`;
}
function schedule(s) {
  clearTimeout(timer);
  const r = s.room;
  if (!r || s.busy || s.failed || !(resultOf(s)?.busy || (r.owner && !r.closed && !r.results.length))) return;
  timer = setTimeout(async () => {
    if (s !== current) return;
    if (!document.hidden) {
      try {
        const room = await api('room',{id:s.id});
        if (s !== current || s.busy) return;
        if (JSON.stringify(s.room) !== JSON.stringify(room)) { s.room = room; render(); }
      } catch { s.message = '未能自动更新，请手动刷新。|Auto-refresh failed. Refresh manually.'; if (s === current) render(); }
    }
    if (s === current) schedule(s);
  },8000);
}
async function run(s, action) {
  if (s.busy) return;
  clearTimeout(timer);
  const code = $('pairCode')?.value.trim(), access = $('pairAccess')?.value.trim();
  const payload = {id:s.id, result:resultOf(s)?.id};
  s.busy = true;
  s.message = action === 'read' ? '正在对照两组牌，请稍候…|Comparing both draws…' : '请稍候…|Please wait…';
  render();
  try {
    s.message = '';
    if (action === 'refresh') {
      s.session = await api('session');
      if (s.id) s.room = await api('room',{id:s.id});
      s.failed = false;
    } else if (['register','login','logout'].includes(action)) {
      const info = await api(action,{code});
      recovery = info.code || '';
      delete info.code;
      s.session = info;
    } else if (action === 'submit') {
      if (s.id) s.room = await api('join',{id:s.id,selected:s.selected});
      else {
        const room = await api('create',{...form, selected:s.selected, language:lang});
        if (current === s) open(room.id,room,s.session);
      }
    } else if (action === 'copy' || action === 'copyCode') {
      await navigator.clipboard.writeText(action === 'copy' ? invitation(s.id) : recovery);
      s.message = '已复制|Copied';
    } else if (action === 'send') await navigator.share({url:invitation(s.id),title:tr('双人合盘|Paired tarot')});
    else if (action === 'poster') s.poster = await poster(s.room,(await api('poster',{id:s.id})).qr);
    else if (action === 'cancel') {
      await api('cancel',{id:s.id});
      if (s === current) open();
    } else if (action === 'share' || action === 'read') s.room = await api(action,payload,access);
  } catch (error) {
    if (!s.session || (s.id && !s.room)) s.failed = true;
    if (error.name !== 'AbortError') s.message = messages[error.message] || (action.startsWith('copy') ? messages.SHARE_REQUIRED : '操作未完成，请稍后重试。|Could not complete. Please try again.');
  } finally {
    s.busy = false;
    if (current === s) {
      render();
      if (!s.message && ['submit','read'].includes(action)) window.scrollTo(0,0);
      schedule(s);
    }
  }
}
function open(id = '',room = null,session = null) {
  clearTimeout(timer);
  const s = current = {id,room,session,selected:[]};
  history.replaceState(null,'',id ? '#pair/'+encodeURIComponent(id) : '#pair');
  window.scrollTo(0,0);
  if (!room) run(s,'refresh');
  else { render(); schedule(s); }
}
function leave() {
  current = null;
  clearTimeout(timer);
  $('pairView').replaceChildren();
  if (location.hash.startsWith('#pair')) history.replaceState(null,'',location.pathname+location.search);
}
$('pairView').onchange = event => {
  const {id,value} = event.target;
  if (id === 'pairTopic' || id === 'pairQuestion') {
    form.question = id === 'pairTopic' ? Object.keys(questions).find(k => questions[k][0] === value) : value;
    form.plan = questions[form.question][1];
  } else if (id === 'pairSpread') form.plan = value;
  else if (id === 'pairMode') form.mode = value;
  else return;
  render();
};
$('pairView').onclick = event => {
  const s = current, el = event.target.closest('[data-action]');
  if (!el || !s || s.busy) return;
  const [action,arg] = el.dataset.action.split(':');
  const offset = $('pairView').querySelector('.pairDeck')?.scrollLeft;
  s.message = '';
  if (action === 'start') s.drawing = true;
  else if (action === 'saved') recovery = '';
  else if (action === 'home') return open();
  else if (action === 'visit') return open(arg);
  else if (action === 'result') s.resultId = arg;
  else if (action === 'pick') s.selected.push(Number(arg));
  else if (action === 'deal') s.selected = [...triangleDeal];
  else if (action === 'undo') (s.room || form).plan === 'triangle' ? s.selected = [] : s.selected.pop();
  else return run(s,action);
  render();
  if (offset) $('pairView').querySelector('.pairDeck').scrollLeft = offset;
  schedule(s);
};
export const Pair = {open,leave,render};
