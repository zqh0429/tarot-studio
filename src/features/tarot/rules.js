import { lang, t, tr } from '../../core/i18n.js';
import { rand } from '../../core/random.js';
import { state } from '../../core/state.js';
import { cards } from './catalog.js';
import { plans, prompts } from './spreads.js';

const keyOf = (r) => r.plan || (r.spread === 1 ? 'one' : 'three');
const titleOf = (r) => tr(plans[keyOf(r)][0]);
const position = (r, i) => tr(plans[keyOf(r)][3 + i]);
function pool(idKey = state.plan) {
  const ids = cards.map((c) => c.id);
  if (idKey === 'yn') return ids.filter((id) => id < 22 || [22, 36, 44, 50, 64].includes(id));
  return ['triangle', 'jung'].includes(idKey) ? ids.slice(0, 22) : ids;
}
function verdict(id) {
  return verdictIn(id, lang);
}
function verdictIn(id, l) {
  const tr = (s) => s.split('|')[l === 'zh' ? 0 : 1];
  if ([22, 36, 50, 64].includes(id))
    return tr('暂缓判断 · 先调整行动或等待时机。|Wait · Reconsider your approach or timing.');
  if ([0, 1, 3, 4, 7, 11, 17, 19, 21, 44].includes(id))
    return tr('是 · 牌面倾向肯定。|Yes · The card leans positive.');
  if ([8, 9, 12, 13, 14, 15, 16].includes(id))
    return tr('否 · 牌面倾向否定。|No · The card leans negative.');
  return tr(
    '未定 · 两种方向皆有可能，结合直觉与实际情况判断。|Open · Either way is possible. Consider your intuition and circumstances.',
  );
}
function hint(id, i) {
  if (id === 'yn')
    return tr(
      '圣杯九为是，王牌提示暂缓判断，大牌依牌面分为是、否或未定。|Nine of Cups means yes. Aces suggest waiting. Majors give yes, no or open.',
    );
  return prompts[id] ? tr(prompts[id][i]) : id === 'one' ? t().singleText : t().posText[i];
}
function shuffled() {
  let a = pool();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function orientation(p) {
  return p.rev === null ? '' : ` (${p.rev ? t().reversed : t().upright})`;
}

export { hint, keyOf, orientation, pool, position, shuffled, titleOf, verdict, verdictIn };
