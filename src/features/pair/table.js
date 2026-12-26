import { tr } from '../../core/i18n.js';
import { createDrawTable, showSpread } from '../tarot/draw-table.js';
import { positions, pairPlan, layoutFor } from './catalog.js';

function createPairTable(root, plan, joining) {
  const state = { plan:layoutFor(plan), duet:pairPlan(plan), spread: positions(plan).length, selected: [], session: null, revealed: false };
  root.innerHTML = `<p class="sub drawSub"></p>
    <b class="spreadName"></b>
    <div class="deck"></div>
    <div class="roundTools"><button class="shuffle primary"></button><button class="reset ghost"></button></div>
    <div class="status" aria-live="polite"></div>
    <div class="actions"><button class="reveal primary hidden" data-action="submit"></button></div>`;
  function createSession() {
    state.session = { plan:state.plan };
    state.selected = [];
  }
  function begin() {
    if (table.mixing) return;
    createSession();
    table.shuffle();
  }
  const table = createDrawTable(root, state, {
    begin, createSession,
    initialHint: () => tr('各自独立抽牌，配对后一起揭晓。|Draw independently. Reveal only when paired.'),
    readyHint: () => tr(joining ? '点牌放回，或确认并揭晓。|Return a card or confirm to reveal.' : '点牌放回，或确认封牌并邀请。|Return a card or confirm to invite.'),
  });
  root.querySelector('.shuffle').onclick = begin;
  root.querySelector('.reset').onclick = () => {
    state.session = null;
    state.selected = [];
    table.cancel();
    table.renderDeck();
  };
  return {
    state, destroy: table.destroy,
    mount(target) {
      if (target !== root) target.replaceWith(root);
      root.querySelector('.shuffle').textContent = tr('重新洗牌|Shuffle');
      root.querySelector('.reset').textContent = tr('放回全部|Return all');
      root.querySelector('.reveal').textContent = tr(joining ? '确认并揭晓|Confirm & reveal' : '确认并生成邀请|Confirm & invite');
      table.renderDeck();
    },
  };
}

export function releaseTables(s) {
  s?.table?.destroy();
  s?.spreads?.forEach(disconnect => disconnect());
}

export function mountTables(root, s, plan, result) {
  s.spreads?.forEach(disconnect => disconnect());
  const draw = root.querySelector('.tabletop');
  if (draw) {
    s.table ??= createPairTable(draw, plan, !!s.id);
    s.table.mount(draw);
    return;
  }
  s.table?.destroy();
  s.table = null;
  s.spreads = Array.from(root.querySelectorAll('[data-hand]'), el =>
    showSpread(el, layoutFor(plan), result?.[el.dataset.hand], s.lastReveal !== result?.id, pairPlan(plan)));
  s.lastReveal = result?.id;}
