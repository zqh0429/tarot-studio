import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { CosmosBridge as Cosmos } from '../astrology/bridge.js';
import { cards, keywords, name, noteBlock } from './catalog.js';
import { portrait } from './decks.js';
import { Weave } from './interactions.js';
import { Reasoning } from './reasoning.js';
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
  $('afterReading').querySelector('[data-desk="pairNav"]').textContent=tr('✦ 邀朋友测默契 ↗|Invite a friend ↗');
  const letterLink=$('afterReading').querySelector('[data-desk="letterNav"]');
  letterLink.hidden=!state.saved;
  letterLink.textContent=tr('阅读星月来信 ↗|Open letter ↗');
  $('afterReading').querySelector('[data-desk="albumNav"]').textContent=tr('查看已点亮的图鉴 ↗|View collection ↗');
  set('shareSpread', tr('✦ 分享牌阵|✦ Share spread'));
  $('shareSpread').onclick = async () => {
    const button = $('shareSpread'), session = state.session;
    const report = $('readingDialog').open;
    if (button.hasAttribute('aria-busy')) return;
    button.setAttribute('aria-busy', 'true');
    try {
      const { showShare } = await import('./share.js');
      if (state.view !== 'read' || session !== state.session || report !== $('readingDialog').open) return;
      const reading = getReading();
      showShare(reading, synthesis(reading));
    } catch {
      if (session === state.session) set('toast', tr('分享加载失败，请重试。|Unable to load sharing. Please retry.'));
    } finally {
      button.removeAttribute('aria-busy');
    }
  };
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
  const chartInvite =
    !r.cosmic && Cosmos.hasChart()
      ? `<div class="chartAttachBar"><span>☽ ${tr('档案中已有本命星盘，可随时加入本次联读|Your natal chart is ready to combine with this spread')}</span><button type="button" class="ghost" data-attach-chart>${tr('开启星盘联读|Add natal chart')} +</button></div>`
      : '';
  $('synthesis').innerHTML = `<h3>${tr('整体解读|Overall reading')}</h3>
    ${r.question ? `<p class="readingQuestion">${esc(r.question)}</p>` : ''}
    ${focus && focus !== overview ? `<strong>${esc(focus)}</strong>` : ''}
    <p>${esc(compact(overview))}</p><p>${esc(compact(advice))}</p>
    ${Cosmos.spotlight(r)}${chartInvite}`;
  const openBtn = $('synthesis').querySelector('[data-open-notes]');
  if (openBtn) openBtn.onclick = openNotes;
  const attachBtn = $('synthesis').querySelector('[data-attach-chart]');
  if (attachBtn) {
    attachBtn.onclick = async () => {
      attachBtn.disabled = true;
      await Cosmos.attachToReading(true);
      if (state.session?.ai && state.session.ai.route !== 'tarot_and_natal_chart') {
        delete state.session.ai;
      }
      renderResults();
    };
  }
  $('showNotes').hidden = !(r.cosmic || r.weave || r.reasoning);
  set('showNotes', r.cosmic ? tr('星盘与牌阵依据|Chart & spread notes') : tr('查看联读依据|Reading notes'));
  set('save', state.saved ? t().saved : t().save);
  $('save').disabled = state.saved;
}
const notesDialog = $('spreadNotes');
function openNotes() {
  const r = getReading();
  set('spreadNotesTitle', $('showNotes').textContent);
  $('closeNotes').setAttribute('aria-label', t().ai.close);
  $('spreadNotesBody').innerHTML = Cosmos.reflection(r) + Weave.render(r) + Reasoning.render(r);
  $('spreadNotesBody').scrollTop = 0;
  notesDialog.showModal();
}
$('showNotes').onclick = openNotes;
$('closeNotes').onclick = () => notesDialog.close();
notesDialog.onclick = (event) => { if (event.target === notesDialog) notesDialog.close(); };
notesDialog.onclose = () => $('spreadNotesBody').replaceChildren();
export { cardHTML, renderResults, synthesis };
