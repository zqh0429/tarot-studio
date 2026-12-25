import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { name, cards } from '../tarot/catalog.js';
import { recommendSpread } from './solo.js';
import { diagramFor } from '../tarot/controls.js';
import { questions, topics, spreads, spreadTitle, spreadHint, positions } from './catalog.js';

export function button(action, label, primary = false, disabled = false) {
  return `<button class="${primary ? 'primary' : 'ghost'}" data-action="${esc(action)}" ${disabled ? 'disabled' : ''}>${esc(tr(label))}</button>`;
}
const modeTitle = mode => tr(mode === 'private' ? '专属邀请|Exclusive link' : '开放邀请|Open link');
const option = (id, label, selected) => `<option value="${id}" ${selected === id ? 'selected' : ''}>${esc(label.includes('|') ? tr(label) : label)}</option>`;
const question = id => esc(id.text ?? tr(questions[id][2]));
const privacy = mode => tr(mode === 'private'
  ? '首位确认抽牌的人与你配对，双方都能查看牌面与合读。请私下发送链接。|The first person to confirm completes the pair. Both can see the cards and reading. Send privately.'
  : '最多 20 人分别配对。发起人默认只知道人数，参与者可以单独授权发起人查看。|Up to 20 independent pairs. The host sees only a count unless a guest shares their result.');
