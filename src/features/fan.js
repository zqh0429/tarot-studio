import { fanCrown, watchArtwork } from './illumination.js';
import { fanLayer } from './fan-order.js';
import {rand} from '../core/random.js';
export function mountFan(host,en,draw){
const root=host.shadowRoot||host.attachShadow({mode:'open'});
root.innerHTML='<style>\n*{box-sizing:border-box}:host{margin:0;background:var(--bg);color:var(--text);font:17px var(--serif);--rule:var(--line)}:host:after{content:"";position:fixed;inset:0;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'175\' height=\'175\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'.79\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Cpath filter=\'url(%23n)\' opacity=\'.52\' d=\'M0 0h175v175H0z\'/%3E%3C/svg%3E");mix-blend-mode:multiply;opacity:.44;pointer-events:none;z-index:200}\nmain{position:relative;height:max(82svh,690px);overflow:hidden;background:radial-gradient(ellipse at 18% 10%,#fff4e97a,transparent 63%)}header,footer{display:flex;align-items:center;justify-content:space-between;position:absolute;left:4%;right:4%;z-index:110}header{top:2.4%}footer{bottom:4%;font-size:16px}em{font:italic clamp(46px,5vw,86px)/1 \'Baskerville\',\'Times New Roman\';letter-spacing:-.072em}button,select,input{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:0}button{padding:8px 0}nav button{margin-left:36px;letter-spacing:2px}button:hover,button[aria-pressed=true]{box-shadow:inset 0 -1px}article{position:absolute;left:4.5%;top:17%;z-index:100;width:min(38%,490px);pointer-events:none}article button,article input,article select{pointer-events:auto}i{font:italic 23px Georgia}i:before{content:\'\';display:block;width:58px;border-top:2px solid var(--gold);margin-bottom:17px}h1{font:400 clamp(48px,5.2vw,90px)/1.15 "Songti SC",serif;letter-spacing:.12em;margin:15px 0}p{line-height:1.7;margin:10px 0;letter-spacing:1px}#fan{position:absolute;inset:0;touch-action:none;user-select:none}#orbit{position:absolute;inset:0;width:100%;height:100%}.leaf{aspect-ratio:18/31;background:var(--back-art,linear-gradient(var(--back-ink),var(--back-ink))) center/100% 100%;background-color:var(--back-ink);outline:1px solid var(--foil);outline-offset:-1px;position:absolute;transform-origin:50% 50%;border-radius:5%;box-shadow:-1px 1px 2px #37122088;transition:transform .23s,left .23s,top .23s;pointer-events:none}.leaf.hot{box-shadow:0 16px 24px #32112257}#settings{max-width:355px}input,select{width:100%;border-bottom:1px solid var(--rule);padding:8px 0;margin-bottom:8px;outline-offset:3px}input{cursor:text}input::placeholder{color:var(--muted)}#settings small{display:block;font-size:14px}#counter{font:italic 20px Georgia}footer button{padding:8px 12px}#confirm{border-bottom:1px solid;margin:0 14px}#reading{position:absolute;inset:15% 4% 10%;z-index:105;text-align:center;overflow:auto;background:var(--bg)}#list{display:flex;flex-wrap:wrap;justify-content:center;gap:30px;margin:20px auto;max-width:1200px}figure{margin:0;width:min(200px,39vw)}figure img{display:block;width:100%;border-radius:8px;box-shadow:0 8px 18px #45242c33;margin:12px auto;cursor:zoom-in}figure p{font-size:14px}#list:has(figure:only-child) figure{width:min(235px,32vh,56vw)}dialog{background:none;border:0;padding:0}dialog::backdrop{background:#2a1424c9}dialog img{display:block;max-height:88svh;max-width:90vw}#reveal{font-size:21px;border-bottom:1px solid}#questionText{overflow-wrap:anywhere}\n@media(max-width:720px){main{height:max(82svh,710px)}header{top:3%}em{font-size:40px}nav button{margin-left:14px;font-size:14px;letter-spacing:0}article{top:14%;width:90%}i{font-size:17px}i:before{margin-bottom:10px}h1{font-size:43px;margin:10px 0}p{font-size:14px}footer{font-size:14px;bottom:3%;flex-wrap:wrap}footer button{padding:10px 6px}#confirm{margin:0 3px}#counter{font-size:15px}#settings{max-width:78%}#list{gap:18px}#reading{inset:12% 3% 11%}}@media(prefers-reduced-motion:reduce){.leaf{transition:none}}\n#reset{background:var(--paper,var(--bg));padding:8px}main:has(#formal[aria-pressed=true]) #orbit{opacity:.28} @media(min-width:721px){main:has(#formal[aria-pressed=true]) article{top:12%}main:has(#formal[aria-pressed=true]) h1{font-size:min(5vw,6vh);margin:8px 0}#settings{width:85%}#hint{margin:5px 0}main:has(#formal[aria-pressed=true]) article{background:radial-gradient(ellipse at 20% 60%,var(--panel) 35%,transparent 76%)}}@media(max-height:780px) and (min-width:721px){main:has(#formal[aria-pressed=true]) article{top:14%;font-size:14px}#settings input,#settings select{margin-bottom:2px;padding:4px 0}#label:before{display:none}}@media(max-width:720px){main:has(#formal[aria-pressed=true]) article{top:12%}h1{font-size:36px}#settings input,#settings select{margin-bottom:3px;padding:5px 0}} footer{justify-content:flex-end;gap:5vw}#reset{background:none}#actions{margin-right:10vw}#counter{min-width:66px}#reading:not([hidden])~footer{justify-content:space-between} @media(max-width:720px){footer{justify-content:space-between;gap:0}#actions{margin:0}}  .leaf{pointer-events:auto;cursor:pointer;transition:transform .15s cubic-bezier(.22,.65,.32,1)}.leaf.hot{box-shadow:-2px 2px 5px #37122066}#badge{padding:2px 6px;border-radius:8px;background:var(--panel);color:var(--text);position:absolute;pointer-events:none;font:italic 19px Georgia;transform:translate(-50%,-100%);border-bottom:1px solid;z-index:89}#number{width:3em;padding:4px;text-align:center;font:italic 20px Georgia;cursor:text;margin:0}#locate{font-size:14px;white-space:nowrap}#locate button{padding:6px}#locate[hidden],#badge[hidden]{display:none}#actions{margin:0}footer{gap:2vw}#orbit{display:none}#counter{min-width:0}#intro{z-index:94}#reset{background:transparent}footer{pointer-events:none}footer>*{pointer-events:auto}#note{position:absolute;right:0;bottom:100%;font-size:13px} @media(max-width:720px){footer{justify-content:space-between;gap:0;font-size:13px;bottom:2%}#locate{font-size:12px}#number{font-size:16px;width:2.3em}footer button,#locate button,#reset{padding:7px 3px}#confirm{margin:0}#badge{font-size:16px}}@media(prefers-reduced-motion:reduce){.leaf{transition:none}}:host{display:block}header,#settings,#reading,#counter{display:none}header em{font-size:35px}main{height:max(690px,84svh);background:none}article{top:6%}:host{background:none}:host:after{display:none}#confirm:disabled{opacity:.46;cursor:default}#label{font:32px "Great Vibes",cursive;color:var(--gold)}#label:before{display:none}#heading{font-family:"Kaiti SC","STKaiti","Songti SC",serif}#past{position:absolute;right:4%;top:5%;z-index:101;color:var(--gold);font:15px var(--serif);border-bottom:1px solid var(--line);padding:9px 3px}@media(max-width:720px){#label{font-size:26px}#heading{font-size:35px;margin:6px 0}}</style><main><button id="past"></button><header><em>Arcana</em><nav><button id="daily">每日一牌</button><button id="formal">提问占卜</button></nav></header>\n<article id="intro"><i id="label"></i><h1 id="heading"></h1><div id="settings"><input id="question" placeholder="写下你的问题（选填）" maxlength="300" aria-label="你的问题"><select id="spread" aria-label="选择牌阵"></select><small id="desc"></small></div><p id="hint"></p></article>\n<svg id="orbit" viewBox="0 0 1400 900" preserveAspectRatio="none"><ellipse cx="755" cy="520" rx="697" ry="256" transform="rotate(-19 755 520)" stroke="var(--gold)" stroke-width=".9" fill="none"/></svg>\n<div id="fan" role="slider" tabindex="0" aria-label="选择塔罗牌" aria-valuemin="1"></div>\n<section id="reading" hidden><i id="resultLabel"></i><p id="questionText"></p><div id="list"></div><button id="reveal">翻开牌面</button></section>\n<span id="badge"></span><footer><span id="note" role="status"></span><button id="reset">↻\u3000洗牌</button><div id="actions"><button id="prev" aria-label="前一张">←</button><button id="confirm">选取此牌</button><button id="next" aria-label="后一张">→</button></div><form id="locate"><label>第 <input id="number" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="洗牌后的位置编号"> 号</label><button>定位</button></form><span id="counter"></span></footer></main>';
const $=id=>root.getElementById(id),fan=$('fan'),chosen=[];
// Keep artwork out of fan.children, whose order defines all 78 touch targets.
const crown=fanCrown(true),slot=document.createElement('slot');
crown.slot=slot.name='ornament';
$('orbit').replaceWith(slot);
host.replaceChildren(crown);
const stopWatching=watchArtwork(crown);
const pile=document.createElement('button');
pile.title=en?'Tap the pile to shuffle':'轻点牌堆重新洗牌';
pile.setAttribute('aria-label',pile.title);
pile.className='miniPile';
fan.after(pile);
pile.onclick=animateShuffle;
const style = document.createElement('style');
style.textContent = `
#fan{isolation:isolate;touch-action:pan-y}#fan .leaf{touch-action:none}
#fan.shuffling .leaf{box-shadow:none;transition:none}
#fan.shuffling .leaf:not(:nth-child(3n+1)):not(:last-child){visibility:hidden}
.miniPile{position:absolute;left:50%;top:79%;transform:translate(-50%,-50%);width:calc(var(--pile-width) + 12px);height:calc(var(--pile-width) * .59 + 16px);padding:0 0 8px;z-index:90}
.miniPile:before{content:'';display:block;margin:auto;width:var(--pile-width);aspect-ratio:31/18;background:var(--back-art) center/100% 100%;background-color:var(--back-ink);border-radius:3px;box-shadow:0 2px var(--foil),0 4px var(--back-ink),0 6px var(--foil),0 8px var(--back-ink)}
main .leaf.hot{box-shadow:0 0 16px #efb353ba,0 9px 16px #38132350;animation:drift 2s ease-in-out infinite alternate}
@keyframes drift{to{translate:0 -4px}}
@media(prefers-reduced-motion:reduce){main .leaf.hot{animation:none}}
#reset{border:1px solid var(--line);border-radius:24px;padding:9px 12px;background:var(--panel)}
#reset:before{content:"";display:inline-block;width:14px;height:23px;vertical-align:middle;border-radius:2px;margin-right:9px;background:var(--back-art) center/cover;background-color:var(--back-ink);box-shadow:2px 1px var(--foil),4px 2px var(--back-ink)}
@media(max-width:720px){main{height:clamp(430px,68svh,590px)}footer{justify-content:center;gap:10px}#locate{width:100%;text-align:center}#hint{font-size:13px}}
`;
style.textContent += `
@media(min-width:851px) {
  #intro::before{content:"";position:absolute;right:103%;top:-4svh;width:min(15vw,18svh,178px);aspect-ratio:1/2;background:var(--ill-portrait) center/contain no-repeat}
  main #intro{left:19%;top:9%;width:34%}
  main #heading{font-size:clamp(38px,4vw,66px)}
}
@media(max-width:850px){
  main{height:clamp(650px,calc(100svh - 110px),740px)}
  main .miniPile{top:74%}
  main #intro{top:5%;left:5%;width:90%}
  main #heading{font:400 30px/1.3 var(--serif);margin:6px 0}
  main #hint{font:15px/1.5 var(--serif)}
  main #past{top:4%;min-height:44px}
  main footer{bottom:3%;gap:6px;justify-content:center}
  main footer button{min-height:44px}
  #locate input{font-size:16px}
}
@media(orientation:landscape) and (max-height:540px){
  main{height:max(260px,calc(100svh - 66px))}
  main #intro{top:1%;left:2%;width:74%;height:28%;display:grid;align-content:center;
    padding-left:34vw;background:var(--ill-banner) left center/min(31vw,68svh) auto no-repeat}
  main #intro::before,main #label,main #hint{display:none}
  main #heading{font:400 clamp(19px,3vw,32px)/1.25 var(--serif);margin:0;letter-spacing:.04em}
  main #past{top:4%;right:3%;font-size:14px}
  main footer{bottom:1%;justify-content:center;gap:3vw;font-size:14px}
  main footer #locate{width:auto}
  main footer button{min-height:40px}
  main .miniPile{top:74%}
  main footer{flex-wrap:nowrap}
}
@media(orientation:landscape) and (max-height:360px){
  main .miniPile{--pile-width:46px;top:72%}
}
`;
root.append(style);
let ready=false;
let lastTouch=null;
let deck=[],focusIndex=-1,pointer=null,centers=[];
function shuffle(){cancelFrame();pointer=null;lastTouch=null;focusIndex=-1;deck=Array.from({length:78},(_,id)=>({id,rev:!!rand(2)}));for(let i=77;i;i--){let j=rand(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}deck.forEach((c,i)=>c.no=i+1);populate()}
let motions = [];
async function animateShuffle() {
  if (motions.length) return;
  ready=false;
  shuffle();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !fan.clientWidth) {ready=true;layout();return;}

  const width = fan.clientWidth;
  const height = fan.clientHeight;
  const split = parseFloat(fan.firstElementChild.style.width) * .54;
  const controls = [pile,fan, $('actions'), $('locate')];
  controls.forEach(el => el.inert = true);
  $('reset').disabled = true;
  $('note').textContent = en ? 'Shuffling…' : '洗牌中…';

  fan.classList.add('shuffling');
  motions = [...fan.children].flatMap((leaf, i) => {
    if(i%3 && i!==deck.length-1)return [];
    const {x, y} = centers[i];
    const side = i % 2 ? 1 : -1;
    const depth = i / (deck.length - 1);
    const pile = (gap, tilt) =>
      'translate(-50%, -50%) translate(' + (width * .5 - x + side * gap) +
      'px,' + (height * .57 - y - depth * 6) + 'px) rotate(' + side * tilt + 'deg)';
    const arc = leaf.style.transform;
    return leaf.animate([
      {transform: arc, easing: 'cubic-bezier(.4,0,.2,1)'},
      {transform: pile(0, 0), offset: .28, easing: 'ease-out'},
      {transform: pile(split, 8), offset: .43 + depth * .07, easing: 'ease-in-out'},
      {transform: pile(0, 0), offset: .58 + depth * .10, easing: 'cubic-bezier(.2,.7,.3,1)'},
      {transform: arc}
    ], {duration: 780});
  });
  await Promise.allSettled(motions.map(motion => motion.finished));
  motions = [];
  fan.classList.remove('shuffling');
  ready=true;
  if(fan.clientWidth!==width || fan.clientHeight!==height)layout();
  controls.forEach(el => el.inert = false);
  fan.inert=false;
  $('reset').disabled = false;
  $('note').textContent = '';
}
function choose(){flush();if(focusIndex<0)return;draw(deck[focusIndex])}
function populate(){
 if(fan.children.length===deck.length){
   updateFocus(centers.findIndex(({el})=>el.classList.contains('hot')));
   return;
 }
 fan.replaceChildren(...deck.map(()=>{let img=document.createElement('span');img.className='leaf';return img}));fan.setAttribute('aria-valuemax',deck.length);layout()}
let cardHeight, frame, pending, width, height;
function layout(){
 const w=fan.clientWidth,h=fan.clientHeight;
 if(!w||!h)return;
 width=w; height=h;
 fan.inert=motions.length>0;
 // Reserve space below the centre card for the shuffle button and footer.
 const pileTop = pile.offsetTop - pile.offsetHeight / 2;
 const centre = h * (h < 500 ? .485 : .54);
 const cw=Math.min(w*.159,h*.245,Math.max(32,(pileTop-centre-14)*36/31));
 cardHeight=cw*31/18;
 crown.style.top=(centre-cardHeight/2)+'px';
 // A turned corner can reach half the card diagonal below its centre.
 const clearance=root.querySelector('footer').offsetTop-centre-Math.hypot(cw,cardHeight)/2-12;
 const span=w-cw*1.85,amp=Math.max(0,Math.min(w*.14,h*.18,clearance));
 centers=[...fan.children].map((el,j)=>{
   const u=(j/(deck.length-1)-.5)/.5;
   const x=(cw*.925+span*j/(deck.length-1));
   const y=centre+amp*u*u;
   const angle=Math.atan(2*amp*u/(.5*span));
   el.style.cssText='width:'+cw+'px;left:'+x+'px;top:'+y+'px';
   el.style.zIndex=fanLayer(j);
   el.dataset.index=j;
   return {x,y,angle,sin:Math.sin(angle),cos:Math.cos(angle),el};
 });
 updateFocus(-1,true);
}
function updateFocus(previous,all=false){
 let anchor;
 centers.forEach(({x,y,angle,sin,cos,el},j)=>{
   if(!all && j!==focusIndex && j!==previous)return;
   const active=j===focusIndex;
   const lift=active?cardHeight*.33:0;
   el.style.transform='translate(-50%,-50%) translate('+sin*lift+'px,'+(-cos*lift)+'px) rotate('+angle+'rad)';
   el.classList.toggle('hot',active);
   if(active)anchor=[x+sin*(lift+cardHeight/2)-cos*cardHeight*.1974,y-cos*(lift+cardHeight/2)-sin*cardHeight*.1974];
 });
 const idle=focusIndex<0;
 if(all || previous<0 || idle)crown.classList.toggle('quiet',!idle);
 if((all||previous<0||idle)&&!root.querySelector('main').classList.contains('stacked'))$('hint').textContent=idle?(en?'Feel the energy of the cards.':'静下心来，感受塔罗牌的能量。'):(en?'Is this the one? Tap again.':'就是它了吗？再轻点一次，选定它。');
 $('badge').hidden=idle;$('confirm').disabled=idle;
 if(idle){$('number').value='';$('note').textContent='';$('badge').textContent='';fan.setAttribute('aria-valuemin','0');fan.setAttribute('aria-valuenow','0');fan.setAttribute('aria-valuetext','—');return}
 let no=deck[focusIndex].no;let tag=$('badge');tag.textContent=String(no).padStart(2,'0');tag.style.left=Math.max(19,anchor[0])+'px';tag.style.top=anchor[1]-8+'px';
 $('counter').textContent='';$('number').value=no;$('note').textContent='';fan.setAttribute('aria-valuenow',focusIndex+1);fan.setAttribute('aria-valuetext','第 '+no+' 号')
}
function set(j){j=Math.max(0,Math.min(deck.length-1,j));if(j!==focusIndex){const previous=focusIndex;focusIndex=j;updateFocus(previous)}}
function queueFocus(j){
 pending=j;
 if(!frame)frame=requestAnimationFrame(flush);
}
function flush(){
 cancelAnimationFrame(frame);frame=0;
 if(pending!=null)set(pending);
 pending=null;
}
function cancelFrame(){
 cancelAnimationFrame(frame);frame=0;pending=null;
}
$('locate').onsubmit=e=>{e.preventDefault();let n=Number($('number').value),j=deck.findIndex(c=>c.no===n);if(j<0){$('note').textContent=chosen.some(c=>c.no===n)?'这张已抽出，请换个号码':(en?'Enter 1–78':'请输入 1 至 78 的整数');return}set(j);$('number').value=deck[j].no;$('note').textContent='';$('number').blur()};
function target(e){
 if(e.pointerType!=='mouse'){const r=fan.getBoundingClientRect();return Math.max(0,Math.min(77,Math.round((e.clientX-r.left-centers[0].x)*77/(centers[77].x-centers[0].x))))}
 return e.target.classList.contains('leaf')?Number(e.target.dataset.index):-1}
fan.onpointerdown=e=>{cancelFrame();const rect=fan.getBoundingClientRect();
 const again=e.pointerType!=='mouse' && lastTouch && lastTouch.index===focusIndex &&
   Math.hypot(e.clientX-rect.left-lastTouch.x,e.clientY-rect.top-lastTouch.y)<16;
 if(!e.target.classList.contains('leaf'))return;let j=again||e.target.classList.contains('hot')?focusIndex:target(e);if(j<0||pointer||!e.isPrimary||e.button!==0)return;pointer={id:e.pointerId,y:e.clientY,x:e.clientX,start:j,was:focusIndex,again:lastTouch?.index===j};fan.setPointerCapture(e.pointerId);set(j)};
fan.onpointermove=e=>{if(!pointer){if(lastTouch)return;if(e.pointerType!=='mouse')return;if(!e.movementX&&!e.movementY)return;let j=target(e);if(j>=0)queueFocus(j);return}
 if(pointer.id!==e.pointerId)return;
 if(e.pointerType!=='mouse'){
   if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>9)pointer.drag=true;
   const i=target(e);
   if(pointer.drag&&i>=0)queueFocus(i);
   return;
 }
 let dx=e.clientX-pointer.x;if(Math.abs(dx)>5)pointer.drag=true;if(pointer.drag)queueFocus(pointer.start+Math.round(dx/(Math.max(6,fan.clientWidth*.87/deck.length)*1.04)))};
