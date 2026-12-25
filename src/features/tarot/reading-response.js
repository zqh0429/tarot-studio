function repairJSON(source) {
  let quoted = false, output = '';
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted && char === '\\' && i + 1 < source.length) {
      output += char + source[++i];
      continue;
    }
    if (char === '"') quoted = !quoted;
    if (quoted && char < ' ') {
      output += JSON.stringify(char).slice(1, -1);
      continue;
    }
    if (!quoted && char === ',') {
      let next = i + 1;
      while (next < source.length && /\s/.test(source[next])) next++;
      if (source[next] === '}' || source[next] === ']') continue;
    }
    output += char;
  }
  return output;
}

export function parseJSON(content) {
  if (typeof content !== 'string' || !content.trim()) throw Error('EMPTY_RESPONSE');
  try {
    return JSON.parse(content);
  } catch {
    const start = content.indexOf('{'), end = content.lastIndexOf('}');
    if (start < 0 || end <= start) throw Error('INVALID_JSON');
    try {
      return JSON.parse(repairJSON(content.slice(start, end + 1)));
    } catch {
      throw Error('INVALID_JSON');
    }
  }
}

const text = value => typeof value === 'string' ? value.trim() : '';
const list = (values, limit) => Array.isArray(values) ? values.map(text).filter(Boolean).slice(0, limit) : [];

function required(source, keys) {
  const result = {};
  for (const key of keys) {
    const value = text(source?.[key]);
    if (!value) throw Error('INVALID_SCHEMA');
    result[key] = value;
  }
  return result;
}

// Validate one card row against the drawn card. Shared by full parsing and live streaming.
export function parseRow(row, { position, card, orientation }, data) {
  const joint = data.route === 'tarot_and_natal_chart';
  const name = text(row?.card);
  const sameCard = name === card || (data.language === '中文' && name === card + '牌');
  if (!sameCard || text(row.position) !== position || text(row.orientation) !== orientation) {
    throw Error('INVALID_SCHEMA');
  }
  const detail = required(row, joint ? ['interpretation'] : ['meaning', 'signal', 'interpretation']);
  if (joint) detail.reflection = text(row.reflection);
  else detail.headline = text(row.headline);
  return { position, card, orientation, ...detail };
}

export function parseReading(content, data, { detailsOnly = false } = {}) {
  const result = parseJSON(content);
  const joint = data.route === 'tarot_and_natal_chart';
  const rows = result?.card_readings;
  if (!Array.isArray(rows) || rows.length !== data.cards.length) throw Error('INVALID_SCHEMA');
  const card_readings = data.cards.map((expected, i) => parseRow(rows[i], expected, data));
  if (detailsOnly) return { card_readings };
  if (joint) {
    return {
      ...required(result, ['title', 'overview', 'synthesis', 'action']),
      disclaimer: text(result.disclaimer),
      reflection_questions: list(result.reflection_questions, 2),
      card_readings,
    };
  }
  return {
    ...required(result, ['conclusion', 'overview', 'advice']),
    insights: list(result.insights, 3),
    follow_up: text(result.follow_up),
    card_readings,
  };
}
