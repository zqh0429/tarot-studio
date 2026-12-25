import { $, esc } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';
import { get, put } from '../../core/storage.js';
import { cards, name } from './catalog.js';

// Artwork is independent of the spread and never changes a reading.
const decks = [
  {
    id: 'classic',
    title: '经典韦特|Classic Waite',
    scene: '日常指引 · 初次读牌|Daily guidance · Getting started',
    sample: 19,
    offset: 0,
  },
  {
    id: 'midnight',
    title: '午夜秘境|Midnight',
    scene: '情感探索 · 夜间独处|Relationships · Quiet reflection',
    sample: 18,
    offset: 0,
  },
  {
    id: 'marseille',
    title: '古典马赛|Marseille',
    scene: '象征研究 · 古典图像|Symbolism · Historical art',
    sample: 1,
    offset: 78,
  },
];
let deckStyle = decks.find((d) => d.id === get('deckStyle', 'classic')) || decks[0];
let stylesRenderedKey = '';
const prewarmed = new Set();
function prewarmCard(id) {
  if (!Number.isInteger(id)) return;
  const src = `art/thumb/${deckStyle.offset + id}.webp`;
  if (prewarmed.has(src)) return;
  prewarmed.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
}
function faceArt(p, full = false, style = deckStyle, sample = false) {
  const c = cards[p.id];
  const path = sample ? 'art/sample-' : full ? 'art/' : 'art/thumb/';
  const dims = sample ? 'width="70" height="122" ' : full ? 'width="900" height="1510" ' : 'width="240" height="403" ';
  return `<img ${dims}${sample ? 'loading="lazy" fetchpriority="low" ' : ''}decoding="async" class="faceArt ${style.id} ${p.rev ? 'inverted' : ''}" data-card="${p.id}" src="${path}${style.offset + p.id}.webp" alt="${esc(name(c))}">`;
}
function portrait(p) {
  return `<button class="portrait" type="button" aria-label="${esc(tr('放大|Enlarge') + ' ' + name(cards[p.id]))}">${faceArt(p)}</button>`;
}
function drawStyles() {
  if (!cards.length) return;
  document.body.dataset.deck = deckStyle.id;
  const key = `${tr('zh|en')}/${deckStyle.id}`;
  if (stylesRenderedKey === key) return;
  stylesRenderedKey = key;
  $('styles').innerHTML = decks
    .map(
      (d) =>
        `<button type="button" data-style="${d.id}" aria-pressed="${d === deckStyle}">${faceArt({ id: d.sample }, false, d, true)}<span><b>${tr(d.title)}</b><small>${tr(d.scene)}</small></span></button>`,
    )
    .join('');
  $('styleNote').textContent =
    tr(
      '三套免费牌面 · 切换不影响抽牌和解读|Three free styles · Changing artwork keeps your reading',
    ) +
    (deckStyle.id === 'marseille'
      ? tr(' · 牌义沿用韦特体系| · Waite meanings')
      : deckStyle.id === 'midnight'
        ? tr(' · 韦特原画调色| · Recolored Waite artwork')
        : '');
}
$('styles').onclick = (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  deckStyle = decks.find((d) => d.id === button.dataset.style);
  put('deckStyle', deckStyle.id);
  drawStyles();
  document.querySelectorAll('img.faceArt[data-card]:not(#styles img)').forEach((img) => {
    img.src = (img.src.includes('/thumb/') ? 'art/thumb/' : 'art/') + (deckStyle.offset + Number(img.dataset.card)) + '.webp';
    img.classList.remove(...decks.map((d) => d.id));
    img.classList.add(deckStyle.id);
  });
  $('styles').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
};
document.addEventListener('click', (e) => {
  const button = e.target.closest('.portrait');
  if (!button) return;
  // Show the decoded thumbnail immediately, then swap in the full artwork.
  const preview = button.querySelector('img').cloneNode();
  preview.loading='eager';
  const img = preview.cloneNode();
  img.src = preview.src.replace('/thumb/', '/');
  $('largeArt').replaceChildren(preview);
  img.decode().then(()=>{
    if (preview.isConnected && $('artDialog').open) preview.replaceWith(img);
  }).catch(()=>{});
  $('artCaption').textContent = img.alt + ' · ' + tr(deckStyle.title) + ' ×';
  $('artDialog').showModal();
});
$('artDialog').onclick = () => $('artDialog').close();
$('artDialog').onclose = () => { if (!$('artDialog').open) $('largeArt').replaceChildren(); };

export { deckStyle, drawStyles, faceArt, portrait, prewarmCard };
