// Rotate only the drawing surface. No fullscreen permission or device lock required.
export const handset = matchMedia('(orientation:portrait) and (max-width:1024px), (pointer:coarse) and (max-height:600px)');

export function wideDraw(en, selected, total, onPick) {
  const dialog = document.createElement('dialog');
  dialog.id = 'wideDraw';
  dialog.innerHTML = `<section>
    <header><button type="button">‹ ${en?'Back':'返回'}</button><span></span><output></output></header>
    <div class="wideArc" role="slider" tabindex="0" aria-valuemin="1" aria-valuemax="78"></div>
    <footer><button>‹</button><button></button><button>›</button></footer>
  </section>`;
  const stage = dialog.firstElementChild;
  const arc = stage.querySelector('.wideArc');
  const [back, prev, confirm, next] = stage.querySelectorAll('button');
  const hint = stage.querySelector('span');
  const count = stage.querySelector('output');
  const title = en ? 'Slide to preview · Tap again to draw' : '滑动预选 · 再点一次抽取';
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
    count.textContent = (used.size + 1) + ' / ' + total;
    confirm.disabled = i < 0;
    confirm.textContent = (en?'Draw':'确认抽取') + (i < 0 ? '' : ' · ' + String(i+1).padStart(2,'0'));
    if(i >= 0) arc.setAttribute('aria-valuenow', i+1);
    else arc.removeAttribute('aria-valuenow');
  }
  function layout() {
    const w = arc.clientWidth, h = arc.clientHeight;
    const width = Math.min(h * .34, w * .135);
    const bend = Math.min(h * .26, w * .12);
    left = width * .99;
    step = (w - 2 * left) / 77;
    arc.style.setProperty('--cw',width+'px');
    cards.forEach((card,i) => {
      const u = i / 38.5 - 1;
      card.style.left = (left + i*step)+'px';
      card.style.top = (h*.43 + bend*u*u)+'px';
      card.style.setProperty('--angle', Math.atan(4*bend*u/(77*step))+'rad');
    });
  }
  function pick() {
    if(hot < 0 || used.has(hot)) return;
    const index = hot;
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
  }
  function target(e) {
    const rect = arc.getBoundingClientRect();
    const x = rect.width < rect.height ? e.clientY-rect.top : e.clientX-rect.left;
    const i = Math.min(77, Math.max(0, Math.round((x-left)/step)));
    if(!used.has(i) && hot !== i) focus(i);
    return i;
  }
  arc.onpointerleave = e => {
    if(e.pointerType === 'mouse' && !press) focus(-1);
  };
  arc.onpointerdown = e => {
    if(!e.isPrimary || e.button !== 0) return;
    arc.setPointerCapture(e.pointerId);
    const before = hot;
    if(used.has(target(e))) return;
    press = {x:e.clientX, y:e.clientY, again:e.pointerType === 'mouse' || before===hot};
  };
  arc.onpointermove = e => {
    if(!press && e.pointerType === 'mouse') {
      if(used.has(target(e))) focus(-1);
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
  dialog.showModal();
  focus(-1);
  layout();
  observer.observe(arc);
}
