import { $, esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { cards, name } from './catalog.js';

function faceArt(p, full = false) {
  const path = full ? 'art/' : 'art/thumb/';
  return `<img class="faceArt classic ${p.rev ? 'inverted' : ''}" data-card="${p.id}" src="${path}${p.id}.webp" alt="${esc(name(cards[p.id]))}">`;
}
function portrait(p) {
  return `<button class="portrait" type="button" aria-label="${esc(tr('放大|Enlarge') + ' ' + name(cards[p.id]))}">${faceArt(p)}</button>`;
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('.portrait');
  if (!button) return;
  const img = button.querySelector('img').cloneNode();
  img.src = img.src.replace('/thumb/', '/');
  $('largeArt').replaceChildren(img);
  $('artCaption').textContent = img.alt + ' · ' + tr('经典韦特|Classic Waite') + ' ×';
  $('artDialog').showModal();
});
$('artDialog').onclick = () => $('artDialog').close();

export { faceArt, portrait };
