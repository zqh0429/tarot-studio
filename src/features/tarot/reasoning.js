import { esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { cards } from './catalog.js';
import { position } from './rules.js';

const Reasoning = (() => {
  let db = null;
  async function load(renderResults) {
    try {
      const r = await fetch('./data/themes.json', { credentials: 'omit' });
      if (!r.ok) throw Error();
      db = await r.json();
      if (state.revealed && state.session) {
        capture();
        renderResults();
      }
    } catch {
      console.warn('Optional theme tags unavailable');
    }
  }
  const suit = (p) =>
    p.id < 22
      ? 'major'
      : ['action', 'relationships', 'mind', 'resources'][Math.floor((p.id - 22) / 14)];
  const title = (k) => db?.themeNames?.[lang]?.[k] || k;
  function questionTopics(r) {
    const q = r.question || '';
    const hits = [];
    const rules = [
      ['relationships', /感情|恋爱|复合|喜欢|伴侣|暧昧|分手|朋友|友情|love|partner|relationship/i],
      ['resources', /工作|事业|实习|求职|收入|财富|工资|career|job|money/i],
      ['mind', /学习|学业|考试|考研|沟通|决定|选择|study|exam|choice/i],
      ['growth', /焦虑|情绪|成长|内耗|压力|自我|anxiety|growth|emotion/i],
    ];
    for (const [k, re] of rules) if (re.test(q)) hits.push(k);
    return [...new Set(hits)];
  }
  function score(r) {
    if (!db) return null;
    const topics = questionTopics(r),
      cards = r.picks.map((p) => db.cards[p.id]),
      result = [];
    for (const [body, a] of Object.entries(db.astrology)) {
      let total = 0,
        matched = [];
      for (const card of cards) {
        for (const [theme, w] of Object.entries(card.themes)) {
          const aw = a.themes.includes(theme) ? 1 : 0;
          total += w * aw;
          if (aw && w >= 0.55) matched.push({ theme, card: pName(card.id), value: w });
        }
      }
      if (topics.some((t) => a.themes.includes(t))) total += 1.2;
      if (total > 0)
        result.push({
          body,
          total,
          matched,
          topics,
          reason: topics.length ? '问题主题与星体主题相交' : '牌面主题相交',
        });
    }
    return result.sort((a, b) => b.total - a.total).slice(0, 3);
  }
  function pName(id) {
    return cards[id]?.[lang] || cards[id]?.en || String(id);
  }
  function relation(r) {
    if (!db || r.picks.length < 2) return null;
    const top = score(r),
      topic = questionTopics(r),
      major = r.picks.filter((p) => p.id < 22).length,
      suits = { action: 0, relationships: 0, mind: 0, resources: 0 };
    r.picks.forEach((p) => {
      const s = suit(p);
      if (suits[s] != null) suits[s]++;
    });
    const emphasis = Object.entries(suits)
      .sort((a, b) => b[1] - a[1])
      .filter((x) => x[1] > 0);
    const zh = lang === 'zh',
      line = zh
        ? '这是一组可观察的主题联系，不是对性格或结果的确定判断。'
        : 'These are observable thematic links, not fixed claims about personality or outcomes.';
    return {
      topic,
      top,
      major,
      emphasis,
      line,
      summary: topic.length
        ? `${title(topic[0])} · ${topic.map(title).join(' / ')}`
        : '牌面主题 · Tarot themes',
    };
  }
  function capture() {
    if (!state.session || !db) return;
    const r = getReading(),
      rel = relation(r);
    state.session.reasoning = rel
      ? { version: db.version, zh: build(r, rel, 'zh'), en: build(r, rel, 'en') }
      : null;
  }
  function build(r, rel, l) {
    const w = (v) => v?.[l] || v,
      th = rel.topic.map(title).join(' / '),
      cardsText = r.picks
        .map(
          (p, i) =>
            `${i + 1} · ${position(r, i)} · ${cards[p.id][l]}${p.rev ? ' · ' + (l === 'zh' ? '逆位' : 'reversed') : ''}`,
        )
        .join(' → ');
    const top = (rel.top || [])
      .slice(0, 2)
      .map(
        (x) =>
          `${x.body} · ${x.matched
            .slice(0, 2)
            .map((m) => m.theme)
            .join(', ')}`,
      )
      .join(' / ');
    const suits = rel.emphasis
      .slice(0, 2)
      .map(([k, n]) => `${title(k)} × ${n}`)
      .join(' / ');
    return {
      headline: th,
      opening:
        l === 'zh'
          ? `这次牌阵反复出现「${th}」主题。${cardsText}`
          : `This spread repeats ${th}. ${cardsText}`,
      evidence:
        l === 'zh'
          ? `优先参考：${top || '当前没有足够的直接星盘主题交集'}。牌组重心：${suits || '分布较平均'}。`
          : `Priority lenses: ${top || 'No direct chart-theme overlap'}. Spread emphasis: ${suits || 'fairly balanced'}.`,
      action:
        l === 'zh'
          ? '把这个主题转成一个可观察的小行动，并在之后复盘。'
          : 'Turn the theme into one observable small action and review it later.',
      disclaimer: w(db.disclaimer),
    };
  }
  function render(r) {
    const m = r.reasoning?.[lang];
    if (!m) return '';
    return `<section class="reasoning"><div class="step">✧ ${tr('深层联合推理 · 本地版|Resonance reasoning · local')}</div><h3>${esc(m.headline)}</h3><p>${esc(m.opening)}</p><div class="reasoningEvidence"><b>${tr('为什么这样联系|Why this link')}</b><p>${esc(m.evidence)}</p></div><p class="reasoningAction">✦ ${esc(m.action)}</p><p class="fine">${esc(m.disclaimer)}</p></section>`;
  }
  function clip(r) {
    const m = r.reasoning?.[lang];
    return m ? [m.headline, m.opening, m.evidence, m.action].join('\n') : '';
  }
  return { load, capture, render, clip, relation };
})();

export { Reasoning };
