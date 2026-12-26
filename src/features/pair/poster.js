import { tr } from '../../core/i18n.js';
import { themes, topicFor } from './themes.js';
import { spreadTitle } from './catalog.js';
import { axes, polygon, resonance } from './resonance.js';
import { bindImageShare } from '../image-share.js';
import { saveToAlbum, songti } from '../poster-type.js';

async function image(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

async function poster(room,result,qr) {
  const tone=document.documentElement.dataset.tone || 'rose';
  const [code,vine,corner]=await Promise.all([image(qr), ...['duet','corner'].map(n=>image('/art/atelier/'+tone+'/'+n+'.webp'))]);
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d');
  const ink=({rose:'#813d53',sand:'#874421',blue:'#24526b'})[tone]||'#813d53';
  const gilt='#a17739';
  const match=result && resonance(result);
  const text=match?tr(match.theme[4]):tr(themes[topicFor(room.question)][0]);
  const lines=[];
  const size=text.length>125?36:46;
  c.font=size+'px '+songti;
  const textWidth=c.measureText(text).width;
  const limit=match && textWidth>762 ? Math.min(762,textWidth/2+size*.75) : 762;
  let line='';
  for(const word of text.trim().replace(/\s+/g,' ').match(/[a-zA-Z'’]+\b|./gu)||[]){
    const tokens=c.measureText(word).width>762 ? Array.from(word):[word];
    for(const token of tokens){
      if(line && c.measureText(line+token).width>limit && !/^[？！。，、!?.,]$/.test(token)){lines.push(line.trim());line=''}
      line+=token;
    }
  }
  if(line.trim())lines.push(line.trim());
  const top=match?946:477;
  const bottom=top+lines.length*65;
  const h=bottom+(match?462:690);
  canvas.width=1080;canvas.height=h;
  const paper=c.createLinearGradient(0,0,1080,h);
  paper.addColorStop(0,'#f7ebd3');paper.addColorStop(.35,'#fffdf4');paper.addColorStop(.72,'#fffaf2');paper.addColorStop(1,'#f1dfbd');
  c.fillStyle=paper;c.fillRect(0,0,1080,h);
  c.strokeStyle='#bd9458';
  for(const m of [26,36,57]){
    c.lineWidth=m===36?3:1.5;c.beginPath();c.roundRect(m,m,1080-2*m,h-2*m,m===57?105:21);c.stroke();
  }
  for(const x of [0,1080])for(const y of [0,h]){
    c.save();c.translate(x,y);c.scale(x?1:-1,y?-1:1);
    c.drawImage(corner,-281,28,252,252*corner.height/corner.width);c.restore();
  }
  function label(value,y,px,color=ink,x=540,max=780){
    c.textAlign='center';c.fillStyle=color;
    c.font=px+'px Georgia,'+songti;c.fillText(value,x,y,max);
  }
  label('A R C A N A     ✧     D U E T',129,29,gilt);
  const width=Math.min(560,162*vine.width/vine.height);
  c.drawImage(vine,540-width/2,133,width,width*vine.height/vine.width);
  label(match?tr(match.theme[2]):tr('一封双人塔罗邀请|A tarot invitation'),343,68);
  if(match){
    label(match.total+'%',477,120);
    label(tr('牌 面 合 拍 度|Card affinity'),535,32,gilt);
    function drawPoly(values,fill){
      c.beginPath();
      polygon(values,147).forEach(([x,y])=>c.lineTo(x+237,y+606));
      c.closePath();c.lineWidth=2;c.strokeStyle=fill?ink:'#c49a6266';c.stroke();
      if(fill){c.fillStyle=ink+'24';c.fill()}
    }
    for(const k of [25,50,75,100])drawPoly(Array(5).fill(k));
    drawPoly(match.values,true);
    axes.forEach(([axis],i)=>{
      label(tr(axis),615+i*55,32,ink,660,229);
      label(match.values[i],615+i*55,37,gilt,839);
    });
    label(tr('✧   想听你说   ✧|✧   Tell me   ✧'),897,29,gilt);
  }else{
    label(tr('有人封好了一组牌，等你赴约|A sealed hand awaits you'),418,36,gilt);
    label(tr(spreadTitle(room.plan)),bottom+31,34,gilt);
  }
  lines.forEach((l,i)=>label(l,top+i*65,size));
  const q=code.naturalWidth*Math.max(1,Math.floor((match?260:412)/code.naturalWidth));
  c.imageSmoothingEnabled=false;
  c.drawImage(code,540-q/2,bottom+(match?130:280)-q/2,q,q);
  label(match?tr('扫码测测你们的默契 · 仅供娱乐|Scan to play · Just for fun'):tr('扫码赴约，一起揭晓|Scan to draw and reveal'),h-152,37);
  label(match?'myarcana.cc.cd':(room.mode==='open'?tr('开放邀请|Open invitation'):tr('专属邀请 · 请私发|Private · Send directly'))+'   ·   myarcana.cc.cd',h-95,27,gilt);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  canvas.width=0;
  if(!blob)throw Error('PNG');
  return new File([blob],match?'arcana-duet.png':'arcana-invite.png',{type:'image/png'});
}

export async function showPoster(room,result,requestQR){
  if(document.querySelector('dialog[open]'))return;
  const d=document.createElement('dialog');
  d.className='duetPrint';
  d.innerHTML=`<header><strong>${tr(result?'合拍纪念卡|Our keepsake':'双人邀请卡|Invitation')}</strong><button class="ghost" aria-label="${tr('关闭|Close')}" autofocus>×</button></header>
    <div class="duetProof"></div><small role="status">${tr('正在描金…|Preparing…')}</small>
    <footer><button class="primary" disabled>${tr('保存图片|Save image')}</button><button class="ghost" hidden></button></footer>`;
  document.body.append(d);
  const [close,save,send]=d.querySelectorAll('button'),status=d.querySelector('small');
  let url;
  close.onclick=()=>d.close();
  d.onclose=()=>{if(url)URL.revokeObjectURL(url);d.remove()};
  d.showModal();
  try{
    const {qr}=await requestQR();
    if(!d.open)return;
    const file=await poster(room,result,qr);
    if(!d.open)return;
    url=URL.createObjectURL(file);
    const img=new Image();
    img.src=url;img.alt=d.querySelector('strong').textContent;
    d.querySelector('.duetProof').append(img);
    save.disabled=false;save.onclick=()=>saveToAlbum(file,url);
    bindImageShare(send,file,status);
    status.textContent=tr(result?'不含昵称、原问题、牌面或私人链接。|Names, questions, cards and private links are omitted.':'扫码可见共同问题和昵称，请只发给想邀请的人。|The link reveals the question and host nickname. Send only to intended guests.');
  }catch{status.textContent=tr('制图失败，请关闭后重试。|Could not render. Close and try again.')}
}
