import { spreads, positions } from './catalog.js';

export function canPair(text, plan) {
  return spreads.includes(plan) && Boolean(recommendSpread(text));
}

export function recommendSpread(text) {
  if (typeof text !== 'string' || text.length > 300) return null;
  const q = text.normalize('NFKC').toLowerCase().replace(/[\s，。！？、…,.!?]+/g,' ').trim();
  const zh = q.replaceAll(' ','');
  if (!matchesQuestion(q,zh)) return null;
  if (/要不要|该不该|是否应该|值得|选择|取舍|利弊|得失|代价|决定/.test(zh) || /\b(should|choice|choose|decision|worth)\b/.test(q)) return 'trade';
  if (/原因|为什么|缘分|根源|从哪里来/.test(zh) || /\b(why|cause|roots)\b/.test(q)) return 'triangle';
  if (/未来|发展|走向|变化|接下来|以后|趋势|什么时候|下个月|明年/.test(zh) || /\b(future|next|when|change|evolve)\b/.test(q)) return 'time';
  if (/好运|好事|好消息|惊喜|幸运|转运|走运|喜事|今天|此刻|当下/.test(zh) || /\b(luck|lucky|today|good news|good things?)\b/.test(q)) return 'one';
  return 'three';
}

function matchesQuestion(q,zh) {
  if (/家暴|虐待|威胁|骚扰|跟踪|自残|自杀|暴力|性侵/.test(zh) || /\b(abuse|violence|stalking|suicide)\b/.test(q)) return false;
  if (/好事(?!者|多磨)|好消息|好运|好彩头|喜事|惊喜|幸运|转运|走运|贵人运|福气|运气.{0,4}(好|旺)|运势.{0,4}(变好|好转)/.test(zh) || /\b(good (luck|fortune|news|things?)|lucky|pleasant surprises?)\b/.test(q)) return true;
  if (/复合(?!材料|型|物)|暧昧|异地恋|恋爱关系|友情|友谊|两个人的关系|我们.{0,4}(未来|发展|走向|还有戏)|我和.{1,8}(未来|发展|走向)/.test(zh) || /\bour (relationship|friendship|partnership)\b/.test(q)) return true;
  const people = /我们|我俩|咱俩|双方|彼此|对方|[他她你]|恋人|伴侣|对象|前任|夫妻|老公|老婆|朋友|闺蜜|搭档|合伙人|同事|队友|室友|同学/.test(zh) || /\b(we|us|our|he|she|him|her|they|them|partner|friend|boyfriend|girlfriend|spouse|colleague|teammate|ex)\b/.test(q);
  const interaction = /印象|相似|遇见|成长|感受|交流|吸引|安全感|情绪|长期|承诺|长久|节奏|稳定|相遇|暗恋|内心|合拍|契合|灵魂|支持|彼此眼中|关系|缘分|感情|相处|距离感|一起|共同|各自|互相|喜欢|爱我|我爱|在意|想我|心意|心动|表白|告白|追求|在一起|走下去|和好|分手|结婚|婚姻|联系|主动|靠近|疏远|冷淡|冷战|误会|矛盾|争吵|吵架|沟通|聊聊|信任|理解|支持彼此|合作|配合|默契|共事|合伙|分工|合适|合得来|怎么看我|对我.{0,5}(感觉|想法)|有可能|有机会|有结果/.test(zh) || /\b(impression|attract(ion)?|commitment|connected|sync|match|connection|compatibility|relationship|feelings|love|like|together|closer|reconcile|communicate|trust|connect|dating|marry|collaborate|compatible|partnership|conflict|friendship)\b/.test(q);
  return people && interaction;
}

export function validHand(plan, picks) {
  return spreads.includes(plan) && Array.isArray(picks) && picks.length === positions(plan).length &&
    picks.every(p => Number.isInteger(p?.id) && p.id >= 0 && p.id < (plan === 'triangle' ? 22 : 78) && typeof p.rev === 'boolean') &&
    new Set(picks.map(p => p.id)).size === picks.length;
}
