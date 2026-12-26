import { frame, orbits } from '../poster-frame.js';
import { footer, songti, saveToAlbum } from '../poster-type.js';
import { lang, tr } from '../../core/i18n.js';

export async function keepsake(box,quote,date){
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1440;
  const c=canvas.getContext('2d');
  c.fillStyle='#fffbf1';c.fillRect(0,0,1080,1440);
  frame(c,1440);orbits(c,355,115);c.textAlign='center';
  c.fillStyle=getComputedStyle(box).getPropertyValue('--wine');
  c.font='100px Georgia';c.fillText('☾',540,380);
  c.font='30px Georgia';c.fillText('A R C A N A     ·     '+date,540,150);
  const lines=[];
  let line='';
  c.font='italic '+(quote.length>90?39:48)+'px '+songti;
  for(const token of quote.match(/[a-zA-Z’'-]{1,20}|./gu)||[]){
    if(c.measureText(line+token).width>810){lines.push(line.trim());line=''}
    line+=token;
  }
  lines.push(line.trim());
  const gap=Math.min(82,480/lines.length);
  lines.forEach((s,i)=>c.fillText(s,540,815+gap*(i-(lines.length-1)/2),856));
  footer(c,1440,lang==='zh');
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  if(!blob){box.textContent=tr('暂时无法生成图片。|Image unavailable.');return}
  const img=new Image();img.src=canvas.toDataURL();img.alt=quote;
  const btn=document.createElement('button');
  btn.textContent=tr('保存寄语卡片|Save keepsake');
  btn.onclick=()=>saveToAlbum(new File([blob],'Arcana-'+date+'.png',{type:'image/png'}),img.src);
  box.replaceChildren(img,btn);
}
