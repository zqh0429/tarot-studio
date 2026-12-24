import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { Cosmos } from '../astrology/cosmos.js';
import { cards, citation, keywords, name, noteBlock } from './catalog.js';
import { portrait } from './decks.js';
import { Weave } from './interactions.js';
import { Reasoning } from './reasoning.js';
import { keyOf, orientation, position, titleOf, verdict } from './rules.js';
import { categories, prompts } from './spreads.js';

import { showShare } from './share.js';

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
  set('shareSpread',tr('✦ 分享牌阵|✦ Share spread'));
  $('shareSpread').onclick=()=>showShare(r,synthesis(r));
  set('resultsTitle', titleOf(r) + ' · ' + t().results);
  const joint = !!r.cosmic, ai = t().ai;
  set('aiNotice', r.ai ? tr('可随时重看本次结果，不会再次请求模型。|Reopen this reading without a new request.') : joint ? ai.jointNotice : ai.notice);
  set('aiRead', r.ai ? tr('查看 AI 解读|View AI reading') : ai.read);
  set('aiSettings', ai.settings);
  $('results').classList.remove('hidden');
  const chart = r.cosmic?.[lang];
  const story = r.weave?.[lang]?.story;
  const overview = r.ai?.overview || story || synthesis(r);
  const compact = (value) => {
    const chars = Array.from(value);
    const limit = lang === 'zh' ? 155 : 350;
    return chars.length > limit ? chars.slice(0, limit).join('') + '…' : value;
  };
  const advice = r.ai?.advice || r.ai?.action || chart?.sections?.at(-1)?.[0] || t().actions[r.topic];
  const focus = r.ai?.conclusion || r.ai?.title || chart?.summary?.focus || r.weave?.[lang]?.focus;
  $('synthesis').innerHTML = `<h3>${tr('整体解读|Overall reading')}</h3>
    ${r.question ? `<p class="readingQuestion">${esc(r.question)}</p>` : ''}
    ${focus && focus !== overview ? `<strong>${esc(focus)}</strong>` : ''}
    <p>${esc(compact(overview))}</p><p>${esc(compact(advice))}</p>`;
  $('showNotes').hidden = !(r.cosmic || r.weave || r.reasoning);
  set('showNotes', tr('查看联读依据|Reading notes'));
  set('prompt', t().settings.copyPrompt);
  set('save', state.saved ? t().saved : t().save);
  $('save').disabled = state.saved;
}
const notesDialog = $('spreadNotes');
$('showNotes').onclick = () => {
  const r = getReading();
  set('spreadNotesTitle', $('showNotes').textContent);
  $('closeNotes').setAttribute('aria-label', t().ai.close);
  $('spreadNotesBody').innerHTML = Cosmos.reflection(r) + Weave.render(r) + Reasoning.render(r);
  $('spreadNotesBody').scrollTop = 0;
  notesDialog.showModal();
};
$('closeNotes').onclick = () => notesDialog.close();
notesDialog.onclick = (event) => { if (event.target === notesDialog) notesDialog.close(); };
notesDialog.onclose = () => $('spreadNotesBody').replaceChildren();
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
