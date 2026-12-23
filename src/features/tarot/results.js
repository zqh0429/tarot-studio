import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, citation, keywords, name, noteBlock } from './catalog.js';
import { portrait } from './decks.js';
import { Weave } from './interactions.js';
import { Reasoning } from './reasoning.js';
import { ArcanaAI } from './reading-ai.js';
import { keyOf, orientation, position, titleOf, verdict } from './rules.js';
import { categories, prompts } from './spreads.js';

function cardHTML(p, i, n, daily = false, r = state.session) {
  const c = cards[p.id],
    key = daily ? 'daily' : keyOf(r);
  const pos = daily ? t().today : `${i + 1} · ${position(r, i)}`;
  const advice = daily
    ? t().dailyText
    : key === 'yn'
      ? verdict(p.id)
      : prompts[key]
        ? tr(prompts[key][i])
        : n === 1
          ? t().singleText
          : t().posText[i];
  const meaning =
    key === 'yn'
      ? ''
      : `<p><b>${lang === 'zh' ? '现代关键词' : 'Modern keywords'} · ${esc(keywords(p))}</b></p>${noteBlock(p)}`;
  return `<article class="resultcard">${portrait(p)}<div><div class="pos">${esc(pos)}</div><h3>${esc(name(c))}<span class="tag">${orientation(p)}</span></h3>${meaning}<p>${esc(advice)}</p></div></article>`;
}
function synthesis(r) {
  if (r.weave?.[lang]) return r.weave[lang].focus;

  if (r.plan === 'yn') return verdict(r.picks[0].id);
  if (categories[1].ids.includes(r.plan) || categories[2].ids.includes(r.plan)) {
    const last = r.picks.length - 1;
    const focus = { repair: 10, reunion: 9, voice: 7, after: 4, elements: 2 }[r.plan] ?? last;
    return `${position(r, 0)} · ${keywords(r.picks[0])} → ${position(r, focus)} · ${keywords(r.picks[focus])} — ${tr(prompts[r.plan][focus])}`;
  }
  if (prompts[r.plan])
    return r.picks.map((p, i) => position(r, i) + ' · ' + keywords(p)).join(' → ');
  let ks = r.picks.map(keywords);
  return (
    (ks.length === 1 ? t().synthOne : t().synthThree) +
    (lang === 'en' && ks.length === 1 ? ' ' : '') +
    ks.join(' → ') +
    (lang === 'en' ? '.' : '') +
    t().synthEnd
  );
}
function renderResults() {
  const r = getReading();
  set('resultsTitle', titleOf(r) + ' · ' + t().results);
  const raw = $('rawCards'),
    joint = !!r.cosmic;
  const ai = t().ai;
  const plain = !joint && !r.ai;
  if ($('results').classList.contains('hidden') || raw.classList.contains('plain') !== plain)
    raw.open = plain;
  raw.classList.toggle('plain', plain);
  raw.querySelector('summary').textContent =
    (r.ai ? ai.local : tr('逐张解读与牌阵总结|Card meanings & spread summary')) + ' · ' + r.picks.length;
  if (r.ai) raw.insertBefore($('jointReport'), $('resultgrid'));
  else raw.before($('jointReport'));
  set('aiNotice', r.ai ? tr('可随时重看本次结果，不会再次请求模型。|Reopen this reading without a new request.') : joint ? ai.jointNotice : ai.notice);
  set('aiRead', r.ai ? tr('查看 AI 解读|View AI reading') : ai.read);
  set('aiSettings', ai.settings);
  const expanded = [...$('jointReport').querySelectorAll('details')].map((d) => d.open);
  $('jointReport').innerHTML = Cosmos.reflection(r) + Weave.render(r) + Reasoning.render(r);
  if ($('results').classList.contains('hidden')) expanded.length = 0;
  $('jointReport')
    .querySelectorAll('details')
    .forEach((d, i) => (d.open = !!expanded[i]));
  $('results').classList.remove('hidden');
  $('resultgrid').innerHTML = r.picks
    .map((p, i) => cardHTML(p, i, r.picks.length, false, r))
    .join('');
  $('synthesis').innerHTML =
    `<h3>${t().theme}</h3>${r.question ? `<p>${esc(t().questionPrefix + r.question)}</p>` : ''}<p>${esc(synthesis(r))}</p><p>${esc(t().actions[r.topic])}</p>`;
  set('prompt', t().settings.copyPrompt);
  set('save', state.saved ? t().saved : t().save);
  $('save').disabled = state.saved;
}
$('prompt').onclick = () => copy(true);
async function copy(forGPT = false) {
  if (!state.revealed) return;
  const r = getReading();
  if (
    forGPT === true &&
    !confirm(
      tr(
        '将复制问题、牌阵、牌义和解读提示。若启用联读，还包括相关星座、宫位和行运文字，不含出生日期、时间、地点。仅复制到剪贴板，粘贴发送后才会交给外部服务。继续吗？|Copy your question, spread, meanings and prompt? Chart readings include selected signs, houses and transits but no birth date, time or place. Only pasting and sending shares this with an external service.',
      ),
    )
  )
    return;
  const s = [
    `ARCANA — ${titleOf(r)}`,
    r.question,
    ...r.picks.map((p, i) => {
      const label = `${i + 1} · ${position(r, i)}: ${name(cards[p.id])}${orientation(p)}`;
      if (r.plan === 'yn') return label + ' · ' + tr('不分正逆位|No orientation');
      return `${label} — ${keywords(p)} ${prompts[r.plan] ? tr(prompts[r.plan][i]) : ''}\n${citation(p).label} · ${citation(p).body}`;
    }),
    synthesis(r),
    t().actions[r.topic],
    Weave.clip(r),
    Reasoning.clip(r),
    Cosmos.clip(r),
  ]
    .filter(Boolean)
    .join('\n');
  try {
    const msg =
      forGPT === true
        ? [
            lang === 'zh'
              ? '区分现代与韦特两种读法，有差异时分开说明，不将传统牌义当作事实。请用中文结合问题、牌位与给出的牌面信息，解释每张牌与问题的联系，串联牌面，给出一个具体可行的反思问题。不要预测确定结果或臆测他人想法。'
              : 'Distinguish modern and historical readings and explain differences without treating them as facts. Interpret the supplied tarot keywords in context. Explain each position, connect the cards and suggest one practical reflection. Avoid predictions and mind-reading.',
            t().topics[r.topic],
            s,
          ].join('\n')
        : s;
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(msg);
    else {
      const a = document.createElement('textarea');
      a.value = msg;
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.append(a);
      a.select();
      const ok = document.execCommand('copy');
      a.remove();
      if (!ok) throw Error('copy');
    }
    set(
      'toast',
      forGPT === true
        ? lang === 'zh'
          ? '已复制，在 ChatGPT 中粘贴并发送即可。'
          : 'Paste the copied prompt into ChatGPT.'
        : t().copied,
    );
  } catch {
    set('toast', t().copyFail);
  }
}

export { cardHTML, copy, renderResults, synthesis };
