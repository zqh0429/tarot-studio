function engraving(style){
let canvas=document.createElement('canvas');const scale=matchMedia('(max-width:720px)').matches?2:3;
canvas.width=180*scale;canvas.height=310*scale;let g=canvas.getContext('2d');g.scale(scale,scale);g.fillStyle=style.getPropertyValue('--foil').trim();g.fillRect(0,0,180,310);g.fillStyle=style.getPropertyValue('--back-ink').trim();g.fillRect(3,3,174,304);g.strokeStyle=style.getPropertyValue('--foil').trim();g.lineWidth=.36;
for(let n of [5,8,12,14])g.strokeRect(n,n,180-2*n,310-2*n);
g.translate(90,155);function path(fn,num=300){g.beginPath();for(let j=0;j<=num;j++){let t=j/num*Math.PI*2;g.lineTo(...fn(t))}g.stroke()}
for(let m=0;m<2;m++){g.rotate(Math.PI);for(let s of [-1,1]){g.save();g.scale(s,1);for(let n=0;n<9;n++){g.beginPath();g.moveTo(0,-136+n*.6);g.bezierCurveTo(104-n*2,-155,29+n*3,-55,72-n*.58,0);g.stroke()}for(let j=0;j<12;j++){g.save();g.translate(67-j*.57,-132+j*8);g.rotate(-.65);g.beginPath();g.ellipse(0,0,1.8,6,0,0,7);g.stroke();g.restore()}g.restore()}}
for(let n=0;n<13;n++)path(t=>{let r=48+n*1.35+5*Math.cos(22*t+n*.09);return [r*Math.cos(t),r*Math.sin(t)*1.68]});
for(let n=0;n<16;n++)path(t=>{let r=21+n*.95+6*Math.cos(12*t+n*.08);return [r*Math.cos(t),r*Math.sin(t)*1.7]});
for(let n=0;n<3;n++)path(t=>[(11+n)*Math.cos(t),(19+n)*Math.sin(t)]);
g.fillStyle=style.getPropertyValue('--foil').trim();for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.beginPath();g.ellipse(0,5,1.2,5,0,0,7);g.fill()}return canvas}

let currentArt, generation=0;

const buttons = [...document.querySelectorAll('#palette button')];
function apply(tone) {
  const root = document.documentElement;
  root.dataset.tone = tone;
  const style = getComputedStyle(root);
  // Keep the shared CSS variable short. Huge inline PNGs were reparsed on every card update.
  const version=++generation;
  engraving(style).toBlob(blob=>{
    if (!blob || version!==generation) return;
    const previous=currentArt;
    currentArt=URL.createObjectURL(blob);
    root.style.setProperty('--back-art', 'url("' + currentArt + '")');
    if(previous) URL.revokeObjectURL(previous);
  });
  document.querySelector('meta[name="theme-color"]').content = style.getPropertyValue('--bg').trim();
  for (const button of buttons)
    button.setAttribute('aria-pressed', String(button.dataset.tone === tone));
}

export function labelPalette(zh) {
  document.querySelector('#palette').ariaLabel = zh ? '界面主题' : 'Theme';
  const names = zh ? ['蔷薇粉', '月光蓝', '琥珀米'] : ['Rose', 'Moonlight blue', 'Amber sand'];
  buttons.forEach((button, i) => button.title = button.ariaLabel = names[i]);
}

let initial;
try { initial = localStorage.getItem('arcana.palette'); } catch {}
apply(buttons.some(b => b.dataset.tone === initial) ? initial : 'rose');
for (const button of buttons) button.onclick = () => {
  apply(button.dataset.tone);
  try { localStorage.setItem('arcana.palette', button.dataset.tone); } catch {}
};
