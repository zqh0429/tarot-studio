import { faceArt } from './tarot/decks.js';
import { mountFan } from './fan.js';
import { $, esc, set } from '../core/dom.js';
import { lang, t, tr } from '../core/i18n.js';
import { get, put } from '../core/storage.js';
import { cards, keywords, name, citation, notes, ensureNotes } from './tarot/catalog.js';
import { showPoster } from './daily-poster.js';

export { openCollection } from './daily-calendar.js';
import { dateKey, history, renderCalendar } from './daily-calendar.js';
import { collectCards } from './card-album.js';
import { coverMessage } from './daily-reveal.js';

let cleanup, renderedDate, dailyKey;
// Original reflection prompts, indexed by stable card IDs. No questions or profile data.
const prompts = [
  '给好奇心十分钟，试试一件从未做过的小事。|Give curiosity ten minutes. Try something new.',
  '先用手边已有的工具，做出一个雏形。|Build a first draft with what you already have.',
  '先写下直觉，再找一个事实核对它。|Write down a hunch, then check it against a fact.',
  '把平日照顾别人的耐心，也留一点给自己。|Offer yourself some of the care you give others.',
  '说清一条界限，让彼此知道各自的责任。|Name one boundary and clarify who owns what.',
  '想想你遵循的惯例，哪一条仍然适合你？|Which familiar rule still serves you?',
  '面对选择，写下最不愿放弃的价值。|Name the value you will not trade away.',
  '选一个方向，先走完眼前这一小段。|Choose a direction and finish one small stretch.',
  '在想要用力的时候，试一次温柔的回应。|Try a gentle reply where force feels tempting.',
  '关掉通知，留一刻钟听听自己的想法。|Mute notifications and listen inward for fifteen minutes.',
  '计划有变，就从仍能掌握的那一步开始。|When plans change, start with what you can control.',
  '做判断前，先听听另一方会怎么描述这件事。|Before judging, hear the other side of the story.',
  '把困扰你的事换个角度写一遍。|Rewrite the problem from another point of view.',
  '给一件已经结束的事，好好收个尾。|Give a finished chapter a thoughtful ending.',
  '在忙碌和休息之间，给今天留一点余地。|Leave space between effort and rest today.',
  '留意一个习惯性的冲动，试着晚十分钟回应它。|Notice an impulse and wait ten minutes before acting.',
  '检查一个习以为常的假设，看看哪里需要重建。|Test a familiar assumption. What needs rebuilding?',
  '记下一件让你对明天有所期待的小事。|Write down one thing to look forward to.',
  '把眼前的事实和心里的猜测分开写。|Separate what you know from what you imagine.',
  '和一个人分享今天最明亮的片刻。|Share the brightest moment of your day.',
  '回看一次旧决定，给当时的自己一句理解。|Revisit an old decision with compassion.',
  '把最近的收获写成一句话，再开始下一章。|Sum up what you learned before the next chapter.',
  '把灵感记下来，再花五分钟试一下。|Capture an idea and give it five minutes.',
  '给下一步列出两条不同的路线。|Sketch two routes for your next step.',
  '把目光放远，一个月后的你会感谢今天做了什么？|What would you thank yourself for a month from now?',
  '给一个小小的里程碑留出庆祝的时刻。|Celebrate a small milestone.',
  '有分歧时，先说出你们共同的目标。|In disagreement, name the shared goal first.',
  '认可一件自己完成的小事，不等别人打分。|Recognise one achievement without waiting for applause.',
  '决定今天要守住什么，其他的先放一放。|Decide what deserves defending today.',
  '发出一条必要的消息，确认下一步。|Send one useful message to clarify the next step.',
  '看看还剩多少精力，再决定坚持多久。|Check your energy before committing to another push.',
  '找一件可以分担的事，明确提出请求。|Ask for help with one specific task.',
  '顺着一个新兴趣，做一点不求结果的探索。|Explore a new interest without demanding an outcome.',
  '行动前先确认，你愿意承担多大的试错成本？|Set a limit on what you can afford to risk.',
  '把你擅长的一件事展示给值得信任的人。|Show someone you trust a skill you enjoy.',
  '把愿景拆成今天能完成的第一步。|Turn a vision into one step you can finish today.',
  '留意一份善意，允许自己接住它。|Notice a kindness and let yourself receive it.',
  '把期待说出来，也给对方表达的机会。|Share a hope and leave room for a reply.',
  '问候一位让你感到自在的朋友。|Reach out to a friend you feel at ease with.',
  '重新看看曾经略过的一个选项。|Revisit an option you passed over.',
  '允许失落存在，也看一眼仍在身边的支持。|Allow disappointment and notice what still supports you.',
  '带着一段温暖的回忆，做一件当下喜欢的事。|Bring a little of a good memory into today.',
  '从许多可能中，挑一个可以验证的想法。|Pick one possibility you can actually test.',
  '想想你打算告别什么，又想走向哪里。|What are you leaving and what are you moving toward?',
  '分辨真正的满足和短暂的奖励。|Notice the difference between fulfilment and a quick reward.',
  '问问亲近的人，今天怎样相处最舒服。|Ask a loved one how they would like to spend time together.',
  '用画、音乐或几个字表达今天的感受。|Express a feeling through art, music or a few words.',
  '让一句美好的承诺落实成一个小行动。|Follow a kind promise with one small action.',
  '倾听他人之后，也问自己需要什么。|After listening to someone, ask what you need too.',
  '先给情绪取个名字，再决定怎样回应。|Name the feeling before choosing your response.',
  '把最想弄明白的问题缩成一句话。|Reduce the question to a single sentence.',
  '给迟迟未定的选择补充一条关键信息。|Find one missing fact before deciding.',
  '给难过留一点时间，不急着替它找解释。|Let sadness have a moment without explaining it away.',
  '为自己安排一段不处理消息的休息。|Take a break without checking messages.',
  '争论之前，想想赢下它需要付出什么。|Before arguing, consider the cost of winning.',
  '把想带往下一阶段的东西列出来。|List what you want to carry into the next chapter.',
  '检查自己的计划是否遗漏了一个重要的人。|Check whether your plan leaves someone out.',
  '挑出一个你以为不能改变的限制，重新核实。|Check whether one assumed limit is real.',
  '写下担忧，再写一件明早可以做的事。|Write down a worry and one action for tomorrow.',
  '决定今天在哪里画上句号。|Choose where to put a full stop today.',
  '带着好奇追问一次，先不急着下结论。|Ask one more question before drawing conclusions.',
  '发送重要消息前，放慢速度重读一遍。|Reread an important message before sending.',
  '用清晰而不伤人的方式说出真实需求。|State a real need clearly and kindly.',
  '决定之前，给自己定一条公平的标准。|Set a fair standard before deciding.',
  '把一个机会变成日历上的具体安排。|Give an opportunity a place on your calendar.',
  '为今天的任务重新排一次优先级。|Set fresh priorities for today’s tasks.',
  '邀请一个人对你的作品提一条具体建议。|Ask for one specific piece of feedback.',
  '看看你紧握的东西，哪些值得留，哪些可以松手。|Decide what is worth keeping and what can be released.',
  '列出三个可以求助的人或地方。|Name three people or places you could turn to.',
  '接受帮助时，试着只说一句谢谢。|When offered help, try simply saying thank you.',
  '给耐心一个期限，选好下次复盘的日子。|Set a date to review what you have been tending.',
  '专心练习一个细节，记录比昨天多懂的一点。|Practise one detail and note what you learned.',
  '享受一段属于自己的时间，不用拿它换成果。|Enjoy some time alone without needing to produce anything.',
  '为未来留下一件有长期价值的小东西。|Make one small contribution that will last.',
  '把想学的技能拆成第一节练习。|Design the first exercise for a skill you want to learn.',
  '把一件重要的小事，按自己的节奏做好。|Do one important task well at your own pace.',
  '整理一处常用的空间，让日常生活轻松一点。|Make a familiar space easier to live in.',
  '盘点手里的资源，再决定下一笔投入。|Take stock before committing more resources.',
];
export function dailyReading(p, date) {
  const words = keywords(p);
  const lead = p.rev ? tr('今天，留意「|Today, take a closer look at ') : tr('今天的主题是「|Today’s theme is ');
  return {date, id:p.id, rev:p.rev, title:name(cards[p.id]), orientation:p.rev?t().reversed:t().upright,
    words, message:lead + words + tr('」。|. ') + tr(prompts[p.id]), language:lang};
}
export function renderArchive(){
  // A new draw in another tab must not dismiss an open album or interrupt zoom.
  const album=$('cardAlbum');
  if(album?.open){
    if(!album.dataset.refresh){
      album.dataset.refresh='pending';
      album.addEventListener('close',renderArchive,{once:true});
    }
    return;
  }
  renderCalendar(dateKey(),history(),dailyReading);
}
export async function openTodaysLetter(){
  const {openLetter}=await import('./letter/letter.js');
  const date=dateKey();
  if(!document.querySelector('dialog[open]:not(#tour)'))openLetter(date,history()[date]);
}
function renderDaily(){
  const date=dateKey(), records=history(), p=records[date];
  // Keep a partially selected fan and its shuffle when switching between views.
  const key=[date,lang,p?.id,p?.rev,get('dailyOpened','')].join('/');
  const entry=$('openLetter');
  entry.innerHTML='<span>☾</span><span>'+tr('星月来信|Letters from the Stars')+'<small>'+tr('看看今天的心事，连成了怎样的星图|Trace the thoughts you held today')+'</small></span><span>↗</span>';
  entry.onclick=()=>import('./letter/letter.js').then(m=>m.openLetter(date,records[date]));
  if(key===dailyKey)return;
  dailyKey=key;
  cleanup?.();
  cleanup=null;
  renderedDate=date;
  const host=$('dailyFan'), result=$('dailyResult');
  host.hidden=!!p;
  result.hidden=!p;
  $('dailyView').classList.toggle('picking',!p);

  if(!p){
    result.replaceChildren();
    cleanup=mountFan(host,lang==='en',card=>{
      const key=dateKey(), all=history();
      if(!all[key]){
        all[key]={id:card.id,rev:!!card.rev};
        collectCards(key,Date.now(),[card]);
        put('dailyCards',all);
        put('daily',{date:key,card:all[key]});
      }
      renderDaily();
      result.scrollIntoView({block:'start'});
    });
    return;
  }
  host.shadowRoot?.replaceChildren();
  const model=dailyReading(p,date),note=citation(p);
  const formatted=new Intl.DateTimeFormat(lang==='zh'?'zh-CN':'en-US',
    {year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(date+'T12:00:00'));
  const sealed=get('dailyOpened','')!==date;
  result.innerHTML=`<div class="dailyArt">
    <div class="skyRings" aria-hidden="true">
      <i><b>✦</b></i><i><b>✧</b></i><i><b>✦</b></i>
      <span>✧</span><span>✦</span><span>✦</span><span>✧</span>
    </div>
    <div class="dailyFloat"><button class="portrait" aria-label="${tr('放大卡面|Enlarge card')}">${faceArt(p)}</button></div>
    </div>
    <div class="dailyCopy">
      <div class="dailyLabel">Daily Tarot</div>
      <time datetime="${date}">${formatted}</time>
      <h2>${esc(model.title)} <span>${esc(model.orientation)}</span></h2>
      <div class="dailyWords">${esc(model.words)}</div>
      <div class="messageBox ${sealed?'sealed':''}"><p class="dailyMessage">${esc(tr(prompts[p.id]))}</p></div>
      <button id="unseal" ${sealed?'':'hidden'}>${tr('直接揭晓|Reveal now')}</button>
      <details class="dailySource"><summary>${tr('查看传统释义|Traditional meaning')}</summary><p>${esc(note.body)}</p><small>${esc(note.label)}</small></details>
      <button id="shareToday" class="primary">${tr('分享今日塔罗|Share today’s card')} &nbsp; ↗</button>
      <button id="toCalendar">${tr('塔罗档案 ↗|Archive ↗')}</button>
    </div>`;
  // Show the card immediately, then fill in the edition notes if they arrive later.
  if(!notes.length){
    const source=result.querySelector('.dailySource');
    ensureNotes().then(()=>{
      if(!source.isConnected)return;
      const resolved=citation(p);
      source.querySelector('p').textContent=resolved.body;
      source.querySelector('small').textContent=resolved.label;
    }).catch(()=>{});
  }
  const art=result.querySelector('.dailyArt');
  const portrait=art.querySelector('.portrait');
  let tiltFrame;
  art.onpointermove=e=>{
    if(e.pointerType!=='mouse')return;
    if(tiltFrame || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    tiltFrame=requestAnimationFrame(()=>{
      tiltFrame=0;
      const r=art.getBoundingClientRect();
      if(!r.width || !r.height)return;
      portrait.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*20+'deg');
      portrait.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*14+'deg');
    });
  };
  art.onpointerleave=()=>{cancelAnimationFrame(tiltFrame);tiltFrame=0;portrait.style.removeProperty('--ry');portrait.style.removeProperty('--rx')};
  if(sealed){
    const reveal=coverMessage(result.querySelector('.messageBox'),
      tr('轻触或划过，燃开今日寄语|Touch or brush to ignite'),()=>{
        put('dailyOpened',date);
        dailyKey=[date,lang,p.id,p.rev,date].join('/');
        $('unseal').hidden=true;
      });
    cleanup=reveal.dispose;
    $('unseal').onclick=reveal.reveal;
  }
  $('shareToday').onclick=()=>showPoster(model);
  $('toCalendar').onclick=()=>$('profileNav').click();
}
function refreshDay(){
  if(!$('profileView').classList.contains('hidden') && !$('dailyCalendar').hidden &&
     $('dailyCalendar').dataset.today!==dateKey())renderArchive();
  if(!$('dailyView').classList.contains('hidden') && !$('dailyPoster').open && renderedDate!==dateKey())renderDaily();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()});
window.addEventListener('focus',refreshDay);
$('dailyPoster').addEventListener('close',refreshDay);
window.addEventListener('storage',e=>{
  if(['arcana.dailyCards','arcana.journal','arcana.drawCounts'].includes(e.key) && !$('profileView').classList.contains('hidden') && !$('dailyCalendar').hidden)renderArchive();
  if(['arcana.dailyCards','arcana.dailyOpened'].includes(e.key) && !$('dailyView').classList.contains('hidden') && !$('dailyPoster').open)renderDaily();
});
setInterval(refreshDay,60000);
export {renderDaily};
