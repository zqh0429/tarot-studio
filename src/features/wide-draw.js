export function suggestRotation(en){
 const narrow=matchMedia('(orientation:portrait) and (max-width:850px)');
 if(!narrow.matches)return;
 try{if(sessionStorage.getItem('arcana.tilt'))return}catch{}
 const dialog=document.createElement('dialog');
 dialog.id='wideDraw';
 dialog.innerHTML=`<div class="tiltTip">
    <div aria-hidden="true" class="tiltIcon"><b></b><em>↷</em></div>
    <h2>${en?'Try landscape':'横过来，看得更清楚'}</h2>
    <p>${en?'Rotate your device to spread the cards wider.':'旋转设备，让每张牌之间多一点空间。'}</p>
    <button>${en?'Keep portrait':'继续竖屏抽牌'}</button>
  </div>`;

 function dismiss(){dialog.close()}
 dialog.querySelector('button').onclick=dismiss;
 dialog.onclose=()=>{
   narrow.removeEventListener('change',dismiss);
   dialog.remove();
   try{sessionStorage.setItem('arcana.tilt','1')}catch{}
 };
 narrow.addEventListener('change',dismiss);
 document.body.append(dialog);
 dialog.showModal();
}