export const home = () => button('home', '返回合盘首页|Paired tarot home');
function spreadOptions(plan,recommended) {
  return spreads.map(id => option(id, tr(spreadTitle(id)) + (id === recommended ? tr(' · 推荐| · Suggested') : ''), plan)).join('');
}
function preview(plan) {
  return `${diagramFor(plan)}<span><b>${positions(plan).map(s => tr(s)).join(' · ')}</b>${tr(spreadHint(plan))}</span>`;
}
export function updateQuestion(root,form,code) {
  const input = root.querySelector('#pairQuestion');
  if (!input) return;
  const recommended = recommendSpread(form.question.text);
  const invalid = !!form.question.text.trim() && !recommended;
  input.setAttribute('aria-invalid',String(invalid));
  root.querySelector('#pairHint').textContent = recommended
    ? tr('推荐：|Suggested: ') + tr(spreadTitle(recommended)) + tr('，也可以自己选。|. You can choose another spread.')
    : invalid ? tr('这个问题暂不适合合盘。试试问两人的关系、合作或好运，例如“我们怎样才能更好地沟通？”|Try a question about your relationship, collaboration or good fortune, e.g. “How can we communicate better?”')
    : tr('可以问感情、友情、合作或好运。|Ask about relationships, friendship, teamwork or good luck.');
  root.querySelector('#pairSpread').innerHTML = spreadOptions(form.plan,recommended);
  root.querySelector('.spreadPreview').innerHTML = preview(form.plan);
  const start = root.querySelector('[data-action="start"]');
  if (start) start.disabled = !!code || !recommended;
}
export function setup(form, session, code) {
  return `<p>${tr('写下你们想一起看的问题。打开邀请链接的人能看到原文，请勿填写隐私信息。|Everyone with the link can read the exact question. Avoid private details.')}</p>
    <label for="pairQuestion">${tr('共同问题|Shared question')}</label>
    <textarea id="pairQuestion" rows="3" maxlength="300" aria-describedby="pairHint" placeholder="${tr('例如：我们接下来的关系会怎样发展？|How might our relationship develop?')}">${esc(form.question.text)}</textarea>
    <div id="pairHint" role="status"></div>
    <div class="pairFields"><label>${tr('共同牌阵|Shared spread')}<select id="pairSpread"></select></label>
    <label>${tr('邀请方式|Invitation')}<select id="pairMode">${['private','open'].map(id => option(id, modeTitle(id), form.mode)).join('')}</select></label></div>
    <div class="spreadPreview"></div>
    <p>${privacy(form.mode)}</p>
    ${code ? `<div class="pairNotice"><strong>${tr('请保存恢复码，只展示这一次。换设备登录时使用，不要发给朋友。|Save this recovery code now. It is shown once. Never share it.')}</strong><input readonly value="${code}" aria-label="Recovery code">${button('copyCode','复制恢复码|Copy code')}${button('saved','已保存|Saved',true)}</div>` : ''}
    ${session.warming ? `<p class="fine">${tr('正在连接合盘服务…|Connecting paired service…')}</p>`
      : session.account ? `<div class="actions">${button('start','开始抽牌|Start draw',true,!!code)}${button('logout','退出合盘账号|Sign out',false,!!code)}</div>
      <h3>${tr('我的邀请|My invitations')}</h3>${session.history.map(r => `<button class="ghost pairHistory" data-action="visit:${r.id}">${modeTitle(r.mode)} · ${question(r.question)} · ${tr(spreadTitle(r.plan))} ›</button>`).join('') || tr('还没有邀请|No invitations yet')}`
      : `<p>${tr('游客可直接通过链接参与。发起邀请需注册，使用恢复码登录，无需邮箱。|Guests can join by link. Register to host using a recovery code, no email needed.')}</p>
        ${button('register','注册合盘账号|Register to host',true)}<details><summary>${tr('已有恢复码？|Have a recovery code?')}</summary><input id="pairCode" type="password" autocomplete="off" aria-label="Recovery code">${button('login','登录|Sign in')}</details>`}`;
}
export function header(room) {
  return `<p>${modeTitle(room.mode)} · ${room.question.source === 'pair' ? tr('共同问题|Shared question') : room.question.text ? tr('来自单人抽牌|From a solo draw') : tr(topics[questions[room.question][0]])} · ${tr(spreadTitle(room.plan))}</p><h3>${question(room.question)}</h3>`;
}
export function draw(form, joining) {
  return `${header(form)}
    <section class="tabletop"></section>
    <p>${joining ? tr('这是对方选定的问题和牌阵。无需登录，确认后无法重抽。|The host chose this question and spread. No sign-in needed. Your draw is final.') : tr('确认后只生成邀请，不会提前翻牌。|Confirm to create a link without revealing your cards.')}</p>
    <p>${joining && form.mode === 'private' ? tr('这是专属邀请，首位确认者与发起人都能看到两组牌和合读。|Exclusive invite: the first person to confirm and the host can both see the cards and reading.') : privacy(form.mode)}</p>
    <p>${tr('邀请有效期 72 小时，配对结果保留 7 天。|Invites last 72 hours. Results are kept for 7 days.')}${joining ? tr(' 游客请保留链接，在同一浏览器回看。| Guests: keep the link and use the same browser to return.') : ''}</p>
    <div class="actions">${home()}</div>`;
}
function cardLabel(side,p) {
  return `<div>${side} · <strong>${esc(name(cards[p.id]))}</strong> · ${tr(p.rev ? '逆位|Reversed' : '正位|Upright')}</div>`;
}
export function reveal(room, result, restricted) {
  const { a,b,reading,shared,busy } = result;
  const common = a.filter(p => b.some(q => q.id === p.id));
  return `<p>${tr(room.owner ? '你是 A · 发起人|You are A · Host' : '你是 B · 参与者|You are B · Guest')}</p>
    ${!shared ? `<p>${tr('只有你能看到这组牌与合读。授权后发起人也能查看，无法撤回。|Only you can see this pair. Sharing with the host is permanent.')}</p>${button('share','与发起人共享本组合盘|Share this pair with host')}` : `<p>${tr('本组双方可见|Visible to both of you')}</p>`}
    ${common.length ? `<p class="pairNotice">${tr('两人都抽到了：|Both drew: ')}${common.map(p => esc(name(cards[p.id]))).join(' · ')}</p>` : ''}
    ${reading ? `<h3 class="pairNotice">${esc(reading.conclusion)}</h3><p>${esc(reading.overview)}</p>` : ''}
    <div class="pairFaces pairSpreads">
      <div><strong>${tr('A · 发起人|A · Host')}</strong><div class="deck" data-hand="a"></div></div>
      <div><strong>${tr('B · 参与者|B · Guest')}</strong><div class="deck" data-hand="b"></div></div>
    </div>
    ${positions(room.plan).map((s,i) => `<article><h4>${tr(s)}</h4><div class="pairFaces">${cardLabel('A',a[i])}${cardLabel('B',b[i])}</div>${reading ? `<p>${esc(reading.comparisons[i].comparison)}</p>` : ''}</article>`).join('')}
    ${reading ? [['blind_spot','共同盲点|Shared blind spot'],['advice','试着这样做|Next step'],['discussion','一起聊聊|Talk about it']].map(([key,title]) => `<h4>${tr(title)}</h4><p>${esc(reading[key])}</p>`).join('') : `<p>${tr('合读只发送共同问题、关系、牌阵和两组牌给 AI，首次生成后本组共用。|Only the shared question, relationship, spread and both draws go to AI. One reading per pair.')}</p>${restricted ? `<input id="pairAccess" type="password" placeholder="${tr('解读访问码|Reading access code')}">` : ''}${button('read',busy ? '合读生成中…|Reading in progress…' : '生成 AI 合读|Read together with AI',true,busy)}`}`;
}
