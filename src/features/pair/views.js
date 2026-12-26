import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { name, cards, keywords } from '../tarot/catalog.js';
import { recommendSpread } from './solo.js';
import { diagramFor } from '../tarot/controls.js';
import { questions, topics, relationships, layoutFor, spreads, spreadTitle, spreadHint, positions } from './catalog.js';

import { resonance, axes, polygon } from './resonance.js';
import { faceArt } from '../tarot/decks.js';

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
  return `${diagramFor(layoutFor(plan))}<span><b>${positions(plan).map(s => tr(s)).join(' · ')}</b>${tr(spreadHint(plan))}</span>`;
}
export function updateQuestion(root,form,code) {
  const input = root.querySelector('#pairQuestion');
  if (!input) return;
  const proposed = recommendSpread(form.question.text);
  const recommended = proposed==='three'?'resonance':proposed==='one'?'stars':proposed;
  const invalid = !!form.question.text.trim() && !recommended;
  input.setAttribute('aria-invalid',String(invalid));
  root.querySelector('#pairHint').textContent = recommended
    ? tr('推荐：|Suggested: ') + tr(spreadTitle(recommended)) + tr('，也可以自己选。|. You can choose another spread.')
    : invalid ? tr('这个问题暂不适合合盘。试试问两人的关系、合作或好运，例如“我们怎样才能更好地沟通？”|Try a question about your relationship, collaboration or good fortune, e.g. “How can we communicate better?”')
    : tr('可以问感情、友情、合作或好运。|Ask about relationships, friendship, teamwork or good luck.');
  root.querySelector('#pairSpread').innerHTML = spreadOptions(form.plan,recommended);
  root.querySelector('.spreadPreview').innerHTML = preview(form.plan);
  const start = root.querySelector('[data-action="start"],[data-action="register"]');
  if (start) start.disabled = !!code || !recommended;
}
const prompts = {
  love:['我们到底有多合拍？|How compatible are we?','我们在哪些地方最有灵魂上的默契？|Where do we feel most in sync?','我们对未来的期待有多接近？|How close are our hopes for the future together?'],
  friends:['我们最能给彼此什么支持？|How do we support our friendship?','我们最有默契的瞬间是什么？|When are we most in sync?','我们能给彼此带来什么好运？|What good fortune could we bring each other?'],
  crush:['在彼此眼中，我们是什么样的人？|How do we see each other in this connection?','我们之间的心动来自哪里？|What makes our connection feel special?','如果再靠近一步，我们各自在意什么？|What matters if we move closer?'],
  team:['我们合作时，最合拍的地方在哪里？|Where are we in sync as teammates?','我们怎样分工更有默契？|How can we collaborate better?','我们可以一起把握什么机会？|What opportunity could we pursue together?']
};
export const idea=(relation,index)=>tr(prompts[relation][index]);
export const nicknameField = value => `<label class="duetName">${tr('你的昵称（选填）|Your nickname (optional)')}<input id="pairName" autocomplete="off" maxlength="12" value="${esc(value||'')}" placeholder="${tr('对方可见，留空也可以|Visible to your partner')}"></label>`;
export function setup(form, session, code) {
  if(code)return `<div class="pairNotice"><h3>${tr('把恢复码留给自己|Keep your recovery code')}</h3><p>${tr('换设备时用它找回邀请。只显示这一次，请勿发给朋友。|Shown once. Keep it private to recover invitations on another device.')}</p><input readonly value="${esc(code)}" aria-label="Recovery code">${button('copyCode','复制恢复码|Copy code')}${button('saved','已保存，去抽牌|Saved · Draw now',true)}</div>`;
  const rel=form.relationship;
  return `<div class="duetStart">
    <p class="duetLead">${tr('各抽一组牌，看看你们在哪件事上最有默契。|Draw in secret. When both hands are ready, open them together.')}</p>
    <div class="duetSteps"><span>${tr('Ⅰ  选题抽牌|Ⅰ  Draw')}</span><em>✧</em><span>${tr('Ⅱ  送出邀请|Ⅱ  Invite')}</span><em>✧</em><span>${tr('Ⅲ  双人揭晓|Ⅲ  Reveal')}</span></div>
    <div class="duetTabs" role="group" aria-label="${tr('你们的关系|Your relationship')}">${Object.entries(relationships).map(([id,label])=>`<button data-action="relation:${id}" aria-pressed="${id===rel}">${tr(label)}</button>`).join('')}</div>
    <div class="duetIdeas">${prompts[rel].map((q,i)=>`<button data-action="idea:${i}" aria-pressed="${form.question.text===tr(q)}"><i>✧</i>${tr(q)}</button>`).join('')}</div>
    <label for="pairQuestion">${tr('共同问题 · 可自由改写|Your question · edit freely')}</label>
    <textarea id="pairQuestion" rows="2" maxlength="300" aria-describedby="pairHint">${esc(form.question.text)}</textarea>
    <div id="pairHint" role="status"></div>
    <div class="pairFields"><label>${tr('共同牌阵|Spread')}<select id="pairSpread"></select></label>
    <label>${tr('邀请方式|Invitation')}<select id="pairMode">${['private','open'].map(id => option(id, modeTitle(id), form.mode)).join('')}</select></label></div>
    <div class="spreadPreview"></div>
    ${nicknameField(form.nickname)}
    <p class="fine">${tr('链接持有人可看到问题和发起人昵称。|The link shows the question and host nickname. ')}${privacy(form.mode)}</p>
    ${session.warming ? `<p class="fine">${tr('正在连接合盘服务…|Connecting…')}</p>`
      : session.account ? `<div class="actions">${button('start','抽我的牌|Draw my cards',true)}</div>
      <details class="duetHistory" ${session.history.length?'open':''}><summary>${tr('我的邀请|My invitations')} · ${session.history.length}</summary>${session.history.map(r => `<button class="ghost pairHistory" data-action="visit:${r.id}">${modeTitle(r.mode)} · ${question(r.question)} ›</button>`).join('')}</details>${button('logout','退出合盘账号|Sign out')}`
      : `<div class="actions">${button('register','创建合盘账号，去抽牌|Register & draw',true)}</div><small>${tr('无需邮箱，凭恢复码登录。受邀者可直接抽牌。|No email needed. Guests can draw without signing in.')}</small>
       <details><summary>${tr('已有恢复码？|Have a recovery code?')}</summary><input id="pairCode" type="password" autocomplete="off" aria-label="Recovery code">${button('login','登录|Sign in')}</details>`}
    </div>`;
}
export function header(room) {
  const rel=room.relationship || room.question.relationship;
  const topic=rel?tr(relationships[rel]):room.question.text?tr(room.question.source==='pair'?'共同问题|Shared question':'来自单人抽牌|Solo draw'):tr(topics[questions[room.question][0]]);
  return `<div class="duetHeadline"><small>${modeTitle(room.mode)} · ${topic} · ${tr(spreadTitle(room.plan))}</small><h3>${question(room.question)}</h3></div>`;
}
export function draw(form, joining, guestName) {
  return `${joining?`<p class="duetLead">${esc(form.hostName||tr('一位朋友|A friend'))}${tr(' 已封好自己的牌，等你赴约。| has sealed their cards for you.')}</p>`:''}
    ${header(form)}
    ${joining?nicknameField(guestName):''}
    <section class="tabletop"></section>
    <p>${joining ? tr('无需登录。确认后无法重抽，保留链接在同一浏览器回看。|No login. Your draw is final. Keep the link to return in this browser.') : tr('封好自己的牌，等对方确认才揭晓。|Cards stay hidden until your guest confirms.')}</p>
    <p class="fine">${joining&&form.mode==='open'?tr('结果和昵称默认仅你可见。你可以在揭晓后决定是否与发起人共享。|Your result and name stay private unless you choose to share with the host.'):privacy(form.mode)}</p>
    <p class="fine">${tr('邀请有效期 72 小时，结果保留 7 天。|Invitations last 72 hours. Results last 7 days.')}</p>
    <div class="actions">${home()}</div>`;
}
function portrait(result,room){
  const {values,total,peak,theme}=resonance(result);
  const host=esc(room.hostName||tr('发起人|Host')),guest=esc(result.guestName||tr('赴约者|Guest'));
  return `<section class="duetPortrait">
    <div class="duetNames">${host}　✦　${guest}</div>
    <h3>${tr(theme[2])}</h3>
    <div class="duetNumber">${total}<small>%</small></div><div>${tr('牌面合拍度|Card affinity')}</div>
    <p>${tr(theme[3])}</p>
    <div class="duetGraph">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        ${[26,52,78,92].map(r=>`<polygon points="${polygon([100,100,100,100,100],r).join(' ')}"/>`).join('')}
        ${polygon([100,100,100,100,100],92).map(([x,y])=>`<path d="M100 100L${x} ${y}"/>`).join('')}
        <polygon class="shape" points="${polygon(values,92).join(' ')}"/>
        ${polygon(values,92).map(([x,y])=>`<path class="jewel" transform="translate(${x} ${y})" d="M0 -6L4 0L0 6L-4 0Z"/>`).join('')}
      </svg>
      <ol>${axes.map(([axis],i)=>`<li class="${i===peak?'peak':''}"><span>${tr(axis)}</span><b>${values[i]}</b></li>`).join('')}</ol>
    </div>
    <div class="actions">${button('keepsake','分享合拍卡 ↗|Share our card',true)}${button('again','再邀一位朋友|Invite another friend')}</div>
    <small>${tr('分享图仅含称号、分数与话题，扫码可发起新合盘。|The card shares a title, scores and a conversation prompt. Scan to start a new pair.')}</small>
    <details><summary>${tr('合拍度是怎么算的？|How does it work?')}</summary><p>${tr('按同一牌位的元素、牌阶和正逆位比较，参考同牌呼应与差异互补，将五项分数调到同一基准后，取各位置平均。共同牌只用于解读。以下权重仅用于塔罗游戏，不衡量真实关系。|We compare elements, ranks, orientation and contrasts across matching positions. The shared card adds context only. These playful weights do not measure a real relationship.')}</p>${axes.map(([label,w])=>tr(label)+' '+w+'%').join(' · ')}</details>
    <div class="duetTalk"><small>${tr('留给彼此的一句话|A question for two')}</small><h4>${tr(theme[4])}</h4>${button('talk','复制话题|Copy prompt')}</div>
  </section>`;
}
function cardLabel(side,p) {
  return `<div>${side} · <strong>${esc(name(cards[p.id]))}</strong> · ${tr(p.rev ? '逆位|Reversed' : '正位|Upright')}</div>`;
}
export function reveal(room, result, restricted) {
  const { a,b,reading,shared,busy } = result;
  const common = a.filter(p => b.some(q => q.id === p.id));
  return `${portrait(result,room)}${result.bridge?`<div class="duetBridge">${faceArt(result.bridge)}<div><small>${tr('你们的共同牌|Your shared card')}</small><h3>${esc(name(cards[result.bridge.id]))} · ${tr(result.bridge.rev?'逆位|Reversed':'正位|Upright')}</h3><p>${esc(keywords(result.bridge))}</p></div></div>`:''}
    <p>${tr(room.owner ? '你是 A · 发起人|You are A · Host' : '你是 B · 参与者|You are B · Guest')}</p>
    ${!shared ? `<p>${tr('只有你能看到这组牌与合读。授权后发起人也能查看，无法撤回。|Only you can see this pair. Sharing with the host is permanent.')}</p>${button('share','与发起人共享本组合盘|Share this pair with host')}` : `<p>${tr('本组双方可见|Visible to both of you')}</p>`}
    ${common.length ? `<p class="pairNotice">${tr('两人都抽到了：|Both drew: ')}${common.map(p => esc(name(cards[p.id]))).join(' · ')}</p>` : ''}
    ${reading ? `<h3 class="pairNotice">${esc(reading.conclusion)}</h3><p>${esc(reading.overview)}</p>` : `<p>${tr('合读只发送共同问题、关系、牌阵和两组牌给 AI，首次生成后本组共用。|Only the shared question, relationship, spread and both draws go to AI. One reading per pair.')}</p>${restricted ? `<input id="pairAccess" type="password" placeholder="${tr('解读访问码|Reading access code')}">` : ''}${button('read',busy ? '合读生成中…|Reading in progress…' : '生成 AI 合读|Read together with AI',true,busy)}`}
    <div class="pairFaces pairSpreads">
      <div><strong>${tr('A · 发起人|A · Host')}</strong><div class="deck" data-hand="a"></div></div>
      <div><strong>${tr('B · 参与者|B · Guest')}</strong><div class="deck" data-hand="b"></div></div>
    </div>
    ${positions(room.plan).map((s,i) => `<article><h4>${tr(s)}</h4><div class="pairFaces">${cardLabel('A',a[i])}${cardLabel('B',b[i])}</div>${reading ? `<p>${esc(reading.comparisons[i].comparison)}</p>` : ''}</article>`).join('')}
    ${reading ? [['blind_spot','共同盲点|Shared blind spot'],['advice','试着这样做|Next step'],['discussion','一起聊聊|Talk about it']].map(([key,title]) => `<h4>${tr(title)}</h4><p>${esc(reading[key])}</p>`).join('') : ''}`;
}

