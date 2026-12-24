let suggested=false;
export const handset = matchMedia('(orientation:portrait) and (max-width:1024px), (pointer:coarse) and (max-height:600px)');

export function wideDraw(en, selected, total, onPick) {
  const dialog = document.createElement('dialog');
  dialog.id = 'wideDraw';
  dialog.innerHTML = `<section>
    <header><button type="button">‹ ${en?'Back':'返回'}</button><span></span><output></output></header>
    <div class="wideArc" role="slider" tabindex="0" aria-valuemin="1" aria-valuemax="78"></div>
    <p class="energy" aria-live="polite"></p>
    <footer><button>‹</button><button></button><button>›</button></footer>
  </section>
  <div class="tiltTip" hidden>
    <div aria-hidden="true" class="tiltIcon"><b></b><em>↷</em></div>
    <h2>${en?'Try landscape':'横过来，看得更清楚'}</h2>
    <p>${en?'Rotate your device to spread the cards wider.':'旋转设备，让每张牌之间多一点空间。'}</p>
    <button>${en?'Keep portrait':'继续竖屏抽牌'}</button>
  </div>`;
  const stage = dialog.firstElementChild;
  const arc = stage.querySelector('.wideArc');
  const [back, prev, confirm, next] = stage.querySelectorAll('button');
  const hint = stage.querySelector('span');
  const count = stage.querySelector('output');
  const title = en ? 'Preview · Tap again to draw' : '轻点预选 · 再点抽取';
  const tip=dialog.querySelector('.tiltTip');
  const energy=stage.querySelector('.energy');
  function dismiss(){
    if(tip.hidden)return;
    tip.hidden=true;
    stage.inert=false;
    arc.focus({preventScroll:true});
  }
  tip.querySelector('button').onclick=dismiss;
  dialog.oncancel=e=>{if(!tip.hidden){e.preventDefault();dismiss()}};
  dialog.setAttribute('aria-label', title);
  arc.setAttribute('aria-label', title);
  prev.setAttribute('aria-label', en?'Previous card':'上一张');
  next.setAttribute('aria-label', en?'Next card':'下一张');
  const used = new Set(selected);
  const cards = Array.from({length:78}, (_, i) => {
    const card = document.createElement('i');
    card.hidden = used.has(i);
    arc.append(card);
    return card;
  });
  let hot = -1, press, left, step;
  function focus(i) {
    cards[hot]?.classList.remove('raised');
    hot = i;
    cards[i]?.classList.add('raised');
    hint.textContent = title;
    energy.textContent=i<0?(en?'Take a breath. Which card draws you in?':'静下心来，感受塔罗牌的能量。'):(en?'Is this the one? Tap it again.':'就是它了吗？再轻点一次，选定它。');
    count.textContent = (used.size + 1) + ' / ' + total;
    confirm.disabled = i < 0;
    confirm.textContent = (en?'Draw':'确认抽取') + (i < 0 ? '' : ' · ' + String(i+1).padStart(2,'0'));
    if(i >= 0) arc.setAttribute('aria-valuenow', i+1);
    else arc.removeAttribute('aria-valuenow');
  }
  function layout() {
    const w = arc.clientWidth, h = arc.clientHeight;
    if(dialog.clientWidth>=dialog.clientHeight)dismiss();
    const width = Math.min(h * .31, w * .19);
    const bend = Math.min(h * .17, w * .14);
    left = width * .99;
    step = (w - 2 * left) / 77;
    arc.style.setProperty('--cw',width+'px');
    cards.forEach((card,i) => {
      const u = i / 38.5 - 1;
      card.style.left = (left + i*step)+'px';
      card.style.top = (h*.52 + bend*u*u)+'px';
      card.style.setProperty('--angle', Math.atan(4*bend*u/(77*step))+'rad');
    });
  }
  function pick() {
    if(hot < 0 || used.has(hot)) return;
    const index = hot;
    armed=false;
    used.add(index);
    cards[index].hidden = true;
    if(used.size === total) dialog.close();
    else focus(-1);
    onPick(index);
  }
  function move(dir) {
    let i = hot < 0 && dir < 0 ? 0 : hot;
    do { i = (i+dir+78)%78; } while(used.has(i));
    focus(i);
    armed=true;
  }
  function target(e) {
    const rect = arc.getBoundingClientRect();
    const x=e.clientX-rect.left;
    if(!press && Math.abs(e.clientY-rect.top-rect.height*.52)>parseFloat(arc.style.getPropertyValue('--cw'))*1.75)return -1;
    const i = Math.min(77, Math.max(0, Math.round((x-left)/step)));
    if(!used.has(i) && hot !== i) focus(i);
    return i;
  }
  let armed=false;
  arc.onpointerleave = e => {
    if(e.pointerType === 'mouse' && !press && !armed) focus(-1);
  };
  arc.onpointerdown = e => {
    if(!e.isPrimary || e.button !== 0) return;
    arc.setPointerCapture(e.pointerId);
    const before = hot;
    if(!(armed && e.target===cards[hot])){
      const index=target(e);
      if(index<0||used.has(index))return;
    }
    press = {x:e.clientX, y:e.clientY, again:armed && before===hot};
  };
  arc.onpointermove = e => {
    if(!press && !armed && e.pointerType === 'mouse') {
      const i=target(e);if(i<0||used.has(i)) focus(-1);
      return;
    }
    if(!press || !e.isPrimary) return;
    if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>6) press.drag = true;
    if(press.drag) target(e);
  };
  arc.onpointercancel = arc.onlostpointercapture = () => { press = null; };
  arc.onpointerup = e => {
    if(!press || !e.isPrimary) return;
    if(!press.drag && press.again) pick();
    else armed=true;
    press = null;
  };
  arc.onkeydown = e => {
    if(e.key==='ArrowLeft') move(-1);
    else if(e.key==='ArrowRight') move(1);
    else if(e.key==='Enter') pick();
    else return;
    e.preventDefault();
  };
  back.onclick = () => dialog.close();
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  confirm.onclick = pick;
  const observer = new ResizeObserver(layout);
  dialog.onclose = () => { observer.disconnect(); dialog.remove(); };
  document.body.append(dialog);
  if(!suggested && matchMedia('(orientation: portrait) and (max-width:1024px)').matches){
    suggested=true;
    tip.hidden=false;
    stage.inert=true;
  }
  dialog.showModal();
  focus(-1);
  layout();
  observer.observe(arc);
}
