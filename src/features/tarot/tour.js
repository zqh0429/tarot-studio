import { $, set } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';

const steps = [
  ['.arc-hit','凭直觉选一张|Pick a card','轻点或滑动预选，再点一次浮起的牌确认。竖屏也能抽牌。|Tap or slide to preview, then tap the raised card again. Portrait works too.'],
  ['#topics','选一个主题|Choose a topic','从综合、感情到事业学业，主题会改变可选的牌阵。|Choose a theme to see spreads suited to your question.'],
  ['#question','写下心里的问题|Set an intention','试试「我现在可以做出什么改变？」也可以留空，直接抽牌。|Try “What can I change today?” or leave this blank.'],
  ['#spreadOpts','找到合适的牌阵|Choose a spread','单张适合聚焦一件事。多张牌阵会提示每个牌位的含义，抽齐后再一起揭晓。|One card gives you a focus. For larger spreads, follow the positions and reveal all cards together.'],
  ['#jointTools','把星盘带入解读|Add your chart','在我的档案里建立星盘，就能选择是否结合星盘解读。|Create a chart in My profile, then choose whether to include it in your reading.'],
  ['#styles','挑一套喜欢的牌面|Choose your artwork','切换画风不会改变抽到的牌。翻牌后还可以保存记录，或选择 AI 解读。|Switching artwork keeps your cards. After a draw, save the reading or request an AI interpretation.'],
  ['#answersNav','翻开答案之书|Book of Answers','想好一个问题，翻一页，读一句给自己的提示。|Hold a question in mind and open a page for a short reflection.'],
  ['#guideNav','查阅知识库|Explore the library','在这里查牌义、看牌阵图，也可以把喜欢的牌阵带回牌桌。|Look up meanings, explore diagrams and use a spread at the table.'],
  ['#dailyNav','每日一牌|Daily draw','给今天留一张牌，读完还可以制作分享海报。|Draw a card for today and create a poster to share.'],
  ['#skyNav','星盘|Birth chart','查看本命星盘，点选行星阅读解说。|Open your natal chart and select a planet to explore its meaning.'],
  ['#journalNav','回看你的日记|Your journal','这里能找到主动保存的解读。记录只保存在当前浏览器里。|Revisit readings you saved in this browser.'],
  ['#profileNav','我的档案|My profile','在塔罗档案里按日期回看每日一牌，在个人信息里填写或修改出生资料。|Revisit daily cards in your calendar or edit your birth details.'],
];
export function labelTour() {
  set('tourStart', tr('✧  新手指引|✧  Take a tour'));
  set('toIntent', tr('主题与牌阵 ↓|Topics & spreads ↓'));
  set('toTable', tr('↑ 回到牌桌|↑ Back to cards'));
}
let wired = false;
let launch = null;
export function initTour() {
  if (wired) return;
  wired = true;
  const dialog = $('tour'), tip = $('tip'), halo = $('halo');
  let index, origin, frame;
  $('toIntent').onclick = () => $('intent').scrollIntoView({block:'start'});
  $('toTable').onclick = () => $('drawTitle').scrollIntoView({block:'start'});
  function position() {
    if (!dialog.open) return;
    const target = document.querySelector(steps[index][0]);
    const w = dialog.clientWidth, h = dialog.clientHeight;
    const th = tip.offsetHeight, tw = tip.offsetWidth;
    const side = w >= target.offsetWidth + tw + 72;
    const gap = 22;
    const area = side ? h : h - th - gap;
    const above = !side && target.getBoundingClientRect().top + scrollY > document.documentElement.scrollHeight - h + area - 8;
    const offset = above ? th + gap : 0;
    const before = target.getBoundingClientRect();
    window.scrollBy({top:before.top-offset-Math.max(12,(area-before.height)/2),behavior:'instant'});
    const r = target.getBoundingClientRect();
    const left = Math.max(7, r.left-6), top = Math.max(offset+6, r.top-6);
    const bottom = Math.max(top+12, Math.min(offset+area-5,r.bottom+6));
    Object.assign(halo.style,{left:left+'px',top:top+'px',width:(Math.min(w-7,r.right+6)-left)+'px',height:(bottom-top)+'px'});
    const place = (n,max) => Math.max(10, Math.min(max-10,n));
    const rightSpace = w-r.right, beside = side && Math.max(r.left,rightSpace)>tw+gap;
    const x = beside ? (rightSpace>r.left ? r.right+gap : r.left-tw-gap) : (r.left+r.right-tw)/2;
    const y = beside ? (top+bottom-th)/2 : above || bottom+th+gap>h ? top-th-gap : bottom+gap;
    tip.style.left=place(x,w-tw)+'px';
    tip.style.top=place(y,h-th)+'px';
  }
  function show(n) {
    if (n === steps.length) return dialog.close();
    const showMenu=$('menuToggle').disabled || steps[n][0].endsWith('Nav');
    $('siteMenu').hidden=!showMenu;
    $('menuToggle').setAttribute('aria-expanded',String(showMenu));
    index=n;
    const [,title,body]=steps[n];
    set('progress', '✦   '+String(n+1).padStart(2,'0')+'  /  '+steps.length);
    set('tourTitle',tr(title));
    set('tourText',tr(body));
    set('tourPrev',tr('← 上一步|← Back'));
    set('tourExit',tr('跳过 ×|Skip ×'));
    set('tourNext',tr(n===steps.length-1?'回到牌桌|Finish':'下一步 →|Next →'));
    $('tourPrev').disabled=n===0;
    position();
  }
  launch = () => {
    origin = scrollY;
    dialog.showModal();
    show(0);
    $('tourNext').focus({ preventScroll: true });
  };
  $('tourStart').onclick = launch;
  $('tourExit').onclick=()=>dialog.close();
  $('tourPrev').onclick=()=>show(index-1);
  $('tourNext').onclick=()=>show(index+1);
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight')show(index+1);
    if(e.key==='ArrowLeft' && index)show(index-1);
  };
  dialog.onclose=()=>{
    $('siteMenu').hidden=!$('menuToggle').disabled;
    $('menuToggle').setAttribute('aria-expanded',String($('menuToggle').disabled));
    $('tourStart').focus({preventScroll:true});
    window.scrollTo({top:origin,behavior:'instant'});
  };
  window.addEventListener('resize',()=>{
    if(dialog.open){cancelAnimationFrame(frame);frame=requestAnimationFrame(position);}
  });
}
export function startTour() {
  initTour();
  launch?.();
}
