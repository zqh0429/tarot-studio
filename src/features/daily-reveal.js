// Paint the foil separately so neither the card art nor the exported poster is masked.
export function coverMessage(box, label, onOpen) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  box.append(canvas);
  const ctx=canvas.getContext('2d');
  let last, opened=false;
  const rubbed=new Set();
  function paint() {
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h) return;
    canvas.width=w*2; canvas.height=h*2;
    ctx.scale(2,2);
    const style=getComputedStyle(box);
    const foil=style.getPropertyValue('--foil').trim();
    const ink=style.getPropertyValue('--back-ink').trim();
    const grad=ctx.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,ink);grad.addColorStop(.56,style.getPropertyValue('--gold').trim());grad.addColorStop(1,ink);
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=foil;ctx.strokeStyle=foil;
    ctx.globalAlpha=.4;
    ctx.strokeRect(5,5,w-10,h-10);
    for(let i=0;i<75;i++){
      const x=(i*137.51%100)*w/100,y=(i*71.3%100)*h/100;
      if (Math.abs(x-w/2)>w*.31 || Math.abs(y-h/2)>16)ctx.fillRect(x,y,1.3,1.3);
    }
    ctx.globalAlpha=1;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='16px Georgia,"Songti SC",serif';
    ctx.fillText('✧   '+label+'   ✧', w/2,h/2,w-26);
  }
  function reveal() {
    if(opened)return;
    opened=true;
    observer.disconnect();
    canvas.classList.add('rubbed');
    box.classList.remove('sealed');
    onOpen();
  }
  function rub(e) {
    if(opened || !e.isPrimary)return;
    const r=canvas.getBoundingClientRect();
    const x=e.clientX-r.left,y=e.clientY-r.top;
    if(x<0||y<0||x>r.width||y>r.height){last=null;return}
    const a=last||{x,y};
    ctx.globalCompositeOperation='destination-out';
    ctx.lineWidth=Math.max(36,r.height*.65);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(x+.01,y);ctx.stroke();
    for(let i=Math.floor(Math.min(x,a.x)/r.width*30);i<=Math.floor(Math.max(x,a.x)/r.width*30);i++) rubbed.add(i);
    last={x,y};
    if(rubbed.size>=16)reveal();
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);rub(e)};
  canvas.onpointermove=rub;
  canvas.onpointerleave=canvas.onpointercancel=canvas.onpointerup=()=>last=null;
  const observer=new ResizeObserver(paint);
  observer.observe(box);
  paint();
  return { reveal, dispose:()=>observer.disconnect() };
}
