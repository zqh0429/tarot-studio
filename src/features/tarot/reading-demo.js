import { $, esc } from '../../core/dom.js';
import { t } from '../../core/i18n.js';
import { spreadCards } from './reading-detail.js';
import { bindReading } from './reading-slots.js';

const question = '我想把一个做了很久的个人项目交给第一批用户试用，却总想再改一版。这周怎么迈出第一步？';
const picks = [{ id: 7, rev: true }, { id: 59, rev: false }, { id: 16, rev: true }];
const sample = {
  conclusion: '这周先邀请一位用户，试用现在这版最核心的功能。',
  overview: '战车逆位说的是你想往前走，却迟迟定不下方向。宝剑十落在阻碍位，让我更在意你有多难宣布“这一版就改到这里”。高塔逆位给了另一种选择：把试用范围缩小，让你不必一次面对所有可能出问题的地方。',
  insights: ['再改一版也得收尾', '试用不等于交卷', '先看一个功能好不好用'],
  card_readings: [
    {
      position: '现状', card: '战车', orientation: '逆位',
      headline: '想尽快交出去，又想继续改',
      meaning: '战车逆位常指心里着急，却没能让力气往一处使。',
      signal: '车前一黑一白的两只狮身人面兽朝向不同，驾车人得让它们往同一个方向走。',
      interpretation: '你已经想让第一批用户试用了，可一想到这周要做什么，“再改一版”又排到了邀请用户前面。两件事都在推进项目，却只有一件能让你看到别人实际怎么用。',
    },
    {
      position: '阻碍', card: '宝剑十', orientation: '正位',
      headline: '最难的是承认这一轮修改该结束了',
      meaning: '宝剑十代表一段经历走到尽头，收尾时可能很不好受。',
      signal: '画中人倒在地上，身上插着十把剑。画面把结束的痛感表现得很重。',
      interpretation: '项目做了这么久，你可能担心，万一用户连最核心的功能都用不顺，自己该怎么看待之前花的心血？只要还在改，就暂时不用面对这个问题。这张牌落在阻碍位，指向的是收尾的难处，并不预示试用会失败。',
    },
    {
      position: '建议', card: '高塔', orientation: '逆位',
      headline: '让第一次试用的冲击小一点',
      meaning: '高塔逆位既可以指害怕变化，也可以指变化带来的冲击有所减轻。',
      signal: '牌面上，闪电击落了塔顶的王冠，原本看似稳固的东西突然被打破。',
      interpretation: '第一次看别人用自己的项目，可能会推翻你对某个操作“应该很好懂”的预想。先让一个人试一项任务，即使发现问题，你也能看清具体是哪一步出了岔子。',
    },
  ],
  advice: '今天就给一位合适的用户发消息：“这周能抽15分钟帮我试一下这个项目吗？我想看看你第一次用它完成这项任务时，哪里会卡住。”把“这项任务”换成具体操作。试用时先别急着提示，记下对方在哪一步需要帮助。这周能看完一次试用就够了。',
  follow_up: '如果第一次试用暴露出很多问题，我该怎么判断哪些要在邀请下一位用户前改掉？',
};

const reading = { plan: 'three', picks, question };
reading.ai = bindReading(reading, sample);

export function renderDemo() {
  const labels = t().ai;
  const { conclusion, overview, insights, advice, follow_up } = reading.ai;
  $('demoCards').replaceChildren(spreadCards(reading));
  $('demoReport').innerHTML = `
    <div class="readingConclusion"><div class="readingLabel">${labels.conclusion}</div>
      <strong>${esc(conclusion)}</strong></div>
    <p class="readingOverview">${esc(overview)}</p>
    <div class="readingInsights"><h3>${labels.insights}</h3>
      <ul>${insights.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
    <div class="readingAdvice"><h3>${labels.advice}</h3><p>${esc(advice)}</p></div>
    <div class="readingFollow"><h3>${labels.followUp}</h3><p>${esc(follow_up)}</p></div>
    <small>${labels.disclaimer}</small>`;
}

export { reading };
