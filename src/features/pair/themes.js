import { questions } from './catalog.js';

// Keys describe a question, never the relationship between the two people.
export const themes = {
  rhythm:['默契程度|In sync','我们到底有多合拍？|How compatible are we?','我们的沟通哪里最有默契？|When are we most in sync in conversation?'],
  image:['彼此印象|First impressions','在彼此眼中，我们是什么样的人？|How do we see each other in this connection?','我们给彼此的第一印象是什么？|What first impression did we make on each other?'],
  echo:['灵魂共振|Resonance','我们的内心世界有多相似？|Where do we feel most connected?','我们各自最希望对方理解什么？|What do we wish the other understood about our relationship?'],
  meeting:['相遇意义|Our meeting','我们为什么会遇见彼此？|Why did our paths cross in this connection?','我们能带给彼此怎样的成长？|How can we grow together?'],
  feeling:['未说出口|Unspoken','我们之间有哪些还没说出口的感受？|What feelings have we left unspoken?','我们靠近彼此时，各自会在意什么？|What matters as we grow closer?'],
  future:['未来轨迹|Next chapter','我们的故事会走向哪里？|Where could our connection take us?','我们适合怎样的相处节奏？|What pace suits our relationship?'],
  luck:['幸运磁场|Good fortune','我们会给彼此带来什么好运？|What good fortune might we bring each other?','我们可以一起把握什么机会？|What opportunity could we pursue together?'],
  team:['携手同行|Teamwork','我们合作时，最合拍的地方在哪里？|Where are we in sync as teammates?','我们怎样分工更有默契？|How can we collaborate better?'],
};
export function topicFor(question,fallback='rhythm') {
  if (Object.hasOwn(themes,question?.theme)) return question.theme;
  const q=question?.text ?? questions[question]?.[2] ?? '';
  for(const [key,re] of [
    ['team',/合作|分工|搭档|team|collaborat/i],
    ['luck',/运气|好运|好事|机会|luck|fortune|opportunit/i],
    ['image',/印象|眼中|怎么看|impression|see each other/i],
    ['rhythm',/沟通|交流|聊天|误会|对话|争吵|communicat|conversation/i],
    ['future',/未来|节奏|长期|以后|承诺|走向|长久|稳定|走下去|future|long.term|pace|commitment|lasting/i],
    ['meeting',/相遇|遇见|意义|成长|grow|meeting/i],
    ['feeling',/心动|吸引|喜欢|靠近|心意|感受|暗恋|暧昧|attract|closer|feelings/i],
    ['echo',/内心|理解|共鸣|灵魂|情绪|安全感|understand|soul|emotion/i],
  ]) if(re.test(q)) return key;
  return fallback;
}
// Only project the bodies used by this question. S=Sun, L=Moon, C=Mercury,
// V=Venus, M=Mars, J=Jupiter, T=Saturn, A=Ascendant.
export const lenses = {
  rhythm:['表达与倾听','CL','CC','CS'],
  image:['第一印象与自我呈现','AS','AV','SV'],
  echo:['情绪需求与理解','LL','SL','LV','SV'],
  meeting:['彼此启发与成长','SJ','CJ','ST'],
  feeling:['吸引与表达节奏','VM','VL','VC'],
  future:['节奏、承诺与边界','TS','TL','TV'],
  luck:['鼓励与共同机会','JS','JV','JC'],
  team:['沟通、行动与分工','CM','CT','MT'],
};
export const guide={
  rhythm:'沟通表达 · 水星与月亮|Communication · Mercury & Moon',
  image:'第一印象 · 上升、太阳与金星|First impressions · Rising, Sun & Venus',
  echo:'情绪需求 · 月亮、太阳与金星|Emotional needs · Moon, Sun & Venus',
  meeting:'启发与成长 · 木星与太阳|Growth · Jupiter & Sun',
  feeling:'吸引与靠近 · 金星与火星|Attraction · Venus & Mars',
  future:'长期节奏 · 土星与个人行星|Pace · Saturn & personal planets',
  luck:'共同机会 · 木星与个人行星|Opportunities · Jupiter & personal planets',
  team:'行动分工 · 水星、火星与土星|Collaboration · Mercury, Mars & Saturn',
};
export const bodies={S:'Sun',L:'Moon',C:'Mercury',V:'Venus',M:'Mars',J:'Jupiter',T:'Saturn',A:'Asc'};
export const needed=key=>[...new Set(lenses[key].slice(1).join(''))];
export function project(chart,key){
  const points={};
  for(const k of needed(key)){
    const b=bodies[k], value=k==='A'?chart.asc:chart.planets[b];
    if(!Number.isFinite(value) || chart.uncertain.includes(b) || (!chart.timeKnown && 'AL'.includes(k)))continue;
    points[k]=Math.round(value*10)%3600;
  }
  return {approx:!chart.timeKnown,points};
}
