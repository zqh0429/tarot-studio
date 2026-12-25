import { $, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { state } from '../../core/state.js';
import { CosmosBridge as Cosmos } from '../astrology/bridge.js';
import { cards } from './catalog.js';
import { pool } from './rules.js';
import { plans, themes } from './spreads.js';

function renderPlan({ selectPlan, confirmRestart, restartWith }) {
  const box = $('spreadOpts'),
    menu = document.createElement('select');
  set('spreadLabel', t().library.select);
  set('browse', t().library.browse + ' ↗');
  $('browse').disabled = !cards.length;
  menu.setAttribute('aria-labelledby', 'spreadLabel');
  menu.disabled = false;
  for (const id of themes[state.topic]) {
    const [label, , points] = plans[id];
    menu.add(new Option(`${tr(label)} · ${points.length}`, id));
  }
  menu.value = state.plan;
  menu.onchange = () => {
    if (menu.value === state.plan) return;
    if (state.session) {
      if (
        confirmRestart(
          tr('更换牌阵将重新开始本次抽牌，是否继续？|Changing the spread will start a new draw. Continue?'),
        )
      ) {
        restartWith({ plan: menu.value });
      } else {
        menu.value = state.plan;
      }
      return;
    }
    selectPlan(menu.value);
    box.firstChild.focus();
  };
  const info = document.createElement('div');
  info.id = 'plan';
  info.innerHTML = `${diagramFor(state.plan)}<span><b>${lang === 'zh' ? `从 ${pool().length} 张中取 ${state.spread} 张` : `${state.spread} of ${pool().length} cards`}</b>${tr(plans[state.plan][1])}</span>`;
  box.replaceChildren(menu, info);
}
function renderControls(handlers) {
  const { selectPlan, confirmRestart, restartWith } = handlers;
  $('topics').replaceChildren();
  t().topics.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'chip' + (state.topic === i ? ' active' : '');
    b.textContent = s;
    b.disabled = false;
    b.setAttribute('aria-pressed', String(state.topic === i));
    b.onclick = () => {
      if (i === state.topic) return;
      if (state.session) {
        if (
          confirmRestart(
            tr('更换主题将重新开始本次抽牌，是否继续？|Changing the topic will start a new draw. Continue?'),
          )
        ) {
          restartWith({ topic: i, plan: themes[i][0] });
        }
        return;
      }
      state.topic = i;
      selectPlan(themes[i][0]);
    };
    $('topics').append(b);
  });
  renderPlan(handlers);
  Cosmos.tools();
  $('question').disabled = false;
  $('shuffle').disabled = !cards.length;
  $('shuffle').title = '';
  set('shuffle', tr('重新洗牌|Shuffle again'));
}
function diagramFor(id) {
  const points = plans[id][2],
    height = 36 + Math.max(...points.map((p) => p[1])) * 32;
  const tiles = points
    .map(([x, y, angle = 0], i) => {
      const crossed = points.some(([a, b], k) => k !== i && a === x && b === y);
      const offset = crossed ? (angle ? 6 : -6) : 0;
      return `<g transform="translate(${48 + x * 32 + offset},${18 + y * 32 + offset})"><g transform="rotate(${angle})"><rect x="-7.5" y="-12" width="15" height="24" rx="2.3" fill="#332341" stroke="#dfbb8a" stroke-width=".8"/><path d="M-3 -9h6M-3 9h6" stroke="#bf926a" stroke-width=".65"/></g><text x="${crossed && !angle ? -1 : 0}" y="${crossed && !angle ? 0 : 3}" text-anchor="middle" font-family="Georgia,serif" fill="#fff1cc" font-size="9">${i + 1}</text></g>`;
    })
    .join('');
  return `<svg aria-hidden="true" viewBox="0 0 96 ${height}">${tiles}</svg>`;
}

export { diagramFor, renderControls };
