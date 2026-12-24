import { plans } from '../tarot/spreads.js';

export const spreads = ['one', 'trade', 'three', 'time', 'triangle'];
export const topics = {
  love: '恋人|Partners',
  friends: '朋友|Friends',
  team: '搭档|Teammates',
};
export const questions = {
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
export const positions = plan => plans[plan].slice(3);
export const spreadTitle = plan => plans[plan][0];
export const spreadHint = plan => plans[plan][1];
export { triangleDeal } from '../tarot/spreads.js';
