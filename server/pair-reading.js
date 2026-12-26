import deck from '../data/cards.json' with { type: 'json' };
import { questions, topics, relationships, positions, spreadTitle } from '../src/features/pair/catalog.js';
import { parseJSON } from '../src/features/tarot/reading-response.js';

export function pairInput({question,plan,language,a,b,bridge}) {
  const zh = language === 'zh';
  const local = s => s.split('|')[zh ? 0 : 1];
  const [topic,,text] = question.text ? [] : questions[question];
  function card({id,rev}) {
    const c = deck[id];
    return {card:c[language], orientation:local(rev ? '逆位|Reversed' : '正位|Upright'), meaning:c[(zh ? 'z' : '')+(rev ? 'rev' : 'up')]};
  }
  return {
    language:zh ? '中文' : 'English', relationship:question.relationship ? local(relationships[question.relationship]) : topic && topic !== 'luck' ? local(topics[topic]) : local('未指定|Unspecified'), question:question.text ?? local(text), spread:local(spreadTitle(plan)),
    ...(bridge ? {shared_card:card(bridge)} : {}),
    cards:positions(plan).map((s,i) => ({position:local(s),A:card(a[i]),B:card(b[i])})),
  };
}
export function pairMessages(input) {
  return [{role:'system',content:`你是一位擅长双人塔罗对照解读的咨询师。用输入 language 指定的语言，面对两人共同回答同一个问题。A 是发起人，B 是参与者。只读提供的塔罗牌，不使用星盘或假设双方经历。不是两份个人解读的拼接，不要断言对方的想法、给关系打分或预言必然结果。
先给一句直接的结论。抓住这两组牌最显眼的一处呼应或冲突，用容易听懂、有温度、不空泛的语言解释它为什么重要。每个牌位都将 A 与 B 放在一起说，明确两张牌的名称和正逆位，从各自的牌义自然推到这个问题里的具体表现，再讲两种反应碰在一起会怎样。留意同牌不同方向或不同位置，不要捏造重复牌。最关键的牌位详写，其余简写。避免套话和泛泛安慰。给出可能被两人忽略的盲点、转机和一件可执行的小事，最后留一句双方都能回答的具体问题。
若有 shared_card，把它作为共同牌融入整体解读，不单独增加牌位。仅输出 JSON 对象，不含 Markdown，所有字段必填。comparisons 与 cards 等长同序，position 原样复制。总计不超过 900 字或 550 个英文单词。格式：{"conclusion":"结论","overview":"核心发现","comparisons":[{"position":"牌位","comparison":"同位对照"}],"blind_spot":"共同盲点","advice":"转机及下一步","discussion":"一起聊的问题"}`},
  {role:'user',content:JSON.stringify(input)}];
}
export function parsePair(content,input) {
  const parsed = parseJSON(content);
  const required = v => {
    if (typeof v !== 'string' || !v.trim() || v.length > 2400) throw Error('INVALID_SCHEMA');
    return v.trim();
  };
  const result = {};
  for (const k of ['conclusion','overview','blind_spot','advice','discussion']) result[k] = required(parsed?.[k]);
  if (!Array.isArray(parsed.comparisons) || parsed.comparisons.length !== input.cards.length) throw Error('INVALID_SCHEMA');
  result.comparisons = input.cards.map(({position},i) => {
    const row = parsed.comparisons[i];
    if (row?.position !== position) throw Error('INVALID_SCHEMA');
    return {position,comparison:required(row.comparison)};
  });
  return result;
}
