import { esc } from '../../core/dom.js';
import { lang, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { cards } from './catalog.js';
import { keyOf } from './rules.js';
import { plans } from './spreads.js';

// Only connect positions marked by the spread. A repeated card number is a motif, not another vote.
const Weave = (() => {
  let rules;
  async function load(renderResults) {
    try {
      const response = await fetch('./data/interactions.json', { credentials: 'omit' });
      if (!response.ok) throw Error();
      const db = await response.json();
      for (const [id, plan] of Object.entries(plans)) {
        const count = plan[2].length;
        if (count === 1) continue;
        const slots = new Set(db.spreads[id].links.flatMap((link) => link.slots));
        if (slots.size !== count || Math.min(...slots) !== 1 || Math.max(...slots) !== count)
          throw Error(id);
      }
      rules = db;
      if (state.revealed && state.session && !state.saved) {
        capture();
        renderResults();
      }
    } catch {
      console.warn('Optional spread links unavailable');
    }
  }
  const suit = (p) => (p.id < 22 ? null : rules.suits[Math.floor((p.id - 22) / 14)]);
  const rank = (p) => (p.id < 22 ? null : ((p.id - 22) % 14) + 1);
  function pair(a, b, l) {
    const w = (s) => s.split('|')[l === 'zh' ? 0 : 1];
    const special = rules.pairs.find((x) => x.ids.includes(a.id) && x.ids.includes(b.id));
    const el = rules.elements[[suit(a), suit(b)].sort().join('+')];
    let title, prompt;
    if (special && !a.rev && !b.rev) {
      title = special.title[l];
      prompt = special.prompt[l];
    } else if (rank(a) && rank(a) === rank(b) && rank(a) <= 10) {
      title = w('同点数|Same rank') + ' · ' + rank(a);
      prompt = w(
        '同一点数落在不同花色。两处需求能用同一种办法处理吗？|The rank repeats in two suits. Would one approach work for both needs?',
      );
    } else if (el) {
      title = el.title[l];
      prompt = el.prompt[l];
    } else if (!suit(a) && !suit(b)) {
      title = w('两张大牌|Two major themes');
      prompt = w(
        '这两个主题可以同时成立吗？如果必须取舍，哪一个更符合你现在的价值观？|Can these themes coexist? If not, which better fits your values today?',
      );
    } else {
      title = w('主题与日常|Theme and practice');
      const major = suit(a) ? b : a,
        minor = suit(a) ? a : b;
      prompt =
        l === 'zh'
          ? `把${cards[major.id].zh}提示的「${key(major, l)}」放到${cards[minor.id].zh}的具体情境里，你会改变什么做法？`
          : `How would “${key(major, l)}” in ${cards[major.id].en} change your approach to ${cards[minor.id].en}?`;
    }
    if (a.rev !== b.rev)
      prompt +=
        ' ' +
        w(
          '一正一逆：哪一处可以借力，哪一处需要调整？|One reversed: what supports you, and what needs adjustment?',
        );
    else if (a.rev)
      prompt +=
        ' ' +
        w(
          '两张逆位：先找能够松动的一环，不等于双重否定。|Two reversals: look for flexibility rather than a double negative.',
        );
    return { title, prompt };
  }
  const key = (p, l) =>
    cards[p.id][l === 'zh' ? (p.rev ? 'zrev' : 'zup') : p.rev ? 'rev' : 'up'].split(/[、,，]/)[0];
  function analyse(r, l) {
    if (!rules || r.picks.length < 2) return null;
    const id = keyOf(r),
      spread = rules.spreads[id];
    if (!spread) return null;
    const zh = l === 'zh',
      w = (s) => s.split('|')[zh ? 0 : 1],
      ps = r.picks;
    const desc = (n) => {
      const p = ps[n - 1];
      return `${n} · ${w(plans[id][n + 2])} · ${cards[p.id][l]}${p.rev ? w('（逆）| (rev.)') : ''}`;
    };
    const brief = (n) =>
      zh
        ? `${w(plans[id][n + 2])}「${key(ps[n - 1], l)}」`
        : `${w(plans[id][n + 2])}: ${key(ps[n - 1], l)}`;
    const lines = spread.links.map(({ kind, slots }) => {
      const arrow = kind === 'flow' ? ' → ' : ' ↔ ';
      const links = slots.slice(1).map((n, i) => pair(ps[slots[i] - 1], ps[n - 1], l));
      return { path: slots.map(desc).join(arrow), idea: slots.map(brief).join(arrow), links };
    });
    const majors = ps.filter((p) => !suit(p)).length,
      notes = [];
    if (majors >= 2 && majors * 2 >= ps.length)
      notes.push(
        zh
          ? `${majors} 张大牌：先看反复出现的价值取向，再选一个日常行动。`
          : `${majors} majors: identify the values at stake before choosing an action.`,
      );
    rules.suits.forEach((s, i) => {
      const n = ps.filter((p) => suit(p) === s).length;
      if (n >= 2 && n * 2 >= ps.length)
        notes.push(
          `${w(['权杖|Wands', '圣杯|Cups', '宝剑|Swords', '星币|Pentacles'][i])} × ${n} · ${rules.elements[s + '+' + s].prompt[l]}`,
        );
    });
    const nums = ps.map(rank).filter((n) => n && n <= 10),
      repeated = [...new Set(nums.filter((n, i) => nums.indexOf(n) !== i))];
    if (repeated.length)
      notes.push(w('跨花色重复点数|Repeated ranks') + ' · ' + repeated.join(' / '));
    const hero = lines[0];
    const [a, b, c] = ps.map((p) => key(p, l));
    const narratives = {
      three: zh
        ? `面对「${a}」，需要留意「${b}」如何限制了选择。建议位的「${c}」提供了另一个切入点。`
        : `With ${a} in view, consider how ${b} limits your options. The advice draws attention to ${c}.`,
      time: zh
        ? `从过去的「${a}」到现在的「${b}」，哪些条件已经改变？把「${c}」当成一种可能，而非定局。`
        : `What changed between ${a} and ${b}? Treat ${c} as a possibility rather than a fixed outcome.`,
      choice: zh
        ? `以「${a}」为起点，A 从「${b}」走向「${key(ps[3] || ps[0], l)}」，B 从「${c}」走向「${key(ps[4] || ps[0], l)}」。哪种代价更能承受？`
        : `Starting from ${a}, compare A (${b} to ${key(ps[3] || ps[0], l)}) with B (${c} to ${key(ps[4] || ps[0], l)}). Which trade-off can you accept?`,
      repair: zh
        ? `把「${a}」与「${b}」当作两种待核实的视角。以修复位的「${key(ps[10] || ps[0], l)}」为线索，约定一件双方愿意尝试的事。`
        : `Treat ${a} and ${b} as perspectives to verify. Use ${key(ps[10] || ps[0], l)} to suggest one repair step both people agree to.`,
    };
    const story = [narratives[id], ...new Set(hero.links.map((x) => x.prompt))]
      .filter(Boolean)
      .join(' ');
    return { focus: spread.focus[l], lines, notes, story, source: rules.origin[l] };
  }
  function capture() {
    if (!state.session || !rules || state.session.weave || state.selected.length < 2) return;
    const r = getReading();
    state.session.weave = { version: rules.version, zh: analyse(r, 'zh'), en: analyse(r, 'en') };
  }
  function render(r) {
    const m = r.weave?.[lang];
    if (!m) return '';
    const { lines, notes, story, focus } = m;
    const route = (line, i) =>
      `<div class="weaveRoute"><b>${esc(line.path)}</b><p>${esc(line.idea)}</p>${line.links.map((x) => `<small>${esc(x.title)}</small>${i ? `<p>${esc(x.prompt)}</p>` : ''}`).join('')}</div>`;
    return `<section class="weave"><div class="step">✧ ${tr('牌与牌之间|Between the cards')}</div><h3>${esc(focus)}</h3>${route(lines[0], 0)}<p>${esc(story)}</p>
   ${
     lines.length > 1 || notes.length
       ? `<details><summary>${tr('其他关联与全局线索|More links & patterns')}</summary>${lines
           .slice(1)
           .map((v, i) => route(v, i + 1))
           .join('')}${notes.map((n) => `<p>◇ ${esc(n)}</p>`).join('')}</details>`
       : ''
   }<p class="fine">${esc(m.source)}</p></section>`;
  }
  function clip(r) {
    const m = r.weave?.[lang];
    return m
      ? [
          m.focus,
          m.story,
          ...m.lines.map(
            (v, i) =>
              v.path + ' — ' + v.links.map((x) => x.title + (i ? ': ' + x.prompt : '')).join(' '),
          ),
          ...m.notes,
          m.source,
        ].join('\n')
      : '';
  }
  return { load, capture, render, clip, analyse };
})();

export { Weave };
