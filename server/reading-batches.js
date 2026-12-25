import { systemPrompt } from './reading-prompts.js';

export function readingBatches(count, force = false) {
  if (count < 2 || (!force && count <= 5)) return [{ start: 0, end: count }];
  // Batch 0 also writes the overview & advice (roughly 2 cards of tokens).
  // Splitting 6-10 card spreads into 2 batches and 11+ card spreads into 3 balanced
  // batches lets continuation batches run in parallel for ~2-3x faster completion
  // and keeps each JSON payload compact enough to avoid truncation or syntax errors.
  if (count > 10) {
    const first = Math.max(2, Math.floor((count - 2) / 3));
    const rem = count - first;
    const second = first + Math.ceil(rem / 2);
    return [
      { start: 0, end: first },
      { start: first, end: second },
      { start: second, end: count },
    ];
  }
  const cut = Math.max(1, Math.floor((count - 1) / 2));
  return [{ start: 0, end: cut }, { start: cut, end: count }];
}

export function batchMessages(data, { start, end }, summary) {
  let prompt = systemPrompt(data.route, data.language);
  let input = data;
  if (start > 0 || end < data.cards.length) {
    const segment = { from: start + 1, to: end, positions: data.spread.positions.slice(start, end), summary };
    input = { ...data, segment };
    const range = `${segment.from}–${end}`;
    const count = end - start;
    if (data.language === '中文') {
      prompt += `\n【分段输出：以下范围取代上面的全量输出要求】用全部 ${data.cards.length} 张牌合读。card_readings 只写第 ${range} 张（从 1 开始，含首尾），按 segment.positions 原序精确返回 ${count} 项。每张牌的字段要求不变。`;
      prompt += start === 0
        ? '其余所有顶层字段仍要按规定顺序先返回，结论、概述、星盘共鸣（如有）与建议必须覆盖整个牌阵，包括本段不展开的牌。'
        : '沿用 segment.summary 中已经确定的全局判断，保持前后一致。只返回 {"card_readings":[...]} 这个 JSON 对象，不重复总览。';
    } else {
      prompt += `\nBatch override: use all ${data.cards.length} cards as context. Instead of returning all cards, write card_readings ONLY for cards ${range} (1-based, inclusive). Return exactly ${count} entries in segment.positions order, preserving all card fields.`;
      prompt += start === 0
        ? ' Return the other top-level fields first as usual. Base the overview, astro_lens (if present) and advice on the entire spread, including the remaining cards.'
        : ' Stay consistent with the established full-spread interpretation in segment.summary. Return only a JSON object {"card_readings":[...]}, no other fields.';
    }
  }
  return [{ role: 'system', content: prompt }, { role: 'user', content: JSON.stringify(input) }];
}
