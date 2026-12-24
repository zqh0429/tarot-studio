import { frame, orbits } from '../poster-frame.js';
import { lang, t, tr } from '../../core/i18n.js';
import { drawQR } from '../site-qr.js';
import { cards, citation, name } from './catalog.js';
import { deckStyle } from './decks.js';
import { keyOf, orientation, position, titleOf } from './rules.js';
import { plans } from './spreads.js';
import { detailsFor } from './reading-slots.js';

const modes=['完整解读|Reading','仅牌阵|Spread','逐张详解|Details'];
const wine='#81394c', gold='#946634';
const font=size=>size+'px Georgia,"Songti SC","Noto Serif CJK SC",serif';

function layout(r){
  const plan=keyOf(r);
  const points=plans[plan][2].map(([x,y],i,all)=>{
    // Separate crossed pairs on the revealed spread.
    if(all.some(([a,b],j)=>i!==j&&a===x&&b===y))x=i % 2 ? .36 : -.36;
    return [x*(plan==='repair'?2.4:1.95),y*2.13];
  });
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys);
  const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
  const w=Math.floor(Math.min(290,862/(width+1),980/(height+1.9)));
  return {w,height:(height+1.95)*w,centers:points.map(([x,y])=>[540+(x-left-width/2)*w,226+(y-top+.85)*w])};
}

function content(r,summary,mode,ai,question){
  const parts=[];
  const add=(value,heading=false)=>{if(value)parts.push({value,heading})};
  if(question)add(r.question);
  const rows=ai&&detailsFor(r);
  r.picks.forEach((p,i)=>{
    add((i+1)+'   '+position(r,i)+'   ·   '+name(cards[p.id])+'  '+orientation(p),true);
    if(mode===2 && keyOf(r)!=='yn')add(citation(p).body);
    if(mode===2 && rows){
      const row=rows[i];
      add(['AI',row.headline,row.meaning,row.signal,row.interpretation,row.reflection].filter(Boolean).join('  '));
    }
  });
  if(mode===1)return parts;
  const local=r.weave?.[lang],chart=r.cosmic?.[lang];
  add(tr('✦  整体解读|✦  Overall reading'),true);
  for(const s of new Set([chart?.summary?.focus,local?.story||summary,chart?.sections?.at(-1)?.[0]||t().actions[r.topic]]))add(s);
  if(ai){
    const a=r.ai;
    add(tr('✦  AI 解读|✦  AI reading'),true);
    for(const s of [a.conclusion||a.title,a.overview,...(a.insights||[]),a.synthesis,a.advice||a.action,a.follow_up,...(a.reflection_questions||[]),a.disclaimer])add(s);
  }
  return parts;
}

async function posters(r,images,parts,mode,current){
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  const ctx=canvas.getContext('2d'),spread=layout(r);
  const pages=[{y:Math.ceil(274+spread.height),lines:[]}];
  for(const {value,heading} of parts){
    const size=heading?39:36;
    ctx.font=font(size);
    const section=heading&&value.startsWith('✦');
    const centered=heading&&(section||r.picks.length===1);
    const first=pages.at(-1);
    if(first.lines.length)first.y+=section?38:heading?22:8;
    // Reserve space for the first paragraph after a title.
    if(heading&&first.y>1960)pages.push({y:246,lines:[]});
    let line='';
    function push(){
      let page=pages.at(-1);
      if(page.y>2080){
        page={y:246,lines:[]};
        pages.push(page);
      }
      page.lines.push({line:line.trim(),y:page.y,heading,centered,section,size});
      page.y+=60;
      line='';
    }
    for(const token of String(value).match(/[a-zA-Z0-9'’-]{1,30}|./gsu)||[]){
      if(token==='\n'||(ctx.measureText(line+token).width>832&&!/^[，。？！：、；」）》]/.test(token)))push();
      if(token!=='\n')line+=token;
    }
    if(line)push();
    pages.at(-1).y+=14;
  }
  const files=[];
  for(const [index,page] of pages.entries()){
    if(!current())return [];
    const h=canvas.height=Math.max(980,page.y+228);
    const paper=ctx.createLinearGradient(0,0,1080,h);
    paper.addColorStop(0,'#f6e4d9');paper.addColorStop(.52,'#fffaf0');paper.addColorStop(1,'#f4dedb');
    ctx.fillStyle=paper;ctx.fillRect(0,0,1080,h);
    frame(ctx,h);
    if(!index)orbits(ctx,226+spread.height*.46,Math.min(235,spread.height*.32));
    function label(s,x,y,size,color,align='center'){
      ctx.textAlign=align;ctx.fillStyle=color;ctx.font=font(size);ctx.fillText(s,x,y,910);
    }
    label('✦     A R C A N A     ✦',540,110,30,gold);
    label(titleOf(r),540,181,54,wine);
    if(!index)spread.centers.forEach(([x,y],i)=>{
      const w=spread.w;
      ctx.save();ctx.translate(x,y);
      if(r.picks[i].rev)ctx.rotate(Math.PI);
      ctx.shadowColor='#56243450';ctx.shadowBlur=14;ctx.shadowOffsetY=6;
      if(deckStyle.id==='midnight')ctx.filter='url(#midnightTint)';
      ctx.drawImage(images[i],-w/2,-w*.84,w,w*1.68);
      ctx.restore();
      ctx.beginPath();ctx.arc(x,y+w*.84,20,0,Math.PI*2);ctx.fillStyle=wine;ctx.fill();
      label(i+1,x,y+w*.84+9,26,'white');
    });
    for(const {line,y,heading,centered,section,size} of page.lines){
      if(section){
        ctx.fillStyle='#bf995e';
        ctx.fillRect(155,y-14,155,2);ctx.fillRect(770,y-14,155,2);
      }
      label(line,centered?540:120,y,size,heading?wine:'#412b30',centered?'center':'left');
    }
    ctx.fillStyle='#cca780';ctx.fillRect(124,h-221,832,2);
    label(tr(modes[mode])+'    ·    '+(index+1)+' / '+pages.length,153,h-156,30,wine,'left');
    label('myarcana.cc.cd',153,h-105,37,gold,'left');
    drawQR(ctx,811,h-209);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve));
    if(!blob)throw Error('PNG');
    files.push(new File([blob],'Arcana-'+(index+1)+'.png',{type:'image/png'}));
  }
  return files;
}

