import { $, esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { mountStarJar } from '../star-jar.js';
import { recommendSpread } from './solo.js';
import { mountTables, releaseTables } from './table.js';
import { button, setup, updateQuestion, header, draw, reveal, home } from './views.js';
import { poster } from './poster.js';

const form = { question: {text:'',source:'pair'}, plan: 'three', mode: 'private' };
let manualPlan = false;
let current, timer, recovery = '', cachedSession = null, warmingSession = null;
let pairJar = null, pairJarHost = null;
function stopPairJar() {
  pairJar?.destroy();
  pairJar = null;
  pairJarHost?.remove();
  pairJarHost = null;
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
  if (!r.owner && !result && !r.closed) return draw(r,true);
  const host = r.owner ? `<p>${tr('参与人数：|Participants: ')}${r.count} · ${r.closed ? tr('已截止|Closed') : tr('邀请截止：|Join until: ') + new Date(r.expires).toLocaleString()}</p>
    ${!r.closed ? `<input aria-label="${tr('邀请链接|Invitation URL')}" readonly value="${esc(invitation(r.id))}">
    <div class="actions">${button('copy','复制邀请链接|Copy invitation',true)}${navigator.share ? button('send','分享|Share') : ''}${button('poster','二维码海报|QR poster')}${!r.count ? button('cancel','取消邀请|Cancel invite') : ''}</div>
    ${s.poster ? `<img class="pairPoster" src="${s.poster}" alt="QR"><a download="arcana-pair.png" href="${s.poster}">${tr('保存海报，手机可长按|Save poster or long press')}</a>` : ''}` : ''}
    ${!r.count && !r.closed ? `<div class="deck" data-hand="sealed"></div><p>${tr('牌面已封存，等待对方确认抽牌。|Your cards are hidden until the other person confirms.')}</p>` : ''}
    ${r.mode === 'open' ? `<p>${tr('对方主动共享后，才会在这里展示结果。|Results appear here only when shared by a guest.')}</p>` : ''}
    ${r.results.length > 1 ? `<div class="actions">${r.results.map((item,i) => button('result:'+item.id, `配对 ${i+1}|Pair ${i+1}`,result.id === item.id)).join('')}</div>` : ''}` : '';
  return `${header(r)}${host}${result ? reveal(r,result,s.session.restricted) + `<p>${tr('结果保留至 |Available until ')}${new Date(result.until).toLocaleString()}</p>` : !r.owner ? `<p>${tr(messages.CLOSED)}</p>` : ''}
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
  const fallbackSession = !s.id && !s.session ? { account: false, history: [], warming: true } : s.session;
  const body = s.failed ? button('refresh','重试|Retry') + (s.id ? home() : '') : (s.id && (!s.session || !s.room)) ? ''
    : s.room ? roomView(s) : s.drawing ? draw(form,false) : setup(form,fallbackSession,recovery);
  const waiting = (s.busy && !s.silent) || Boolean(resultOf(s)?.busy) || Boolean(fallbackSession?.warming);
  $('pairView').innerHTML = `<div class="panel"><div class="eyebrow">ARCANA · DUET</div><h2>${tr('双人合盘|Paired tarot')}</h2><div ${s.busy && !s.silent ? 'inert' : ''}>${body}</div><div role="status">${esc(tr(s.message || '|'))}</div><div class="pairJarSlot"></div></div>`;
  updateQuestion($('pairView'),form,recovery);
  const slot = $('pairView').querySelector('.pairJarSlot');
  if (waiting && slot) {
    if (!pairJar) {
      pairJarHost = document.createElement('div');
      slot.append(pairJarHost);
      pairJar = mountStarJar(pairJarHost, { compact: true });
    } else {
      slot.append(pairJarHost);
    }
    pairJar.setHint(
      resultOf(s)?.busy || s.message?.includes('对照')
        ? tr('AI 正在对照两组牌 · 移动鼠标接住星星|Comparing both draws · Catch stars while waiting')
        : tr('正在加载合盘 · 移动鼠标接住星星|Loading paired tarot · Catch stars while waiting'),
    );
  } else {
    stopPairJar();
  }
  mountTables($('pairView'), s, (s.room || form).plan, resultOf(s));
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
async function run(s, action, silent = false) {
  if (s.busy) return;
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
      recovery = info.code || '';
      delete info.code;
      cachedSession = info;
      s.session = info;
    } else if (action === 'submit') {
      if (s.id) s.room = await api('join',{id:s.id,selected:s.table.state.selected});
      else {
        const room = await api('create',{...form, selected:s.table.state.selected, language:lang});
        cachedSession = null;
        if (current === s) open(room.id,room,s.session);
      }
    } else if (action === 'copy' || action === 'copyCode') {
      await navigator.clipboard.writeText(action === 'copy' ? invitation(s.id) : recovery);
      s.message = '已复制|Copied';
    } else if (action === 'send') await navigator.share({url:invitation(s.id),title:tr('双人合盘|Paired tarot')});
    else if (action === 'poster') s.poster = await poster(s.room,(await api('poster',{id:s.id})).qr);
    else if (action === 'cancel') {
      await api('cancel',{id:s.id});
      cachedSession = null;
      if (s === current) open();
    } else if (action === 'share' || action === 'read') s.room = await api(action,payload,access);
  } catch (error) {
    if (!s.session || (s.id && !s.room)) s.failed = true;
    if (!silent && error.name !== 'AbortError') s.message = messages[error.message] || (action.startsWith('copy') ? messages.SHARE_REQUIRED : '操作未完成，请稍后重试。|Could not complete. Please try again.');
  } finally {
    s.busy = false;
    s.silent = false;
    if (current === s) {
      render();
      if (!s.message && ['submit','read'].includes(action)) window.scrollTo(0,0);
      schedule(s);
    }
  }
}
function open(id = '',room = null,session = null) {
  clearTimeout(timer);
  releaseTables(current);
  const initialSession = session || (!id ? cachedSession : null);
  const s = current = {id,room,session:initialSession};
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
  if (event.target.id !== 'pairQuestion') return;
  form.question.text = event.target.value;
  if (!form.question.text.trim()) manualPlan = false;
  if (!manualPlan) form.plan = recommendSpread(form.question.text) || 'three';
  updateQuestion($('pairView'),form,recovery);
};
$('pairView').onchange = event => {
  const {id,value} = event.target;
  if (id === 'pairSpread') {
    manualPlan = true;
    form.plan = value;
  } else if (id === 'pairMode') form.mode = value;
  else return;
  render();
};
$('pairView').onclick = event => {
  const s = current, el = event.target.closest('[data-action]');
  if (!el || !s || s.busy) return;
  const [action,arg] = el.dataset.action.split(':');
  s.message = '';
  if (action === 'start') s.drawing = true;
  else if (action === 'saved') recovery = '';
  else if (action === 'home') return open();
  else if (action === 'visit') return open(arg);
  else if (action === 'result') s.resultId = arg;
  else return run(s,action);
  render();
  schedule(s);
};
export const Pair = {open,leave,render,warm};
export { api, invitation, messages };
