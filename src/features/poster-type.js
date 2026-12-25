import { drawQR } from './site-qr.js';

export const songti = '"Songti SC", STSong, SimSun, "Noto Serif CJK SC", "Source Han Serif SC", serif';

export function footer(c,h,zh){
  c.save();
  c.fillStyle='#c5a16c';c.fillRect(152,h-315,776,2);
  // Centre text on the paper independently of the QR. Reserve its four-module margin.
  const scale=c.getTransform().a;
  const unit=Math.max(1,Math.round(4*scale));
  const centerY=h-190;
  const qrLeft=Math.round(891*scale-16.5*unit);
  const textWidth=Math.min(535,2*(qrLeft/scale-540-16));
  c.textAlign='center';c.fillStyle='#783c4c';
  c.font=zh?`35px ${songti}`:'29px Georgia, serif';
  c.fillText(zh?'在牌与牌之间，听见自己的声音。':'Between the cards, hear your own voice.',540,centerY-5,textWidth);
  c.font='29px Georgia,serif';c.fillStyle='#815c36';
  c.fillText('myarcana.cc.cd',540,centerY+44);
  c.resetTransform();
  drawQR(c,qrLeft,Math.round(centerY*scale-16.5*unit),unit);
  c.restore();
}

export function saveImage(file,url){
  const link=document.createElement('a');
  link.href=url;link.download=file.name;link.click();
}

export function albumAvailable(file){
  return navigator.maxTouchPoints>0 && navigator.share && navigator.canShare?.({files:[file]});
}

export async function saveToAlbum(file,url){
  try{
    if(albumAvailable(file))await navigator.share({files:[file]});
    else saveImage(file,url);
  }catch(e){if(e.name!=='AbortError')saveImage(file,url)}
}