export function showShare(r,summary){
  const d=document.createElement('dialog');
  d.id='shareFolder';d.setAttribute('aria-labelledby','folderTitle');
  d.innerHTML=`<div class="folderHead"><strong id="folderTitle">${tr('分享牌阵|Share spread')}</strong>
    <button aria-label="${tr('关闭|Close')}">×</button></div>
    <div class="folderBody"><aside>${modes.map(m=>'<button>'+tr(m)+'</button>').join('')}</aside>
    <section><div class="proof"></div></section></div>
    <div class="options"><label ${r.question?'':'hidden'}><input type="checkbox"> ${tr('附上问题|Question')}</label>
    <label ${r.ai?'':'hidden'}><input type="checkbox"> ${tr('附上 AI 解读|Include AI')}</label></div>
    <small role="status"></small>
    <div class="folderFoot"><button class="ghost">‹</button><span></span><button class="ghost">›</button>
    <button class="primary">${tr('保存本页|Save page')}</button><button class="ghost">${tr('分享全部|Share all')}</button></div>`;
  document.body.append(d);
  const [question,ai]=d.querySelectorAll('input'),tabs=d.querySelectorAll('aside button');
  const [prev,next,save,send]=d.querySelectorAll('.folderFoot button');
  const status=d.querySelector('small'),proof=d.querySelector('.proof'),counter=d.querySelector('.folderFoot span');
  let mode=0,version=0,url;
  const images=Promise.all(r.picks.map(async p=>{
    const img=new Image();
    img.src='art/'+(r.picks.length>3?'thumb/':'')+(deckStyle.offset+p.id)+'.webp';
    await img.decode();return img;
  }));
  async function refresh(){
    const id=++version,current=()=>d.open&&id===version;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
    ai.parentElement.hidden=!r.ai||mode===1;
    const include=ai.checked&&mode!==1;
    proof.replaceChildren();counter.textContent='';
    save.disabled=true;send.hidden=prev.hidden=next.hidden=true;
    status.textContent=tr('正在绘制…|Preparing…');
    try{
      const files=await posters(r,await images,content(r,summary,mode,include,question.checked),mode,current);
      if(!current())return;
      function view(i){
        URL.revokeObjectURL(url);url=URL.createObjectURL(files[i]);
        const img=new Image();img.src=url;img.alt=titleOf(r)+' · '+tr(modes[mode]);
        proof.replaceChildren(img);proof.scrollTop=0;
        prev.hidden=next.hidden=files.length===1;
        prev.disabled=i===0;next.disabled=i===files.length-1;
        prev.onclick=()=>view(i-1);next.onclick=()=>view(i+1);
        counter.textContent=files.length>1?(i+1)+' / '+files.length:'';
        save.disabled=false;
        save.onclick=()=>{const a=document.createElement('a');a.href=url;a.download=files[i].name;a.click()};
      }
      view(0);
      status.textContent=include?tr('AI 文字可能提及私人信息，请先预览。|Review AI text for personal information.'):tr('每页均附网站二维码，可长按图片保存。|Each page includes a QR code. Hold to save.');
      if(navigator.share&&navigator.canShare?.({files})){
        send.hidden=false;
        send.onclick=async()=>{
          try{await navigator.share({files,title:'Arcana'})}
          catch(e){if(e.name!=='AbortError')status.textContent=tr('请逐页保存图片。|Please save each page.')}
        };
      }
    }catch{if(current())status.textContent=tr('图片生成失败，请点击标签重试。|Tap a tab to retry.')}
  }
  tabs.forEach((b,i)=>b.onclick=()=>{mode=i;refresh()});
  d.onchange=refresh;
  d.querySelector('.folderHead button').onclick=()=>d.close();
  d.onclose=()=>{URL.revokeObjectURL(url);d.remove()};
  d.showModal();refresh();
}
