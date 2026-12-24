// Positions use horizontal offsets from centre and vertical rows from the top.
const line = (n) => Array.from({ length: n }, (_, i) => [i - (n - 1) / 2, 0]);
export const triangleDeal = [6, 13, 20];
const plans = {
  one: ['单张指引|One card', '聚焦眼前的一件事|Focus on one question', line(1), '指引|Guidance'],
  three: [
    '现状 · 阻碍 · 建议|Situation & advice',
    '找出卡点和下一步|Find the obstacle and a next step',
    line(3),
    '现状|Situation',
    '阻碍|Challenge',
    '建议|Guidance',
  ],
  yn: [
    '是或否|Yes or No',
    '22 张大牌、四张王牌和圣杯九，不分正逆位|22 majors, four aces and Nine of Cups. No reversals.',
    line(1),
    '回答|Answer',
  ],
  trade: [
    '得与失|Gains & losses',
    '衡量一项决定的代价与收获|Weigh the cost and benefit of a decision',
    line(2),
    '失去|Loss',
    '得到|Gain',
  ],
  day: [
    '得与失 · 一天|Day ahead',
    '今天可能发生什么，又如何影响你？|Consider today’s events and their effects',
    line(2),
    '今日事件|Events',
    '身心影响|Impact',
  ],
  week: [
    '得与失 · 一周|Week ahead',
    '察觉本周的潜在影响和情绪|Notice influences and feelings this week',
    line(2),
    '潜在影响|Influence',
    '主要情绪|Mood',
  ],
  time: [
    '时间之流|Flow of time',
    '梳理一件尚在发展中的事|Trace an unfolding situation',
    line(3),
    '过去|Past',
    '现在|Present',
    '未来|Future',
  ],
  triangle: [
    '圣三角|Sacred triangle',
    '从 22 张大牌中依次取第 7、14、21 张|Deal the 7th, 14th and 21st of 22 majors',
    [
      [0, 0.55],
      [-1, 0],
      [1, 0],
    ],
    '过去成因|Origins',
    '当前状况|Present',
    '未来走向|Outlook',
  ],
  body: [
    '身心灵|Body, mind & spirit',
    '先抽身、心、灵，再切牌取建议|Draw three, then cut for advice',
    [
      [-1, 1.3],
      [1, 1.3],
      [0, 0],
      [0, 1],
    ],
    '身|Body',
    '心|Mind',
    '灵|Spirit',
    '切牌建议|Advice',
  ],
  self: [
    '自我探索|Self-discovery',
    '对照外在表现与内在需求|Compare what you show with what you need',
    [
      [0, 1.35],
      [-1, 0.67],
      [1, 0.67],
      [0, 0],
    ],
    '当前状态|State',
    '外在表现|Expression',
    '内在渴望|Desire',
    '潜意识|Unconscious',
  ],
  jung: [
    '荣格原型|Jungian archetypes',
    '用 22 张大牌探索人格的不同侧面|Explore your inner roles with 22 majors',
    [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
      [0, 0.5],
    ],
    '人格面具|Persona',
    '阴影|Shadow',
    '阿尼玛／阿尼姆斯|Anima / Animus',
    '智慧老人|Wise elder',
    '自性|Self',
  ],
  choice: [
    '二选一|Two paths',
    '先在问题里写清 A 和 B 两个选项|Name options A and B in your question',
    [
      [0, 2],
      [-0.57, 1],
      [0.57, 1],
      [-1, 0],
      [1, 0],
    ],
    '本人现状|Situation',
    'A 现状|A now',
    'B 现状|B now',
    'A 影响|A impact',
    'B 影响|B impact',
  ],
  gift: [
    '内在天赋|Inner gifts',
    '辨识优势、适合的环境与成长方式|Explore strengths and how to develop them',
    [
      [0, 2],
      [-1, 2],
      [1, 2],
      [-0.5, 1],
      [0.5, 1],
      [0, 0],
    ],
    '天生禀赋|Gift',
    '运用天赋|Use',
    '激发环境|Setting',
    '发挥长处|Strength',
    '应对短板|Limits',
    '发展建议|Advice',
  ],
};
const prompts = {
  trade: [
    '什么值得放手？|What could you let go of?',
    '腾出的空间能容纳什么？|What does that make room for?',
  ],
  day: [
    '今天留意哪些具体事件？|What might you notice today?',
    '身心会如何回应？|How might your body and mind respond?',
  ],
  week: [
    '哪种力量在悄悄影响本周的安排？|What might shape this week behind the scenes?',
    '什么情绪最需要被照顾？|Which feeling needs care?',
  ],
  time: [
    '哪些经历把你带到此刻？|What led you here?',
    '现在有哪些事实值得关注？|What is happening now?',
    '如果不改变方向，事情可能如何发展？|Where might this course lead?',
  ],
  body: [
    '观察日常作息、行动和身体感受。|Notice your habits, actions and physical sensations.',
    '辨认情绪、渴望与担忧。|Name feelings, wishes and fears.',
    '什么价值或目标牵引着你？|What values guide you?',
    '找一个兼顾三者的小行动。|Try one small step that supports all three.',
  ],
  self: [
    '此刻你处于怎样的阶段？|Where are you now?',
    '别人能看到你怎样的一面？|What do you show others?',
    '你真正想满足的需要是什么？|What do you really need?',
    '有哪些反复出现却不易察觉的模式？|Which patterns keep recurring unnoticed?',
  ],
  jung: [
    '哪个社会角色塑造了你的表现？|What role do you play in public?',
    '你不愿承认的特质中，有什么潜力？|What potential is hidden in a rejected trait?',
    '你容易向他人投射哪些内在特质？|What inner qualities do you project onto others?',
    '想象一位明智的导师会提醒你什么。|What would a wise mentor point out?',
    '如何让不同的内在声音共存？|How can these parts coexist?',
  ],
  choice: [
    '先明确你最重视的条件。|What matters most to you?',
    'A 有哪些现实条件？|What does A involve today?',
    'B 有哪些现实条件？|What does B involve today?',
    '走向 A 可能带来什么改变？|What might change under A?',
    '走向 B 可能带来什么改变？|What might change under B?',
  ],
  gift: [
    '什么事你不费力就能做好？|What comes naturally?',
    '试着把天赋用在一个具体任务上。|Apply this gift to one task.',
    '怎样的环境最能让你投入？|Where do you thrive?',
    '怎样让优势发挥得更稳定？|How could you use your strength consistently?',
    '借助哪些工具或支持来弥补不足？|What support would offset your limits?',
    '下一步最值得练习什么？|What should you practise next?',
  ],
};
prompts.triangle = prompts.time;
// [x, row, optional rotation]. Crossed cards separate on reveal for readability.
const categories = [
  { label: '基础综合|General', ids: Object.keys(plans) },
  { label: '感情与人际|Relationships', ids: [] },
  { label: '事业学业|Work & study', ids: [] },
];
function addSpread(group, id, title, intro, layout, rows) {
  categories[group].ids.push(id);
  plans[id] = [title, intro, layout, ...rows.map((row) => row[0])];
  prompts[id] = rows.map((row) => row[1]);
}
addSpread(
  2,
  'dream',
  '梦想成真|Making a dream real',
  '从基础和优劣势出发，比较两条行动路线。|Compare two routes toward a study or work goal.',
  plans.gift[2],
  [
    [
      '基础|Foundation',
      '写下目标、期限和已有资源。|List the goal, deadline and resources you already have.',
    ],
    [
      '优势|Strength',
      '哪项已有能力能帮你先做出一个样本？|Which skill could help you make a first draft?',
    ],
    ['劣势|Weakness', '最容易拖慢进度的缺口是什么？|Which gap could slow you down most?'],
    [
      '执行方向 A|Route A',
      '用已有优势安排一次半小时的小实验。|Use a strength in a 30-minute trial.',
    ],
    ['执行方向 B|Route B', '换条路：找谁求助能补足短板？|Who could help you close a gap instead?'],
    [
      '可能结果|Outcome',
      '一周后，用什么可观察的变化判断是否继续？|What progress would justify continuing after a week?',
    ],
  ],
);
addSpread(
  2,
  'elements',
  '五元素|Five elements',
  '从精神、想法、行动、感受与资源定位卡点。|Explore five influences on a stalled goal.',
  [
    [0, 0],
    [-1, 0.8],
    [0.62, 1.95],
    [1, 0.8],
    [-0.62, 1.95],
  ],
  [
    ['精神|Spirit', '这件事为何值得你投入？|What makes this worth doing?'],
    [
      '风 · 思想|Air · Ideas',
      '挑一个影响判断的假设，找证据核对。|Test an assumption against evidence.',
    ],
    [
      '火 · 行动|Fire · Action',
      '今天能完成的最小一步是什么？|What is the smallest step you can finish today?',
    ],
    [
      '水 · 感情|Water · Feeling',
      '哪种感受在支持或阻碍投入？|Which feeling affects your commitment?',
    ],
    [
      '土 · 物质|Earth · Means',
      '核算时间、预算与设备，再调整计划。|Check your time, budget and tools before revising the plan.',
    ],
  ],
);
addSpread(
  2,
  'breakthrough',
  '破局牌阵|Breakthrough',
  '拆开眼前的挑战与真正的瓶颈，找到切入点。|Separate the challenge from the bottleneck.',
  [
    [0, 0],
    [0, 0, 90],
    [-1, 1],
    [1, 1],
    [-1, 2],
    [1, 2],
  ],
  [
    [
      '挑战|Challenge',
      '用一句可验证的话描述困难。|Describe the difficulty in one testable statement.',
    ],
    ['卡点|Block', '进度具体停在哪一步？|Where exactly does progress stop?'],
    ['需要注意|Priority', '先处理哪个风险可以减少返工？|Which risk should you address first?'],
    [
      '负担与误解|Burden',
      '核对要求，划掉一项不必要的任务。|Check expectations and drop an unnecessary task.',
    ],
    [
      '可能忽略|Blind spot',
      '是否有被忽略的反馈或资源？|What feedback or resource have you overlooked?',
    ],
    [
      '具体行动|Next move',
      '给下一步设定时间、负责人和完成标准。|Set a time, owner and finish line for the next step.',
    ],
  ],
);
const sideFive = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 0.5],
];
addSpread(
  1,
  'trust',
  '是否真心|Sincerity',
  '梳理信任与承诺，牌面不能证明隐瞒或背叛。|Reflect on trust. Cards cannot establish deceit.',
  [
    [-1, 0.55],
    [-1, 1.75],
    [1, 0.55],
    [1, 1.75],
    [0, 0],
    [0, 2.35],
    [0, 1.15],
    [0, 1.15, 90],
  ],
  [
    ['对方真心|Sincerity', '言行有哪些一致或不一致？|Where do words and actions align?'],
    ['真实一面|Character', '日常小事里你看到了什么？|What have everyday interactions shown you?'],
    ['对方想法|Their view', '哪些是对方亲口表达的？|What have they actually said?'],
    [
      '关系认知|Their stance',
      '双方怎样定义现在的关系？|How does each of you define the relationship?',
    ],
    ['身边人看法|Social circle', '旁人的意见怎样影响你的判断？|How do outside views affect yours?'],
    ['隐瞒疑问|Unspoken', '哪些信息缺口需要直接询问？|What is best clarified by asking?'],
    [
      '背叛疑虑|Trust',
      '区分担心与事实，核对彼此约定。|Separate fears from facts and review agreements.',
    ],
    ['未来表现|Outlook', '哪些持续的行为能建立信任？|What consistent behaviour would build trust?'],
  ],
);
addSpread(
  1,
  'after',
  '视奸牌阵 · 分开后|After parting',
  '回看分开后的牵挂，不推断对方隐私。|Explore lingering questions, not private facts.',
  sideFive,
  [
    ['感情现状|Love life', '哪些是已知情况，哪些是想象？|What is known and what is imagined?'],
    ['财务状况|Finances', '还有哪些共同开支需要处理？|Are there shared costs to resolve?'],
    ['对你的看法|Their view', '回顾对方实际表达过的评价。|Recall feedback they actually gave you.'],
    ['是否想起|Memories', '你希望被记得的是什么？|What do you hope they remember?'],
    [
      '分开后悔|Regret',
      '如果无法确认对方是否后悔，你会如何照顾自己？|How can you care for yourself without knowing their regrets?',
    ],
  ],
);
addSpread(
  1,
  'reunion',
  'X 牌阵 · 复合|Reconciliation X',
  '比较双方意愿和复合条件，最后抽取指引牌。|Explore reunion conditions, then draw guidance.',
  [
    [-1, 0.45],
    [-0.56, 1.45],
    [0, 2.45],
    [0.56, 3.45],
    [1, 4.45],
    [1, 0.45],
    [0.56, 1.45],
    [-0.56, 3.45],
    [-1, 4.45],
    [0, 0],
  ],
  [
    ['你们的过去|Past', '曾经的转折点是什么？|What changed the relationship?'],
    ['你的现状|You now', '你目前准备好改变什么？|What are you ready to change?'],
    ['对方现状|Them now', '尊重对方已经表达的界限。|Respect their stated boundaries.'],
    ['你的意愿|Your wishes', '你想念的是人，还是熟悉感？|Do you miss the person or familiarity?'],
    [
      '对方意愿|Their wishes',
      '是否有明确且自愿的回应？|Has there been a clear, voluntary response?',
    ],
    ['阻碍|Barriers', '哪些旧问题仍未解决？|Which problems remain unresolved?'],
    ['助力|Support', '有什么支持能让沟通更安全？|What could make communication safer?'],
    ['未知因素|Unknowns', '哪些未知会改变你的选择？|Which unknowns could change your choice?'],
    ['可能结果|Outcome', '如果原有模式延续，会走向何处？|Where could the old pattern lead?'],
    ['指引牌|Guidance', '选一个尊重双方意愿的下一步。|Choose a step that respects both people.'],
  ],
);
addSpread(
  1,
  'repair',
  '感情修复|Relationship repair',
  '对照双方的顾虑、留恋与阻力，制定修复计划。|Compare doubts, attachments and obstacles.',
  [
    [-0.31, 1],
    [0.31, 1],
    [0, 0, 90],
    [0, 2, 90],
    [-1, 0, -55],
    [1, 2, -55],
    [-1, 2, 35],
    [1, 0, 35],
    [-1, 1, 90],
    [1, 1, 90],
    [-0.52, 3],
    [0.52, 3],
    [0, 3],
  ],
  [
    ['对方看法|Their view', '对方如何描述关系？|How do they describe the bond?'],
    ['你的看法|Your view', '你会如何描述关系？|How would you describe it?'],
    ['对方影响|On them', '对方提过哪些变化？|What changes have they mentioned?'],
    ['对你影响|On you', '相处如何改变了你的生活？|How has your life changed?'],
    ['对方犹豫|Their doubts', '哪些顾虑值得倾听？|Which concerns deserve attention?'],
    ['你的留恋|You miss', '你珍惜哪段相处经历？|Which memory matters most to you?'],
    ['对方留恋|They miss', '对方曾珍惜什么？|What did they value?'],
    ['你的犹豫|Your doubts', '你最担心什么重演？|What do you fear repeating?'],
    ['对方阻力|Their block', '哪些压力需要先了解？|Which pressures need clarification?'],
    ['你的阻力|Your block', '哪些底线不能让步？|What are your non-negotiables?'],
    ['修复方式|Repair', '约一次双方都同意的谈话。|Arrange a conversation by mutual consent.'],
    ['一月趋势|Next month', '一个月后用什么变化复盘？|What change will you review in a month?'],
    ['真诚程度|Honesty', '承诺是否有行动支持？|Which actions support the promises?'],
  ],
);
addSpread(
  1,
  'friend',
  '友谊牌阵|Friendship',
  '上下两排对照彼此的看法、现状与期待。|Compare perspectives on a friendship.',
  [
    [-1, 0],
    [-1, 1],
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    ['你看对方|Your view', '你欣赏朋友的什么？|What do you appreciate in your friend?'],
    ['对方看你|Their view', '朋友曾怎样形容你？|How have they described you?'],
    ['你的现状|Your side', '你对联系频率满意吗？|Are you happy with how often you talk?'],
    ['对方现状|Their side', '对方偏爱怎样的互动？|What contact have they asked for?'],
    ['你的期待|Your hopes', '你希望如何加深友谊？|How would you deepen the friendship?'],
    ['对方期待|Their hopes', '问问朋友想一起尝试什么。|Ask what they would enjoy doing together.'],
  ],
);
addSpread(
  1,
  'crush',
  '暗恋牌阵|Crush',
  '梳理好感信号与主动表达的时机。|Consider interest and whether to reach out.',
  sideFive,
  [
    ['对方好感|Interest', '哪些具体互动让你感到好感？|Which interactions suggest warmth?'],
    ['是否行动|Initiative', '你愿意怎样表达好感？|How might you express interest?'],
    ['在一起的可能|Potential', '彼此是否都愿意继续了解？|Are both of you open to getting closer?'],
    ['其他心意|Other ties', '尊重隐私，别把猜想当结论。|Respect privacy and avoid assumptions.'],
    ['建议|Advice', '提出一个可以轻松拒绝的邀请。|Offer an invitation that is easy to decline.'],
  ],
);
addSpread(
  1,
  'voice',
  '心之声|Voice of the heart',
  '从内外印象与双方心态看关系。|Explore impressions, attitudes and your shared situation.',
  [
    [-0.55, 0],
    [0.55, 0],
    [-1, 1],
    [1, 1],
    [-0.55, 2],
    [0.55, 2],
    [0, 3],
    [0, 1],
  ],
  [
    ['你们的现状|Current bond', '近期互动有什么规律？|What pattern do you notice lately?'],
    ['近期发展|Near future', '下次交流可能出现什么变化？|What could change next time?'],
    ['内在印象|Inner traits', '哪些个性在相处中显现？|What traits show in conversation?'],
    ['外在印象|Outer cues', '你传达了哪些外在信号？|What outward cues are you giving?'],
    ['对方心态|Their stance', '哪些态度有明确表达？|Which attitudes were expressed clearly?'],
    ['对方期待|Their hopes', '有哪些期待需要当面确认？|Which expectations need checking?'],
    ['你的心态|Your stance', '你真正需要什么？|What do you need?'],
    [
      '关系核心|Shared focus',
      '综合双方现状，最需要谈的是什么？|What matters most to discuss together?',
    ],
  ],
);
addSpread(
  1,
  'cross',
  '吉普赛十字|Gypsy cross',
  '观察相处模式与外界影响，评估复合可能。|Explore interaction patterns and outside influences.',
  [
    [0, 0],
    [0, 2],
    [-1, 1],
    [1, 1],
    [0, 1],
  ],
  [
    ['你的现状|Your state', '你现在能投入多少精力？|What energy can you offer?'],
    ['对方现状|Their state', '对方表达了哪些现实限制？|Which limits have they communicated?'],
    ['相处模式|Pattern', '哪种互动总会重演？|Which interaction keeps repeating?'],
    [
      '外界影响|Influences',
      '距离、时间或家庭带来哪些影响？|How do distance, time or family affect you?',
    ],
    ['发展结果|Outlook', '哪些改变能让关系更健康？|Which changes would support a healthier bond?'],
  ],
);
const maxSlots = Math.max(...Object.values(plans).map((p) => p[2].length));
// One catalogue, with curated subsets for themes that share a layout.
const themes = [
  ...categories.map((c) => c.ids),
  ['trade', 'choice', 'time', 'three'],
  ['self', 'body', 'jung', 'gift'],
];
const allSpreads = categories.flatMap((c) => c.ids);

export { allSpreads, categories, maxSlots, plans, prompts, themes };