fan.onpointerup=e=>{if(pointer?.id!==e.pointerId)return;flush();let p=pointer;pointer=null;
 const rect=fan.getBoundingClientRect();
 lastTouch={index:focusIndex,x:e.clientX-rect.left,y:e.clientY-rect.top};
 if(!p.drag&&p.was===p.start&&p.again)choose()};
fan.onpointercancel=fan.onlostpointercapture=e=>{if(pointer?.id===e.pointerId){cancelFrame();pointer=null}};fan.onpointerleave=cancelFrame;

$('past').textContent=en?'Archive ↗':'塔罗档案 ↗';$('past').onclick=()=>document.getElementById('profileNav').click();
$('label').textContent='Daily Tarot';$('heading').textContent=en?'Daily tarot':'每日一牌';
if(en){$('reset').textContent='Shuffle';$('confirm').textContent='Draw';$('locate').querySelector('button').textContent='Find';let l=$('number').parentNode;l.firstChild.nodeValue='#';l.lastChild.nodeValue='';}
$('prev').onclick=()=>set(focusIndex<0?deck.length-1:focusIndex-1);$('next').onclick=()=>set(focusIndex+1);$('confirm').onclick=choose;$('reset').onclick=animateShuffle;
fan.onkeydown=e=>{if(e.key==='ArrowLeft')set(focusIndex<0?deck.length-1:focusIndex-1);if(e.key==='ArrowRight')set(focusIndex+1);if(e.key==='Enter')choose()};
shuffle();const obs=new ResizeObserver(()=>{if(fan.clientWidth && (fan.clientWidth!==width || fan.clientHeight!==height))layout()});obs.observe(fan);return ()=>{stopWatching();crown.remove();cancelFrame();obs.disconnect();motions.forEach(motion => motion.cancel())};
}
