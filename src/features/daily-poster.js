import { frame, orbits } from './poster-frame.js';
import { $, set } from '../core/dom.js';
import { tr } from '../core/i18n.js';

import { deckStyle } from './tarot/decks.js';
import { loadBrush, footer, albumAvailable, saveToAlbum } from './poster-type.js';
const site = 'https://myarcana.cc.cd';
const serif = 'Baskerville, Georgia, "Songti SC", "Noto Serif CJK SC", serif';


// Draw only the public daily reading. No HTML capture or upload is involved.
export async function makePoster(model) {
  // Read the active palette each time a new share image is made.
  const palette = getComputedStyle(document.documentElement);
  const color = key => palette.getPropertyValue('--' + key).trim();
  const ink = color('text'), accent = color('gold'), gold = color('muted');
  const image = new Image();
  const style = deckStyle;
  image.src = `art/${style.offset + model.id}.webp`;
  await Promise.all([image.decode(),loadBrush()]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1670;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(540,550,140,540,630,980);
  bg.addColorStop(0,color('panel')); bg.addColorStop(.63,color('bg')); bg.addColorStop(1,color('wash'));
  ctx.fillStyle = bg; ctx.fillRect(0,0,1080,1670);
  frame(ctx,1670);
  orbits(ctx,548,205);
  function label(text,y,size,color=ink,italic=false) {
    ctx.fillStyle=color;ctx.textAlign='center';ctx.font=`${italic?'italic ':''}${size}px ${serif}`;
    ctx.fillText(text,540,y,875);
  }
  await document.fonts.load('84px "Great Vibes"').catch(()=>{});
  ctx.textAlign='center';ctx.fillStyle=ink;
  ctx.font='84px "Great Vibes", Georgia, serif';
  ctx.fillText('Daily Tarot',540,144);
  label(`A R C A N A     /     ${model.date.replaceAll('-',' · ')}`,191,29,accent);
  ctx.strokeStyle=gold;ctx.lineWidth=1.6;
  const scale=Math.min(395/image.naturalWidth,630/image.naturalHeight);
  const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
  ctx.save();ctx.translate(540,548);if(model.rev)ctx.rotate(Math.PI);
  ctx.shadowColor=color('line');ctx.shadowBlur=36;ctx.shadowOffsetY=12;
  ctx.fillStyle=color('panel');ctx.fillRect(-w/2-7,-h/2-7,w+14,h+14);ctx.shadowColor='transparent';
  if (style.id === 'midnight') ctx.filter = 'url(#midnightTint)';
  ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();
  label(model.title,971,69);
  label(`—   ${model.orientation}   —`,1037,36,accent);
  const zh=model.language==='zh';
  const tokens=zh?Array.from(model.message):model.message.split(' ');
  let lines,size=zh?42:41;
  do {
    lines=[];let line='';ctx.font=`${size}px ${serif}`;
    for(const token of tokens){
      const next=line+(line&&!zh?' ':'')+token;
      if(line&&ctx.measureText(next).width>774&&!/^[，。！？、」]$/.test(token)){
        lines.push(line);line=token;
      }else line=next;
    }
    if(line)lines.push(line);
    if(lines.length*size*1.42<=214)break;
    size-=2;
  }while(size>=24);
  lines.forEach((line,i)=>label(line,1182+(i-(lines.length-1)/2)*size*1.42,size));
  footer(ctx,1670,zh);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'));
}

let release;
export async function showPoster(model){
  const modal=$('dailyPoster'),save=$('posterSave'),send=$('posterSend'),preview=$('posterPreview');
  const close=$('posterClose');
  release?.();let live=true,url;
  release=()=>{live=false;if(url)URL.revokeObjectURL(url);preview.replaceChildren();save.onclick=send.onclick=null};
  modal.onclose=()=>{if(!modal.open)release()};close.onclick=()=>modal.close();
  modal.onclick=e=>{const b=modal.getBoundingClientRect();if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close()};
  close.setAttribute('aria-label',tr('关闭|Close'));
  set('posterTitle',tr('分享今日塔罗|Share today’s card'));
  set('posterStatus',tr('正在绘制分享图…|Preparing your poster…'));
  set('posterSave',tr('保存图片|Save image'));set('posterSend',tr('分享|Share'));
  save.disabled=send.disabled=true;modal.showModal();
  try{
    const blob=await makePoster(model);if(!live||!modal.open)return;
    url=URL.createObjectURL(blob);
    const img=new Image();img.src=url;img.alt=`ARCANA · ${model.date} · ${model.title} · ${model.orientation} · ${model.message} · ${site}`;
    preview.replaceChildren(img);
    const filename=`ARCANA-${model.date}.png`;
    const file=new File([blob],filename,{type:'image/png'});
    const native=!!navigator.share&&navigator.canShare?.({files:[file]});
    set('posterStatus',tr('仅分享牌面和今日解读，不含个人档案。|Only the card and daily message are shared.'));
    save.disabled=send.disabled=false;
    if(albumAvailable(file)){
      set('posterSave',tr('存到相册|Save to Photos'));
      set('posterStatus',tr('在系统菜单中选择「存储图像」，也可长按保存。|Choose Save Image or hold the preview.'));
    }
    save.onclick=()=>saveToAlbum(file,url);
    const text=`ARCANA · ${model.title} · ${model.orientation}\n${model.message}\n${site}`;
    if(!native)set('posterSend',tr('复制分享文案|Copy caption'));
    send.onclick=async()=>{
      try{
        if(native)await navigator.share({files:[file],title:'ARCANA',text});
        else{await navigator.clipboard.writeText(text);set('posterStatus',tr('文案与网址已复制，图片可单独保存。|Caption copied. Save the image separately.'))}
      }catch(err){if(err.name!=='AbortError')set('posterStatus',tr('请保存图片，或长按图片分享。|Save the image or press and hold it to share.'))}
    };
  }catch{if(live)set('posterStatus',tr('图片生成失败，请关闭后重试。|Could not create the image. Close and retry.'))}
}
