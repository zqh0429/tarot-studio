const buttons = [...document.querySelectorAll('#palette button')];
function apply(tone) {
  const root = document.documentElement;
  root.dataset.tone = tone;
  const style = getComputedStyle(root);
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
