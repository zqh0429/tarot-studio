import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { name, cards } from '../tarot/catalog.js';
import { faceArt } from '../tarot/decks.js';
import { questions, topics, spreads, spreadTitle, spreadHint, positions } from './catalog.js';

export function button(action, label, primary = false, disabled = false) {
  return `<button class="${primary ? 'primary' : 'ghost'}" data-action="${esc(action)}" ${disabled ? 'disabled' : ''}>${esc(tr(label))}</button>`;
}
const modeTitle = mode => tr(mode === 'private' ? '专属邀请|Exclusive link' : '开放邀请|Open link');
const option = (id, label, selected) => `<option value="${id}" ${selected === id ? 'selected' : ''}>${esc(label.includes('|') ? tr(label) : label)}</option>`;
const question = id => esc(tr(questions[id][2]));
const privacy = mode => tr(mode === 'private'
  ? '首位确认抽牌的人与你配对，双方都能查看牌面与合读。请私下发送链接。|The first person to confirm completes the pair. Both can see the cards and reading. Send privately.'
  : '最多 20 人分别配对。发起人默认只知道人数，参与者可以单独授权发起人查看。|Up to 20 independent pairs. The host sees only a count unless a guest shares their result.');
export const home = () => button('home', '返回合盘首页|Paired tarot home');
export function setup(form, session, code) {
  const [topic, recommended] = questions[form.question];
  return `<p>${tr('选一个共同问题，各自抽牌。等两个人都选好，再看牌面有什么呼应。|One question, two independent draws. Reveal both hands only when the pair is complete.')}</p>
    <div class="pairFields">
    <label>${tr('我们的关系|Relationship')}<select id="pairTopic">${Object.entries(topics).map(([id, text]) => option(id,text,topic)).join('')}</select></label>
    <label>${tr('共同问题|Shared question')}<select id="pairQuestion">${Object.entries(questions).filter(([,q]) => q[0] === topic).map(([id,q]) => option(id,q[2],form.question)).join('')}</select></label></div>
    <h3>${question(form.question)}</h3>
    <div class="pairFields"><label>${tr('共同牌阵|Shared spread')}<select id="pairSpread">${spreads.map(id => option(id, tr(spreadTitle(id)) + (id === recommended ? tr(' · 推荐| · Suggested') : ''), form.plan)).join('')}</select></label>
    <label>${tr('邀请方式|Invitation')}<select id="pairMode">${['private','open'].map(id => option(id, modeTitle(id), form.mode)).join('')}</select></label></div>
    <p>${positions(form.plan).map(s => tr(s)).join(' · ')} — ${tr(spreadHint(form.plan))}</p>
    <p>${privacy(form.mode)}</p>
    ${code ? `<div class="pairNotice"><strong>${tr('请保存恢复码，只展示这一次。换设备登录时使用，不要发给朋友。|Save this recovery code now. It is shown once. Never share it.')}</strong><input readonly value="${code}" aria-label="Recovery code">${button('copyCode','复制恢复码|Copy code')}${button('saved','已保存|Saved',true)}</div>` : ''}
    ${session.account ? `<div class="actions">${button('start','开始抽牌|Start draw',true,!!code)}${button('logout','退出合盘账号|Sign out',false,!!code)}</div>
      <h3>${tr('我的邀请|My invitations')}</h3>${session.history.map(r => `<button class="ghost pairHistory" data-action="visit:${r.id}">${modeTitle(r.mode)} · ${question(r.question)} · ${tr(spreadTitle(r.plan))} ›</button>`).join('') || tr('还没有邀请|No invitations yet')}`
      : `<p>${tr('游客可直接通过链接参与。发起邀请需注册，使用恢复码登录，无需邮箱。|Guests can join by link. Register to host using a recovery code, no email needed.')}</p>
        ${button('register','注册合盘账号|Register to host',true)}<details><summary>${tr('已有恢复码？|Have a recovery code?')}</summary><input id="pairCode" type="password" autocomplete="off" aria-label="Recovery code">${button('login','登录|Sign in')}</details>`}`;
}
export function header(room) {
  return `<p>${modeTitle(room.mode)} · ${tr(topics[questions[room.question][0]])} · ${tr(spreadTitle(room.plan))}</p><h3>${question(room.question)}</h3>`;
}
export function draw(form, selected, joining) {
  const slots = positions(form.plan), ready = selected.length === slots.length;
  const triangle = form.plan === 'triangle';
  return `${header(form)}<p>${tr(spreadHint(form.plan))}</p>
    <div class="pairSlots">${slots.map((s,i) => `<div><div class="pairBack ${i < selected.length ? 'picked' : ''}">${i < selected.length ? '✦' : i+1}</div>${tr(s)}</div>`).join('')}</div>
    ${triangle ? button('deal','洗牌并取第 7、14、21 张|Shuffle and deal 7, 14, 21',true,ready) : `<p>${ready ? tr('已选好，确认前可以撤销。|Ready. You can undo before confirming.') : tr('请为以下牌位选牌：|Choose a card for: ') + tr(slots[selected.length])}</p><div class="pairDeck">${Array.from({length: 78}, (_,i) => `<button class="pairBack" data-action="pick:${i}" aria-label="${tr('抽牌|Draw')} ${i+1}" ${ready || selected.includes(i) ? 'disabled' : ''} ${selected.includes(i) ? 'hidden' : ''}>✦</button>`).join('')}</div>`}
    <p>${joining ? tr('这是对方选定的问题和牌阵。无需登录，确认后无法重抽。|The host chose this question and spread. No sign-in needed. Your draw is final.') : tr('确认后只生成邀请，不会提前翻牌。|Confirm to create a link without revealing your cards.')}</p>
    <p>${joining && form.mode === 'private' ? tr('这是专属邀请，首位确认者与发起人都能看到两组牌和合读。|Exclusive invite: the first person to confirm and the host can both see the cards and reading.') : privacy(form.mode)}</p>
    <p>${tr('邀请有效期 72 小时，配对结果保留 7 天。|Invites last 72 hours. Results are kept for 7 days.')}${joining ? tr(' 游客请保留链接，在同一浏览器回看。| Guests: keep the link and use the same browser to return.') : ''}</p>
    <div class="actions">${button('undo','撤销|Undo',false,!selected.length)}${button('submit',joining ? '确认并揭晓|Confirm & reveal' : '确认并生成邀请|Confirm & invite',true,!ready)}${home()}</div>`;
}
function face(p) {
  return `<div>${faceArt(p)}<strong>${esc(name(cards[p.id]))}</strong> · ${tr(p.rev ? '逆位|Reversed' : '正位|Upright')}</div>`;
}
export function reveal(room, result, restricted) {
  const { a,b,reading,shared,busy } = result;
  const common = a.filter(p => b.some(q => q.id === p.id));
  return `<p>${tr(room.owner ? '你是 A · 发起人|You are A · Host' : '你是 B · 参与者|You are B · Guest')}</p>
    ${!shared ? `<p>${tr('只有你能看到这组牌与合读。授权后发起人也能查看，无法撤回。|Only you can see this pair. Sharing with the host is permanent.')}</p>${button('share','与发起人共享本组合盘|Share this pair with host')}` : `<p>${tr('本组双方可见|Visible to both of you')}</p>`}
    ${common.length ? `<p class="pairNotice">${tr('两人都抽到了：|Both drew: ')}${common.map(p => esc(name(cards[p.id]))).join(' · ')}</p>` : ''}
    ${reading ? `<h3 class="pairNotice">${esc(reading.conclusion)}</h3><p>${esc(reading.overview)}</p>` : ''}
    <div class="pairFaces"><strong>${tr('A · 发起人|A · Host')}</strong><strong>${tr('B · 参与者|B · Guest')}</strong></div>
    ${positions(room.plan).map((s,i) => `<article><h4>${tr(s)}</h4><div class="pairFaces">${face(a[i])}${face(b[i])}</div>${reading ? `<p>${esc(reading.comparisons[i].comparison)}</p>` : ''}</article>`).join('')}
    ${reading ? [['blind_spot','共同盲点|Shared blind spot'],['advice','试着这样做|Next step'],['discussion','一起聊聊|Talk about it']].map(([key,title]) => `<h4>${tr(title)}</h4><p>${esc(reading[key])}</p>`).join('') : `<p>${tr('合读只发送共同问题、关系、牌阵和两组牌给 AI，首次生成后本组共用。|Only the shared question, relationship, spread and both draws go to AI. One reading per pair.')}</p>${restricted ? `<input id="pairAccess" type="password" placeholder="${tr('解读访问码|Reading access code')}">` : ''}${button('read',busy ? '合读生成中…|Reading in progress…' : '生成 AI 合读|Read together with AI',true,busy)}`}`;
}
