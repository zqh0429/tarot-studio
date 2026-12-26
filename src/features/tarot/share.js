import { bindImageShare } from '../image-share.js';
import { frame, orbits } from '../poster-frame.js';
import { lang, t, tr } from '../../core/i18n.js';
import { songti, footer, albumAvailable, saveToAlbum } from '../poster-type.js';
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
  return {w,height:(height+1.95)*w,centers:points.map(([x,y])=>[540+(x-left-width/2)*w,(y-top+.85)*w])};
}

// Measure before allocating the export canvas. The same runs drive wrapping and drawing.
async function poster(r,images,summary,mode,ai,question){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  const spread=layout(r),ops=[],zh=lang==='zh';
  const metrics=new Map();
  let y=216;
  function label(text,x,baseline,size,color,align='center',limit=850){
    c.textAlign=align;c.fillStyle=color;c.font=font(size);
    c.fillText(text,x,baseline,limit);
  }
  function section(title){
    y+=40;
    const top=y;
    ops.push(()=>{
      c.fillStyle='#c8a273';
      c.fillRect(141,top+16,152,2);c.fillRect(787,top+16,152,2);
      label(title,540,top+30,42,wine,'center',455);
    });
    y+=76;
  }
  function paragraph(value,style='body'){
    if(!value)return;
    const script=style==='script',center=script||style==='question';
    const width=center?800:836;
    if(script&&zh&&value.length>20) value=value.includes('，')?value.replace('，','，\n'):value.replace('采取','\n采取');
    for(let raw of String(value).trim().split(/\r?\n/)){
      raw=raw.trim();
      if(!raw||/^(?:[-*_]{3,}|```.*)$/.test(raw))continue;
      const head=/^#{1,6}\s*/.test(raw)||style==='head';
      const bullet=raw.match(/^([-*+] |\d+[.)、]\s*)/);
      const quote=raw.startsWith('>');
      raw=raw.replace(/^#{1,6}\s*|^>\s*|^[-*+] |^\d+[.)、]\s*/,'')
        .replace(/!?\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/`/g,'');
      const size=script?40:center?42:head?39:style==='note'?30:36;
      const face=script&&zh?`40px ${songti}`:font(size);
      const indent=bullet||quote?55:0;
      let line=[],used=0,first=true;
      function flush(){
        if(!line.length)return;
        const runs=line,base=y+size,start=center?540-used/2:122+indent,mark=first&&bullet;
        ops.push(()=>{
          c.save();c.translate(start,base);c.textAlign='left';
          if(mark)label(/^\d/.test(mark[1])?mark[1].trim():'✦',-31,0,28,gold);
          if(quote){c.fillStyle='#cba775';c.fillRect(-34,-size,4,57)}
          let x=0;
          for(const run of runs){
            c.fillStyle=run.strong||center||head?wine:style==='note'||quote?'#795849':'#402d30';
            c.font=run.font;c.textAlign='left';c.fillText(run.text,x,0);x+=run.width;
          }
          c.restore();
        });
        y+=Math.round(size*1.62);line=[];used=0;first=false;
      }
      for(const part of raw.split(/(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)/g)){
        const strong=/^(\*\*|__)/.test(part),italic=!strong&&/^[*_]/.test(part);
        const type=(strong||head?'bold ':italic?'italic ':'')+face;
        c.font=type;
        if(!metrics.has(type))metrics.set(type,new Map());
        const widths=metrics.get(type);
        for(const token of part.replace(/^[*_]+|[*_]+$/g,'').match(/[a-zA-Z0-9’'-]{1,22}|./gu)||[]){
          if(!widths.has(token))widths.set(token,c.measureText(token).width);
          const len=widths.get(token);
          if(used+len>width-indent&&!/^[，。！？；：、」）》,.!?]/.test(token))flush();
          if(!used&&!token.trim())continue;
          const last=line.at(-1);
          if(last&&last.font===type){last.text+=token;last.width+=len}
          else line.push({text:token,font:type,width:len,strong});
          used+=len;
        }
      }
      flush();y+=head?6:15;
    }
  }
  if(question)paragraph(r.question,'question');
  const deckTop=y+22;
  y+=spread.height+55;
  const rows=ai&&detailsFor(r);
  r.picks.forEach((p,i)=>{
    const top=y,detail=mode===2;
    ops.push(()=>{
      if(detail){
        c.fillStyle='#eedbcc';c.beginPath();c.roundRect(108,top,864,92,16);c.fill();
      }
      const mid=top+(detail?46:35);
      c.fillStyle=wine;c.beginPath();c.arc(154,mid,24,0,Math.PI*2);c.fill();
      label(i+1,154,mid+10,28,'white');
      label(position(r,i),202,mid+12,33,gold,'left',293);
      label(name(cards[p.id])+orientation(p),946,mid+13,37,wine,'right',434);
    });
    y+=detail?112:71;
    if(!detail)return;
    if(keyOf(r)!=='yn')paragraph(citation(p).body);
    const row=rows?.[i];
    if(row){
      paragraph(row.headline,'head');
      for(const [key,title] of [['meaning','牌义|Meaning'],['signal','线索|Signal'],['interpretation','回应|Reading'],['reflection','思考|Reflection']]){
        if(row[key])paragraph('**'+tr(title)+'  ·  **'+row[key]);
      }
    }
    y+=35;
  });
  if(mode!==1){
    const local=r.weave?.[lang],chart=r.cosmic?.[lang];
    section(tr('牌阵寄语|The spread'));
    for(const value of new Set([chart?.summary?.focus,local?.story||summary,chart?.sections?.at(-1)?.[0]]))paragraph(value);
    if(ai){
      const a=r.ai;
      section(tr('回应与启示|Reflections'));
      paragraph(a.conclusion||a.title,'head');
      paragraph(a.overview);
      for(const item of a.insights||[])paragraph(/^([-*+] |\d+[.)、])/.test(item)?item:'- '+item);
      paragraph(a.synthesis);
      if(a.advice||a.action){
        paragraph(tr('下一步|Next step'),'head');
        paragraph(a.advice||a.action);
      }
      paragraph(a.disclaimer,'note');
      for(const q of [a.follow_up,...(a.reflection_questions||[])])paragraph(q,'question');
    }
    if(!chart?.sections?.at(-1)?.[0]){
      y+=28;
      paragraph(t().actions[r.topic],'script');
    }
  }
  const h=Math.ceil(y+380);
  // Bound bitmap memory on phones while retaining the whole reading.
  const scale=Math.min(1,15800/h,Math.sqrt(14500000/(1080*h)));
  canvas.width=Math.ceil(1080*scale);canvas.height=Math.ceil(h*scale);
  c.scale(scale,scale);
  const paper=c.createLinearGradient(0,0,0,h);
  paper.addColorStop(0,'#f6e4d9');paper.addColorStop(.36,'#fffaf0');paper.addColorStop(1,'#faebe3');
  c.fillStyle=paper;c.fillRect(0,0,1080,h);frame(c,h);
  label('✦     A R C A N A     ✦',540,110,30,gold);
  label(titleOf(r),540,181,54,wine);
  orbits(c,deckTop+spread.height*.46,Math.min(235,spread.height*.32));
  spread.centers.forEach(([x,cy],i)=>{
    const w=spread.w,mid=deckTop+cy;
    c.save();c.translate(x,mid);
    if(r.picks[i].rev)c.rotate(Math.PI);
    c.shadowColor='#56243450';c.shadowBlur=14;c.shadowOffsetY=6;
    if(deckStyle.id==='midnight')c.filter='url(#midnightTint)';
    c.drawImage(images[i],-w/2,-w*.84,w,w*1.68);
    c.restore();
    c.beginPath();c.arc(x,mid+w*.84,20,0,Math.PI*2);c.fillStyle=wine;c.fill();
    label(i+1,x,mid+w*.84+9,26,'white');
  });
  for(const draw of ops)draw();
  footer(c,h,zh);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  canvas.width=0;
  if(!blob)throw Error('PNG');
  return new File([blob],'Arcana-'+Date.now()+'.png',{type:'image/png'});
}

export function showShare(r,summary){
  if(document.getElementById('shareFolder'))return;
  const d=document.createElement('dialog');
  d.id='shareFolder';d.setAttribute('aria-labelledby','folderTitle');
  d.innerHTML=`<div class="folderHead"><strong id="folderTitle">${tr('分享牌阵|Share spread')}</strong>
    <button aria-label="${tr('关闭|Close')}">×</button></div>
    <div class="folderBody"><aside>${modes.map(m=>'<button>'+tr(m)+'</button>').join('')}</aside>
    <section><div class="proof"></div></section></div>
    <div class="options"><label ${r.question?'':'hidden'}><input type="checkbox"> ${tr('附上问题|Question')}</label>
    <label ${r.ai?'':'hidden'}><input type="checkbox"> ${tr('附上 AI 解读|Include AI')}</label></div>
    <small role="status"></small>
    <div class="folderFoot">
    <button class="primary">${tr('保存长图|Save image')}</button><button class="ghost">${tr('分享|Share')}</button></div>`;
  document.body.append(d);
  const [question,ai]=d.querySelectorAll('input'),tabs=d.querySelectorAll('aside button');
  const [save,send]=d.querySelectorAll('.folderFoot button');
  const status=d.querySelector('small'),proof=d.querySelector('.proof');
  let mode=0,version=0,url;
  let images, drawing=Promise.resolve();
  const loadImages=()=>images??=Promise.all(r.picks.map(async p=>{
    const img=new Image();
    img.src='art/'+(r.picks.length>3?'thumb/':'')+(deckStyle.offset+p.id)+'.webp';
    await img.decode();return img;
  })).catch(error=>{images=null;throw error});
  async function refresh(){
    const id=++version,current=()=>d.open&&id===version;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
    ai.parentElement.hidden=!r.ai||mode===1;
    const include=ai.checked&&mode!==1;
    proof.replaceChildren();
    save.disabled=true;send.hidden=true;
    status.textContent=tr('正在绘制…|Preparing…');
    try{
      const art=await loadImages();
      if(!current())return;
      // Avoid overlapping tall PNG canvases when the reader switches tabs quickly.
      const task=drawing.then(async()=>{
        if(!current())return;
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(current())return poster(r,art,summary,mode,include,question.checked);
      });
      drawing=task.catch(()=>{});
      const file=await task;
      if(!current())return;
      URL.revokeObjectURL(url);url=URL.createObjectURL(file);
      const img=new Image();img.src=url;img.alt=titleOf(r);
      proof.replaceChildren(img);proof.scrollTop=0;
      const album=albumAvailable(file);
      save.textContent=album?tr('存到相册|Save to Photos'):tr('保存长图|Save image');
      save.disabled=false;
      save.onclick=()=>saveToAlbum(file,url);
      status.textContent=(include?tr('请留意 AI 内容中的私人信息。|Check AI text for private details. '):'')+
        (album?tr('在系统菜单中选择「存储图像」，也可长按保存。|Choose Save Image or hold the preview.'):tr('整张长图可直接下载或长按保存。|Download or hold to save the full image.'));
      bindImageShare(send,file,status);
    }catch{if(current())status.textContent=tr('图片生成失败，请点击标签重试。|Tap a tab to retry.')}
  }
  tabs.forEach((b,i)=>b.onclick=()=>{if(mode===i&&!save.disabled)return;mode=i;refresh()});
  d.onchange=refresh;
  d.querySelector('.folderHead button').onclick=()=>d.close();
  d.onclose=()=>{URL.revokeObjectURL(url);d.remove()};
  d.showModal();refresh();
}
