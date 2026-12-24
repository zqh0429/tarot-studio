import { drawQR } from './site-qr.js';

let loading;
export function loadBrush(){
  return loading??=fetch('vendor/arcana-brush.b64')
    .then(r=>r.text())
    .then(s=>new FontFace('ArcanaBrush',Uint8Array.from(atob(s),c=>c.charCodeAt(0))).load())
    .then(f=>document.fonts.add(f)).catch(()=>null);
}

export function footer(c,h,zh){
  c.save();
  c.fillStyle='#c5a16c';c.fillRect(152,h-344,776,2);
  // Draw the QR on whole device pixels even for very long, scaled posters.
  const scale=c.getTransform().a;
  const unit=Math.max(2,Math.round(4*scale));
  c.save();c.resetTransform();
  drawQR(c,Math.round(540*scale-16.5*unit),Math.round((h-248)*scale-16.5*unit),unit);
  c.restore();
  c.textAlign='center';c.fillStyle='#783c4c';
  c.font=zh?'39px ArcanaBrush, KaiTi, serif':'italic 33px Georgia, serif';
  c.fillText(zh?'在牌与牌之间，听见自己的声音。':'Between the cards, hear your own voice.',540,h-133,690);
  c.font='29px Georgia,serif';c.fillStyle='#815c36';
  c.fillText('myarcana.cc.cd',540,h-94);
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
