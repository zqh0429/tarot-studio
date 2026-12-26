import { esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { CosmosBridge } from '../astrology/bridge.js';
import { birthCities } from '../astrology/cities.js';
import { cards, keywords, name } from '../tarot/catalog.js';
import { project, topicFor, guide } from './themes.js';

const wishes=[
  ['更多的理解|Understanding','想让一个人懂你，有时只是希望，那句没说完的话有人愿意听下去。|Sometimes being understood means having someone wait for you to finish a thought.'],
  ['更近一点的距离|Closeness','想再靠近一点，和想慢慢来，可以同时住在心里。|You can long for closeness and still want to take your time.'],
  ['更长久的陪伴|Companionship','你惦记的也许是许多个平常的明天，仍有人愿意分享日常。|Perhaps you are imagining ordinary tomorrows with someone to share them with.'],
  ['一些心动与惊喜|A little spark','有些瞬间的可贵，就在于你还记得那一秒的雀跃。|It can be enough to remember the little thrill of that moment.'],
  ['保持现在的美好|Contentment','一段相处已经让你感到自在，这份轻松就很珍贵。|The ease you feel in this connection is worth cherishing.'],
  ['只是好奇|Curiosity','好奇也可以很轻。你可以看一看，再把答案留给以后的自己。|Let curiosity be light. An answer can wait for another day.']
];
const storageKey=id=>'arcana.duet.wish.'+id;
export function saveWish(room,value) {
  if(!value)return;
  try{sessionStorage.setItem(storageKey(room.id),JSON.stringify({value,owner:room.owner}))}catch{}
}
export function readWish(room) {
  try{const w=JSON.parse(sessionStorage.getItem(storageKey(room.id)));return w?.owner===room.owner?w.value:''}catch{return ''}
}
export function forgetWishes(){
  try{Object.keys(sessionStorage).filter(k=>k.startsWith(storageKey(''))).forEach(k=>sessionStorage.removeItem(k))}catch{}
}

export function ritual(s,offer,topic){
  const saved=CosmosBridge.hasChart();
  return `<section class="duetRitual">
    <label>${tr('此刻，你希望收获什么？|What are you hoping for?')} <small>${tr('仅自己可见|Private')}</small>
    <select id="duetWish"><option value="">${tr('跳过，交给直觉|Skip · Follow my intuition')}</option>
    ${wishes.map(([label],i)=>`<option value="${i}" ${s.wish===String(i)?'selected':''}>${tr(label)}</option>`).join('')}</select></label>
    <small>${tr('心意只留在当前标签页，用来写一封私人回信。|This tab alone keeps your wish for a personal note.')}</small>
    ${offer?`<label class="duetOpt"><input type="checkbox" id="duetSky" ${s.withSky?'checked':''}>☽ ${tr('加入我的星盘合读|Include my birth chart')}</label>
      <div id="duetBirth" ${s.withSky?'':'hidden'}>
        <strong>${tr(guide[topic])}</strong>
        ${saved ? `<p>${tr('将使用本机已保存的出生档案。|Using the profile saved on this device.')}</p>`:
        `<label>${tr('出生日期|Birth date')}<input id="duetDate" type="date" min="1800-01-01" value="${esc(s.date||'')}"></label>
        <div class="pairFields"><label>${tr('出生城市|Birth city')}<select id="duetCity"><option value="">${tr('选择城市|Choose a city')}</option>${birthCities.map(([cn,en],i)=>`<option value="${i}" ${s.city===String(i)?'selected':''}>${esc(tr(cn+'|'+en))}</option>`).join('')}</select></label>
        <label>${tr('时间（选填）|Time (optional)')}<input id="duetTime" type="time" value="${esc(s.time||'')}"></label></div>`}
        <small>${tr('出生资料留在本机。时间不详时跳过月亮与上升。确认抽牌后会提交相关星体位置，双方都勾选时，AI 合读才会使用并可能提及双方的相位。|Birth details stay here. Without a time, Moon and rising are excluded. Confirming sends relevant positions. Only mutual opt-in lets AI use and discuss aspects.')}</small>
        ${!s.id?`<small>${tr('邀请期内保留位置，适用于这次邀请的每位赴约者。|Positions are kept for this invitation and apply to each guest.')}</small>`:''}
      </div>`:''}
    <small role="alert" id="duetIssue"></small>
  </section>`;
}
export async function chartFor(s,q) {
  const cosmos=await CosmosBridge.ensure();
  let data;
  if(s.date || !cosmos.hasChart()){
    if(!s.date||!s.city)throw Error('BIRTH');
    const [city,,lat,lon,zone='Asia/Shanghai']=birthCities[s.city];
    data={date:s.date,time:s.time||'',lat,lon,zone,city,enabled:false};
  }
  const chart=await cosmos.pairChart(data);
  const raw=project(chart,topicFor(q));
  if(!Object.keys(raw.points).length)throw Error('BIRTH');
  return raw;
}

export function privateNote(room,result,value){
  const wish=wishes[value];
  if(!wish)return '';
  const p=(room.owner?result.a:result.b)[0];
  return `<details class="duetLetter"><summary>✧ ${tr('写给你的私信 · 仅此标签页|Your private note · This tab only')}</summary>
    <h4>${tr(wish[0])}</h4><p>${tr(wish[1])}</p>
    <p>${tr('你的第一张牌是|Your first card is ')}${esc(name(cards[p.id]))} · ${tr(p.rev?'逆位|Reversed':'正位|Upright')}。${tr('读到「|As you read “')}${esc(keywords(p))}${tr('」，你最想让对方听见的那句话是什么？这一次，可以先说给自己听。|”, what would you like to say? Try telling yourself first.')}</p></details>`;
}

export function heart(result,localChoice){
  if(!result.shared)return '';
  if(result.mutual)return `<section class="duetHiddenCard">
    <span>✧　Ⅱ　✧</span><h3>${tr('双向奔赴|Meeting halfway')}</h3>
    <p>${tr('当你想向前一步时，另一颗星也朝你走来。|As you took a step, another star moved closer too.')}</p>
    <em>Arcana · Deux</em></section>`;
  if(result.myHeart||localChoice)return `<p class="fine">${tr('心意已收好。只有双向同意，彩蛋才会出现。|Choice kept private. A surprise appears only by mutual consent.')}</p>`;
  return `<details class="duetLetter duetHeart"><summary>♡ ${tr('藏一颗心愿 · 可跳过|A secret wish · Optional')}</summary>
    <h4>${tr('如果可以，你愿意和对方再靠近一点吗？|Would you like to be a little closer?')}</h4>
    <p class="fine">${tr('只有两人都愿意并确认公开，才会一起解锁隐藏牌。其他选择不上传，彼此看不到作答状态。|A card opens only if both say yes and agree to reveal it. Other choices stay here. Response status is private.')}</p>
    <div class="actions"><button class="primary" data-action="heart">${tr('愿意|Yes')}</button>
      <button class="ghost" data-action="quiet:wait">${tr('顺其自然|Let it unfold')}</button>
      <button class="ghost" data-action="quiet:stay">${tr('保持现在这样|As we are')}</button></div>
  </details>`;
}
