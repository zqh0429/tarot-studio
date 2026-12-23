import {mountFan} from './fan.js';
import {lang} from '../core/i18n.js';
let cleanup;
import { $, esc, set } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { rand } from '../core/random.js';
import { get, put } from '../core/storage.js';
import { cards } from './tarot/catalog.js';
import { cardHTML } from './tarot/results.js';

function dateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function renderDaily() {
  const k = dateKey(),
    data = get('daily', null),
    p = data?.date === k ? data.card : null;
  cleanup?.();
  const host=$('dailyFan');
  host.hidden=!!p;
  $('dailyView').classList.toggle('picking',!p);
  if(!p) cleanup=mountFan(host,lang==='en',card=>{
    if(get('daily',null)?.date!==dateKey())put('daily',{date:dateKey(),card:{id:card.id,rev:card.rev}});
    renderDaily();
  });
  set('dailyDate', k);
  $('dailyResult').innerHTML = p
    ? cardHTML(p, 0, 1, true) +
      `<div class="synthesis"><h3>${t().theme}</h3><p>${esc(t().actions[0])}</p></div>`
    : '<div class="placeholder" aria-hidden="true">☽</div>';
  $('dailyDraw').disabled = !!p;
  set('dailyDraw', p ? t().dailyAgain : t().dailyDraw);
  set('dailyToast', t().dailyNote);
}
function dailyDraw() {
  const k = dateKey();
  if (get('daily', null)?.date === k) return;
  put('daily', { date: k, card: { id: rand(cards.length), rev: rand(2) === 1 } });
  renderDaily();
}

export { dailyDraw, renderDaily };
