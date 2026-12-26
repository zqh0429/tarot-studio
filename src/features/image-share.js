import { tr } from '../core/i18n.js';

// Prepare before the click so file sharing keeps the browser's user gesture.
export function bindImageShare(button, file, feedback) {
  const files=[file];
  const native=!!navigator.share && navigator.canShare?.({files});
  const copy=!!navigator.clipboard?.write && !!globalThis.ClipboardItem;
  button.hidden=!native && !copy;
  button.disabled=false;
  button.textContent=native?tr('分享图片|Share image'):tr('复制图片|Copy image');
  button.onclick=async()=>{
    button.disabled=true;
    try {
      if(native) await navigator.share({files,title:'Arcana'});
      else {
        await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);
        feedback.textContent=tr('图片已复制，可以粘贴到聊天中。|Image copied. Paste it into your chat.');
      }
    }catch(error){
      if(error.name!=='AbortError')feedback.textContent=tr('请先保存图片，再从相册或下载目录分享。|Save the image and share it from your photos or downloads.');
    }finally{button.disabled=false}
  };
}
