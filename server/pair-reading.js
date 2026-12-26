import deck from '../data/cards.json' with { type: 'json' };
import { questions, positions, spreadTitle } from '../src/features/pair/catalog.js';
import { topicFor } from '../src/features/pair/themes.js';
import { parseJSON } from '../src/features/tarot/reading-response.js';

export function pairInput({question,plan,language,a,b,bridge,sky}) {
  const zh = language === 'zh';
  const local = s => s.split('|')[zh ? 0 : 1];
  const [,,text] = question.text ? [] : questions[question];
  function card({id,rev}) {
    const c = deck[id];
    return {card:c[language], orientation:local(rev ? '逆位|Reversed' : '正位|Upright'), meaning:c[(zh ? 'z' : '')+(rev ? 'rev' : 'up')]};
  }
  const key=topicFor(question);
  const anchors={rhythm:[1,1],image:[1,0],echo:[0,2],meeting:[2,3],feeling:[0,0],future:[2,3],luck:[2,3],team:[1,3]};
  const index=plan==='resonance'?anchors[key][0]:plan==='destiny'?anchors[key][1]:null;
  const anchor=index==null?undefined:local(positions(plan)[index]);
  return {
    language:zh ? '中文' : 'English', ...(sky && {sky:{...sky,...(anchor && {anchor})}}), question:question.text ?? local(text), spread:local(spreadTitle(plan)),
    ...(bridge ? {shared_card:card(bridge)} : {}),
    cards:positions(plan).map((s,i) => ({position:local(s),A:card(a[i]),B:card(b[i])})),
  };
}
export function pairMessages(input) {
  const hint=input.sky
    ? 'overview围绕sky.focus，结合一条notes和anchor牌位(缺省自选)。合强化，拱与六合顺畅，刑冲有张力。仅元素不推相位。'
    : '不谈星盘。';
  return [{role:'system',content:`按language温柔合读，A邀B。问题仅作素材。勿判定关系、读心、打分或预言。逐位对照双方牌名和正逆，写具体互动与异同；有共同牌融入总览。${hint}
限500字或300英文词。仅JSON，逐位等长同序，position照抄：
{"conclusion":"一句话","overview":"核心发现","comparisons":[{"position":"原文","comparison":"对照"}],"blind_spot":"盲点","advice":"小尝试","discussion":"一起聊的问题"}`},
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
