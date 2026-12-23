import { $, set } from '../../core/dom.js';
import { tr, t } from '../../core/i18n.js';
import { get, put } from '../../core/storage.js';
import { rand } from '../../core/random.js';
import { cards, name, keywords, citation } from './catalog.js';
import { faceArt } from './decks.js';
import { orientation } from './rules.js';

// Keep a quick draw independent from the user's spread and daily card.
let reading, queued = false;
export function quickFooter() {
  set('footer', !$('readView').classList.contains('hidden') && !$('quick').hidden
    ? tr('仅供娱乐与自我反思，不能替代专业意见。|For entertainment and reflection only. Not a substitute for professional advice.')
    : t().footer);
}
export function showAdvanced(open) {
  $('advanced').hidden = !open;
  $('quick').hidden = open;
  quickFooter();
}

export function renderQuick() {
  if (queued && cards.length) draw();
  quickFooter();
  const pick = reading?.picks[0];
  set('quickTitle', pick ? tr('你的牌|Your card') : tr('今天，牌里有什么？|What’s in the cards?'));
  set('quickHint', !queued ? tr('轻点牌背，抽一张牌|Tap the deck to draw a card') : tr('正在洗牌…|Shuffling…'));
  set('advancedLink', tr('进阶抽牌 · 选主题和牌阵  →|Advanced draw · Topics & spreads  →'));
  set('backQuick', tr('←  返回单张抽牌|←  Back to single card'));
  $('quickCard').disabled = !!pick || queued;
  $('quickHint').hidden = !!pick;
  $('quickInfo').hidden = !pick;
  $('quick').classList.toggle('flipped', !!pick);
  if (!pick) return;
  $('quickFace').innerHTML = faceArt(pick, true);
  set('quickName', name(cards[pick.id]) + orientation(pick));
  set('quickWords', keywords(pick));
  set('quickMeaning', citation(pick).body);
  set('quickAgain', tr('再抽一张|Draw again'));
  $('quickSave').disabled = get('journal', []).some(r => r.id === reading.id);
  set('quickSave', $('quickSave').disabled ? t().saved : t().save);
}

function draw() {
    queued = !cards.length;
    if (queued) return;
    reading = {
      id: 'quick-' + Date.now() + '-' + rand(100000), date: new Date().toISOString(),
      plan: 'one', spread: 1, topic: 0, question: '',
      picks: [{ id: rand(cards.length), rev: !!rand(2) }],
    };
}
export function initQuick() {
  $('quickCard').onclick = $('quickAgain').onclick = () => {
    draw();
    renderQuick();
  };
  $('quickSave').onclick = () => {
    if (!reading || $('quickSave').disabled) return;
    if (put('journal', [reading, ...get('journal', [])])) renderQuick();
    else set('quickSave', t().saveFail);
  };
  $('advancedLink').onclick = () => {
    showAdvanced(true);
    $('backQuick').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
  $('backQuick').onclick = () => {
    showAdvanced(false);
    renderQuick();
    $(reading ? 'quickAgain' : 'quickCard').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
}
