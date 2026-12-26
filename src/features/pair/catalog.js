import { plans } from '../tarot/spreads.js';

export const spreads = ['resonance','stars','destiny','one', 'trade', 'three', 'time', 'triangle'];
// Legacy question IDs remain valid for outstanding invitations.
export const questions = {
  surprise: ['luck', 'one', '最近有什么好事值得我们一起期待？|What good thing can we look forward to together?'],
  lucky: ['luck', 'three', '我们能给彼此带来什么好运？|What good fortune could we bring each other?'],
  chance: ['luck', 'time', '接下来一个月，我们可以一起把握什么机会？|What opportunity could we pursue together in the coming month?'],
  needs: ['love', 'three', '我们各自最希望对方理解什么？|What do we each wish the other understood?'],
  pace: ['love', 'time', '我们的关系正在以怎样的节奏发展？|How is the pace of our relationship changing?'],
  closer: ['love', 'trade', '如果再靠近一步，我们各自会在意什么？|What matters to each of us if we grow closer?'],
  support: ['friends', 'one', '眼下我们可以怎样支持彼此？|How can we support each other right now?'],
  distance: ['friends', 'triangle', '我们之间的距离感从哪里来，又会如何变化？|Where does the distance between us come from, and how might it change?'],
  talk: ['friends', 'three', '最近的误会，我们可以从哪里开始谈？|Where can we start to clear up a misunderstanding?'],
  work: ['team', 'three', '这次合作最需要我们一起解决什么？|What do we most need to solve together?'],
  choice: ['team', 'trade', '面对这次选择，我们各自看重什么、担心什么？|What do we each value and worry about in this decision?'],
  progress: ['team', 'time', '这个计划走到现在，下一步该如何配合？|How can we work together on the next step of this plan?'],
};
// Use existing fan geometry, with separate meanings for paired draws.
const duet = {
  stars:['双星相遇 · 1 + 1|Twin stars · 1 + 1','一人一张，看看彼此带来的气息。|One card each for your first impressions.',plans.one[2],'此刻的我|My presence'],
  resonance:['灵魂共振 · 3 + 3|Resonance · 3 + 3','一人三张，听听彼此心里最在意的事。|Three cards each for what you need, express and hope for.',plans.three[2],'内在需求|Needs','相处表达|Expression','关系期待|Hopes'],
  destiny:['命运交织 · 4 + 4 + 1|Interwoven · 4 + 4 + 1','各抽四张，揭晓时再翻开一张共同牌。|Four each, plus a shared card at the reveal.',plans.self[2],'吸引|Attraction','距离|Space','信任|Trust','下一步|Next step']
};
export const pairPlan = id => duet[id] || plans[id];
export const positions = id => pairPlan(id).slice(3);
export const spreadTitle = id => pairPlan(id)[0];
export const spreadHint = id => pairPlan(id)[1];
export const layoutFor = id => ({stars:'one',resonance:'three',destiny:'self'})[id] || id;
export { triangleDeal } from '../tarot/spreads.js';

// Omit historical relationship labels even when re-opening older rooms.
export function publicQuestion(q) {
  if(typeof q==='string')return q;
  const {text,source,theme}=q;
  return {text,...(source && {source}),...(theme && {theme})};
}
