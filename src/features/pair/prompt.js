import { esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { mountStarJar } from '../star-jar.js';
import { api, invitation, messages } from './pair.js';
import { canPair, validHand } from './solo.js';
import { ritual, chartFor, saveWish } from './ritual.js';
import { topicFor } from './themes.js';
import { spreadTitle } from './catalog.js';

const invites = new WeakMap();
const celebrated = new WeakSet();
export function suggestPair(body, session, {question, plan, picks}, close) {
  if (!canPair(question,plan) || !validHand(plan,picks)) return;
  const panel = document.createElement('section');
  panel.className = 'soloPair';
  panel.innerHTML = `<h3>${tr('这个问题，适合两个人一起看|Try this question together')}</h3>
    <p>${esc(question)} · ${esc(tr(spreadTitle(plan)))}</p>
    <p>${tr('把专属链接私发给对方。打开链接就能看到原问题，确认抽牌后才会一起揭晓两组牌。你的单人解读不会分享。|Send privately. The question is visible immediately, but both hands are revealed only after the first guest confirms. Your solo reading stays private.')}</p>
    <details class="duetExtras"><summary>☽ ${tr('私人心意与星盘合读（选填）|Private wish & chart (optional)')}</summary>
    ${ritual({},true,topicFor({text:question})).replaceAll('id="duet','data-solo="duet')}</details>
    <div class="actions"></div><small role="status"></small>`;
  body.append(panel);
  const actions = panel.querySelector('.actions'), status = panel.querySelector('small[role=status]');
  const extras=panel.querySelector('.duetExtras');
  const field=key=>extras.querySelector('[data-solo="duet'+key+'"]');
  field('Sky').onchange=()=>{field('Birth').hidden=!field('Sky').checked};
  function add(label, click) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = actions.childElementCount ? 'ghost' : 'primary';
    button.textContent = tr(label);
    button.onclick = click;
    actions.append(button);
    return button;
  }
  async function generate() {
    create.disabled = true;
    extras.inert=true;
    const wish=field('Wish').value;
    let chart;
    if(!invites.has(session) && field('Sky').checked){
      try{
        chart=await chartFor({date:field('Date')?.value,time:field('Time')?.value,city:field('City')?.value},{text:question});
      }catch{
        create.disabled=false;
        extras.inert=false;
        status.textContent=tr('请核对日期、时间与城市，或取消加入星盘。|Check birth details or opt out of chart comparison.');
        return;
      }
    }
    status.textContent = tr('正在生成链接…|Creating link…');
    const jar = mountStarJar(panel, {
      compact: true,
      hint: tr('正在生成合盘链接 · 移动鼠标接住星星|Creating paired link · Catch stars while waiting'),
    });
    try {
      if (!invites.has(session)) {
        const language = lang;
        invites.set(session, api('session').then(() => api('create',{
          question, plan, language, chart, mode:'private', picks:picks.map(({id,rev}) => ({id,rev})),
        })));
      }
      const room = await invites.get(session);
      const {id}=room;
      saveWish(room,wish);
      extras.remove();
      const url = invitation(id);
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = url;
      input.setAttribute('aria-label',tr('邀请链接|Invitation URL'));
      actions.before(input);
      actions.replaceChildren();
      status.textContent = tr('首位确认者与你配对。链接 72 小时有效，请保留链接并用当前浏览器回看。|First confirmation wins. Keep this 72-hour link and return in this browser.');
      add('复制邀请链接|Copy invitation',async () => {
        try { await navigator.clipboard.writeText(url); status.textContent = tr('已复制|Copied'); }
        catch { input.select(); status.textContent = tr(messages.SHARE_REQUIRED); }
      });
      if (navigator.share) add('分享|Share',async () => {
        try { await navigator.share({url,title:tr('双人合盘|Paired tarot')}); }
        catch (e) { if (e.name !== 'AbortError') status.textContent = tr(messages.SHARE_REQUIRED); }
      });
      add('查看配对进度|View invitation',() => { close(); location.hash = 'pair/'+id; });
    } catch (e) {
      extras.inert=false;
      invites.delete(session);
      create.disabled = false;
      status.textContent = tr(messages[e.message] || '生成失败，请重试。|Try again.');
    } finally {
      jar.destroy();
    }
  }
  const create = add('生成合盘邀请链接|Create paired link',generate);
  if (invites.has(session)) return generate();
  const tip = document.createElement('button');
  tip.type = 'button';
  tip.className = 'ghost soloPairTip';
  tip.textContent = tr('✦ 这个问题适合双人合盘 · 查看邀请方式 ↓|✦ Try this together · See how ↓');
  tip.onclick = () => { panel.scrollIntoView({block:'center'}); create.focus({preventScroll:true}); };
  body.prepend(tip);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || celebrated.has(session)) return;
  celebrated.add(session);
  const burst = document.createElement('div');
  burst.className = 'pairBurst';
  burst.setAttribute('aria-hidden','true');
  if (burst.showPopover) burst.popover = 'manual';
  const title = document.createElement('strong');
  title.textContent = tr('适合双人合盘|Try a paired reading');
  burst.append(title);
  const count = innerWidth < 600 ? 32 : 56;
  for (let i=0;i<count;i++) {
    const petal = document.createElement('i');
    const angle = (i+Math.random())*Math.PI*2/count;
    const radius = 35+Math.random()*42;
    petal.style.setProperty('--dx',`${Math.cos(angle)*radius}vw`);
    petal.style.setProperty('--dy',`${Math.sin(angle)*radius}vh`);
    petal.style.setProperty('--turn',`${Math.random()*640-320}deg`);
    burst.append(petal);
  }
  body.append(burst);
  burst.showPopover?.();
  setTimeout(() => burst.remove(),1000);
}
