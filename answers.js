// Original, paired reflections. Keep order stable: bookmarks use page numbers.
const AnswerBook=(()=>{
 const pages=[
 '可以。先从最轻的一步开始。|Yes. Start with the easiest step.',
 '不必为了昨天的决定，交出明天。|Yesterday’s decision need not cost you tomorrow.',
 '有些门要敲两次。|Some doors need a second knock.',
 '这次，别替别人回答。|This time, let them speak for themselves.',
 '等那阵急切过去，再读一遍问题。|Reread the question when the urgency passes.',
 '你可以改变主意。|You are free to change your mind.',
 '先听清那句没说完的话。|Listen for the unfinished sentence.',
 '值得试一次，记得给自己留退路。|Try it once. Leave yourself a way back.',
 '不是现在。先把手里的事收尾。|Not yet. Finish what is in your hands.',
 '把「应该」换成「想要」，再问一次。|Replace “should” with “want” and ask again.',
 '你需要的也许只是一个安静的晚上。|Perhaps all you need is a quiet evening.',
 '别把熟悉误认为合适。|Familiar is not always right for you.',
 '先看行动，再听承诺。|Look at actions before promises.',
 '把你的条件说清楚。|Make your terms clear.',
 '那条绕远的路上，也有你想学的东西。|The longer route has something to teach you.',
 '答案藏在你反复删掉的那句话里。|Look at the sentence you keep deleting.',
 '给它一个期限，而不是无限期地等。|Set a date instead of waiting indefinitely.',
 '今天适合开始，不必今天完成。|Begin today. You need not finish today.',
 '你不需要说服所有人。|You need not convince everyone.',
 '先去见一见真实的样子。|See it for yourself first.',
 '暂时放下，看看你还会不会想念它。|Set it down for a while. See if you miss it.',
 '看清代价，再决定是否点头。|Know the cost before saying yes.',
 '一次诚实的问候，胜过许多猜测。|One honest hello beats a hundred guesses.',
 '可以拒绝，不用编一个漂亮的理由。|You can decline without inventing an excuse.',
 '把准备好的那一部分拿出来。|Show the part that is ready.',
 '还少一个关键事实。|One important fact is still missing.',
 '别用最累的一天，衡量整段旅程。|Do not judge the journey by its hardest day.',
 '你怀念的，是那个人，还是那时的自己？|Do you miss them, or who you were then?',
 '如果没人知道，你还会选它吗？|Would you choose it if nobody knew?',
 '留一点空白，给意料之外的选项。|Leave room for an unexpected option.',
 '把这件事分成两件事。|Separate this into two questions.',
 '向一个敢对你说真话的人请教。|Ask someone who will tell you the truth.',
 '不妨把第一版做得粗糙一点。|Let the first draft be rough.',
 '你可以带着一点害怕出发。|A little fear can come along for the ride.',
 '先照顾好那个一直在付出的人。|Take care of the one who keeps giving.',
 '少做一件事，反而更接近目标。|Doing one thing less may bring you closer.',
 '让这一次道歉带着改变。|Let this apology come with a change.',
 '别忙着定义，先观察它如何发展。|Watch it grow before giving it a name.',
 '把决定留给睡醒后的自己。|Let your rested self decide.',
 '不是你的责任，就不必全扛下来。|You need not carry what is not yours.',
 '先问对方是否愿意听。|Ask if they are ready to listen.',
 '不要为了赶上别人，错过自己的路口。|Do not miss your turn trying to keep up.',
 '试着从相反的方向找证据。|Look for evidence against your first idea.',
 '这一次，简单一点就够了。|This time, simple is enough.',
 '你最想保留的是什么？从那里开始。|Start with what you most want to keep.',
 '给对方空间，也把空间还给自己。|Give them space, and reclaim your own.',
 '旧办法不合适了，可以换工具。|If the old method no longer fits, change tools.',
 '别急着填满沉默。|There is no rush to fill the silence.',
 '允许这件事有一个平凡的开始。|Let it have an ordinary beginning.',
 '你可以只答应其中一部分。|You can say yes to just one part.',
 '退一步，看清自己站在哪里。|Step back to see where you stand.',
 '把期待写下来，看看它是否公平。|Write down the expectation. Is it fair?',
 '不如做一个随时可以停止的小实验。|Try a small experiment you can stop at any time.',
 '别让一次迟到的回音替你下结论。|A late reply is not a verdict.',
 '还有第三种选择，试着给它起个名字。|Name a third option.',
 '先让心里的浪平下来。|Let the waves settle first.',
 '把决定权从想象中的观众手里拿回来。|Take the decision back from your imagined audience.',
 '问得更具体，答案会更有用。|A more precise question invites a more useful answer.',
 '这件事值得你认真准备一次。|This deserves a thoughtful attempt.',
 '慢一点，别跳过那次重要的谈话。|Slow down. Do not skip the important conversation.',
 '把注意力放回你能改变的部分。|Return your attention to what you can change.',
 '今天可以什么都不证明。|You have nothing to prove today.',
 '让下一步小到你现在就能做。|Make the next step small enough to take now.',
 '合上这本书。你希望看到的那句话是什么？|Close the book. What were you hoping it would say?'
 ];
 const store='answerBookmarks',saved=get(store,[]);
 const marks=new Set(Array.isArray(saved)?saved.filter(i=>Number.isInteger(i)&&pages[i]):[]);
 let current=-1,remaining=[],turning=false;
 const number=i=>String(i+1).padStart(3,'0');
 function render(){
  set('answersNav',tr('答案之书|Book of Answers'));
  if(view!=='answers')return;
  set('eyebrow','ARCANA  ·  ORACLE');set('heroTitle',tr('答案之书|Book of Answers'));
  set('heroSub',tr('在心里问一个问题，深呼吸，然后翻开一页。|Hold a question in mind. Take a breath, then turn a page.'));
  const open=current>=0;
  $('folio').classList.toggle('opened',open);
  set('folioTitle',tr('答案之书|Book of Answers'));set('folioHint',tr('轻触书封 · 翻开一页|Tap to open'));
  set('pageNumber',open?`—  ${number(current)}  —`:'');set('pageWords',open?tr(pages[current]):'');
  const next=open?tr('再翻一页|Turn another page'):tr('翻开答案之书|Open the book');
  set('pageNext',next);$('folio').setAttribute('aria-label',next);$('folio').disabled=turning;
  $('pageNext').disabled=turning;$('pageMark').hidden=$('pageClose').hidden=!open;
  $('pageMark').setAttribute('aria-pressed',String(marks.has(current)));
  set('pageMark',marks.has(current)?tr('★ 已收藏|★ Saved'):tr('☆ 收藏|☆ Save'));
  set('pageClose',tr('合上|Close'));set('marksHeading',tr('我的书签|My bookmarks')+' · '+marks.size);
  set('pageNote',tr('随机翻阅 · 仅供反思。书签只保存在此浏览器。|Random reflections, not predictions. Bookmarks stay in this browser.'));
  const list=$('pageList');list.replaceChildren();
  if(!marks.size)list.textContent=tr('翻开喜欢的一页，点「收藏」留在这里。|Save a page to find it here later.');
  for(const i of [...marks].reverse()){
   const b=document.createElement('button');b.textContent=`${number(i)}   ${tr(pages[i])}`;
   b.onclick=()=>{if(turning)return;current=i;render();$('marks').open=false;$('folio').focus();$('folio').scrollIntoView({block:'center'})};list.append(b);
  }
 }
 function turn(){
  if(turning)return;
  if(!remaining.length)remaining=pages.map((_,i)=>i);
  let n=rand(remaining.length);
  if(remaining[n]===current&&remaining.length>1)n=(n+1)%remaining.length;
  if(remaining[n]===current)remaining=pages.map((_,i)=>i).filter(i=>i!==current),n=rand(remaining.length);
  current=remaining.splice(n,1)[0];set('pageStatus','');render();
  if(!reduceMotion.matches){
   turning=true;const el=$('folio');el.classList.add('turning');
   setTimeout(()=>{turning=false;el.classList.remove('turning');$('folio').disabled=$('pageNext').disabled=false},570);
  }
 }
 function init(){
  $('folio').onclick=$('pageNext').onclick=turn;
  $('pageClose').onclick=()=>{if(turning)return;current=-1;set('pageStatus','');render();$('folio').focus()};
  $('pageMark').onclick=()=>{
   if(current<0)return;
   if(marks.has(current))marks.delete(current);else marks.add(current);
   const ok=put(store,[...marks]);render();set('pageStatus',ok?'':tr('无法写入本地存储，书签仅本次有效。|Storage unavailable. Bookmarks last for this session only.'));
  };
 }
 return {init,render};
})();
