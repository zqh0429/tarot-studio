import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { readFileSync } from 'node:fs';
import { plans } from '../src/features/tarot/spreads.js';
import { systemPrompt } from '../server/reading-prompts.js';
import { parseReading } from '../src/features/tarot/reading-response.js';

const origin = 'https://example.org';
const url = origin + '/api/reading';
const env = {
  WOCHOVY_API_KEY: 'fake-test-key',
  READING_LIMIT: { limit: async () => ({ success: true }) }
};
const input = {
  route: 'tarot_only', language: '中文', topic: '综合', question: '今天关注什么？',
  spread: { id: 'one', positions: ['指引'] },
  cards: [{ position: '指引', card: '月亮', orientation: '正位' }]
};
const tarot = {
  conclusion: '先核实信息', overview: '月亮提示还有不确定之处。', insights: ['核实', '观察'],
  advice: '先问清时间。', follow_up: '我可以问谁？',
  card_readings: [{ ...input.cards[0], headline: '留意细节', meaning: '不确定', signal: '月光', interpretation: '先确认安排。' }],
};
const joint = {
  conclusion: '先稳住节奏再回应',
  overview: '月亮与本命盘提示你正在权衡安全感与沟通时机。',
  astro_lens: '本命月亮落在巨蟹座与牌阵水元素共振，你更容易在信息不明时先收紧防线。',
  insights: ['先核实事实', '给情绪留缓冲'],
  advice: '先问清一个具体时间点，再决定下一步。',
  follow_up: '我该怎么开口问才不显得焦虑？',
  card_readings: [{
    ...input.cards[0],
    headline: '留意细节',
    meaning: '不确定',
    signal: '月光',
    interpretation: '先确认安排。',
    astro_note: '月亮牌与本命月亮形成行星对应，放大了直觉敏感度。',
  }],
};
function completion(content = JSON.stringify(tarot), finish_reason = 'stop') {
  return Response.json({ choices: [{ finish_reason, message: { content } }] });
}
function post(data = input, overrides = {}, headers = {}) {
  return worker.fetch(new Request(url, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data)
  }), { ...env, ...overrides });
}

test('status never discloses credentials or calls upstream', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => { throw Error(); });
  const res = await worker.fetch(new Request(url), { ...env, READING_ACCESS_CODE: 'private' });
  assert.deepEqual(await res.json(), { configured: true, restricted: true, model: 'deepseek-v4.1-flash-1214' });
  assert.equal(spy.mock.callCount(), 0);
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('reject invalid, unauthorized and excessive requests before inference', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => { throw Error(); });
  assert.equal((await post(input, { WOCHOVY_API_KEY: '' })).status, 503);
  assert.equal((await post(input, {}, { Origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await post(input, { READING_ACCESS_CODE: 'private' })).status, 403);
  assert.equal((await post(input, { READING_LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
  for (const bad of [{ cards: [] }, { messages: [] }, { question: 'x'.repeat(98305) },
    { route: 'tarot_and_natal_chart', natal_chart: { time_known: false, placements: [], houses: [] }, local_summary: {} },
    { route: 'tarot_and_natal_chart', natal_chart: { time_known: false, placements: [], active_transit: {} }, local_summary: {} }]) {
    assert.equal((await post({ ...input, ...bad })).status, 400);
  }
  assert.equal(spy.mock.callCount(), 0);
});

for (const data of [input, { ...input, language: 'English', route: 'tarot_and_natal_chart',
  natal_chart: { time_known: false, placements: [] }, local_summary: {} }]) {
  test(data.route + ' uses the existing prompt and server key', async t => {
    const expected = data.natal_chart ? joint : tarot;
    const spy = t.mock.method(globalThis, 'fetch', async () => completion(JSON.stringify(expected)));
    const res = await post(data, { READING_ACCESS_CODE: 'private' }, { 'X-Reading-Code': 'private' });
    const { content } = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(JSON.parse(content), expected);
    assert.deepEqual(parseReading(content, data), expected);
    assert.equal(spy.mock.callCount(), 1);
    const [endpoint, opts] = spy.mock.calls[0].arguments;
    assert.deepEqual(JSON.parse(opts.body).response_format, { type: 'json_object' });
    assert.equal(endpoint, 'https://wochovy.cc/v1/chat/completions');
    assert.equal(new Headers(opts.headers).get('Authorization'), 'Bearer fake-test-key');
    assert.deepEqual(JSON.parse(opts.body).messages, [
      { role: 'system', content: systemPrompt(data.route, data.language) },
      { role: 'user', content: JSON.stringify(data) }
    ]);
  });
}

test('repair raw controls and trailing commas, preserving escaped quotes and punctuation inside text', async t => {
  const expected = { ...tarot, overview: '引用 "月亮"、,}、,]、\\路径\n下一行\t内容' };
  const content = JSON.stringify(expected).replace('\\n', '\n').replace('\\t', '\t')
    .replace('"观察"]', '"观察", ]').replace(/}$/, ',\n}');
  const spy = t.mock.method(globalThis, 'fetch', async () => completion('说明：\n```json\n' + content + '\n```'));
  const res = await post();
  assert.deepEqual(JSON.parse((await res.json()).content), expected);
  assert.equal(spy.mock.callCount(), 1);
});

test('normalize presentation fields without trusting extra model fields or changing card identity', () => {
  const row = { ...tarot.card_readings[0], card: ' 月亮牌 ', headline: null, slot: 'other' };
  const reading = parseReading(JSON.stringify({ ...tarot, card_readings: [row],
    insights: [' 观察 ', '', null], follow_up: '我可以先做什么', spreadId: 'other' }), input);
  assert.deepEqual(reading.insights, ['观察']);
  assert.equal(reading.follow_up, '我可以先做什么');
  assert.equal(reading.card_readings[0].card, '月亮');
  assert.equal(reading.card_readings[0].headline, '');
  assert.ok(!('slot' in reading.card_readings[0]) && !('spreadId' in reading));
  const sparse = parseReading(JSON.stringify({ ...tarot, insights: null, follow_up: null }), input);
  assert.deepEqual(sparse.insights, []);
  assert.equal(sparse.follow_up, '');
  const chart = parseReading(JSON.stringify({ ...joint, insights: null, follow_up: null,
    card_readings: [{ ...joint.card_readings[0], astro_note: null }] }),
    { ...input, route: 'tarot_and_natal_chart' });
  assert.deepEqual(chart.insights, []);
  assert.equal(chart.follow_up, '');
  assert.equal(chart.card_readings[0].astro_note, '');
});

test('reject wrong position, card, orientation, count, ordering and missing core text', () => {
  const row = tarot.card_readings[0];
  for (const change of [{ position: '未来' }, { card: '太阳' }, { orientation: '逆位' }, { interpretation: ' ' }]) {
    assert.throws(() => parseReading(JSON.stringify({ ...tarot, card_readings: [{ ...row, ...change }] }), input), /INVALID_SCHEMA/);
  }
  const second = { ...row, position: '建议', card: '太阳' };
  const two = { ...input, cards: [row, second] };
  for (const rows of [[row], [second, row], [row, row]]) {
    assert.throws(() => parseReading(JSON.stringify({ ...tarot, card_readings: rows }), two), /INVALID_SCHEMA/);
  }
  assert.throws(() => parseReading(JSON.stringify({ ...tarot, advice: null }), input), /INVALID_SCHEMA/);
});

test('one regeneration with the same messages, JSON mode and deadline for malformed output', async t => {
  for (const bad of [() => completion('{"advice":"未结束'), () => completion(''), () => completion('{}'),
    () => completion('{"a":1}{"b":2}'), () => new Response('not JSON')]) {
    const spy = t.mock.method(globalThis, 'fetch', async () => completion());
    spy.mock.mockImplementationOnce(bad);
    const res = await post();
    assert.equal(res.status, 200);
    assert.equal(spy.mock.callCount(), 2);
    const [first, second] = spy.mock.calls.map(call => call.arguments[1]);
    assert.equal(second.body, first.body);
    assert.equal(second.signal, first.signal);
    assert.deepEqual(parseReading((await res.json()).content, input), tarot);
    spy.mock.restore();
  }
});

test('only drop JSON mode on a format rejection, sharing the one retry budget', async t => {
  const spy = t.mock.method(globalThis, 'fetch', async () => completion());
  spy.mock.mockImplementationOnce(() => Response.json({ error: { message: 'unsupported response_format' } }, { status: 400 }));
  assert.equal((await post()).status, 200);
  const [first, second] = spy.mock.calls.map(call => JSON.parse(call.arguments[1].body));
  assert.deepEqual(first.response_format, { type: 'json_object' });
  delete first.response_format;
  assert.deepEqual(second, first);
  assert.equal(spy.mock.callCount(), 2);
});

test('never leak a failed response or issue a third call; do not retry auth, rate limits or explicit truncation', async t => {
  const log = t.mock.method(console, 'error', () => {});
  for (const [getResponse, code, calls] of [
    [() => completion('{"private": "unfinished'), 'INVALID_JSON', 2],
    [() => completion('{"private":true}'), 'INVALID_SCHEMA', 2],
    [() => new Response('private'), 'INVALID_RESPONSE', 2],
    [n => n === 1 ? new Response('json_object unsupported', { status: 422 }) : completion('bad'), 'INVALID_JSON', 2],
    [() => completion('private', 'length'), 'LENGTH', 1],
    [() => new Response('invalid request', { status: 400 }), 'UPSTREAM_HTTP', 1],
    [() => new Response('private', { status: 401 }), 'AUTH', 1],
    [() => new Response('private', { status: 429 }), 'RATE', 1],
  ]) {
    let count = 0;
    const spy = t.mock.method(globalThis, 'fetch', async () => getResponse(++count));
    const res = await post();
    assert.equal(res.status, code === 'RATE' ? 429 : 502);
    assert.deepEqual(await res.json(), { error: code });
    assert.equal(count, calls, code);
    spy.mock.restore();
  }
  for (const call of log.mock.calls) assert.doesNotMatch(call.arguments[0], /private|fake-test-key|今天关注什么/);
});

const deck = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8'));
function spreadInput(id, chart = false, english = false) {
  const positions = plans[id].slice(3).map(label => label.split('|')[english ? 1 : 0]);
  return {
    ...input, language: english ? 'English' : '中文', spread: { id, positions },
    cards: positions.map((position, i) => ({ position, card: deck[i][english ? 'en' : 'zh'],
      orientation: id === 'yn' ? (english ? 'No orientation' : '不分正逆位')
        : (english ? ['Upright', 'Reversed'] : ['正位', '逆位'])[i % 2] })),
    ...(chart ? { route: 'tarot_and_natal_chart', natal_chart: { time_known: false, placements: [] }, local_summary: {} } : {}),
  };
}

function segmentResponse(data) {
  const { card_readings: [row], ...summary } = data.natal_chart ? joint : tarot;
  const { segment, cards } = data;
  const selected = segment ? cards.slice(segment.from - 1, segment.to) : cards;
  if (segment) assert.deepEqual(segment.positions, selected.map(card => card.position));
  const continuation = segment?.from > 1;
  if (continuation) assert.deepEqual(segment.summary, summary);
  return completion(JSON.stringify({
    ...(continuation ? {} : summary),
    card_readings: selected.map(card => ({ ...row, ...card })),
  }));
}

test('each spread is covered in order across balanced batches, with full context on both routes', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    const data = JSON.parse(JSON.parse(opts.body).messages[1].content);
    calls.push(data);
    return segmentResponse(data);
  });
  for (const english of [false, true]) for (const chart of [false, true]) {
    for (const id of Object.keys(plans)) {
      calls.length = 0;
      const data = spreadInput(id, chart, english);
      const res = await post(data);
      assert.equal(res.status, 200, id);
      const reading = parseReading((await res.json()).content, data);
      assert.deepEqual(reading.card_readings.map(({ position, card, orientation }) => ({ position, card, orientation })), data.cards);
      assert.equal(reading.overview, (chart ? joint : tarot).overview);
      for (const { segment, ...context } of calls) assert.deepEqual(context, data);
      const ranges = calls.map(({ segment }) => segment ? [segment.from, segment.to] : null);
      if (id === 'repair') assert.deepEqual(ranges, [[1, 3], [4, 8], [9, 13]]);
      else if (id === 'reunion') assert.deepEqual(ranges, [[1, 4], [5, 10]]);
      else if (data.cards.length <= 5) assert.deepEqual(ranges, [null]);
      else assert.equal(ranges.length, 2);
    }
  }
});

test('retry only the failed batch and never return a partial reading', async t => {
  t.mock.method(console, 'error', () => {});
  const data = spreadInput('reunion');
  for (const scenario of ['recover', 'wrong cards', 'format fallback', 'length']) {
    const calls = [];
    const spy = t.mock.method(globalThis, 'fetch', async (_, opts) => {
      const payload = JSON.parse(opts.body);
      const request = JSON.parse(payload.messages[1].content);
      calls.push(request.segment.from);
      if (scenario === 'format fallback') {
        if (calls.length === 1) return new Response('unknown response_format', { status: 400 });
        assert.ok(!payload.response_format);
      }
      if (request.segment.from !== 1) {
        if (scenario === 'recover' && calls.length === 2) return completion('bad');
        if (scenario === 'wrong cards') request.cards[4].card = 'wrong';
        if (scenario === 'length') return completion('incomplete', 'length');
      }
      return segmentResponse(request);
    });
    const res = await post(data);
    if (scenario === 'wrong cards' || scenario === 'length') {
      assert.equal(res.status, 502);
      assert.deepEqual(await res.json(), { error: scenario === 'length' ? 'LENGTH' : 'INVALID_SCHEMA' });
    } else {
      assert.equal(res.status, 200);
      assert.equal(parseReading((await res.json()).content, data).card_readings.length, 10);
    }
    assert.deepEqual(calls, scenario === 'format fallback' ? [1, 1, 5] : scenario === 'length' ? [1, 5] : [1, 5, 5]);
    spy.mock.restore();
  }
});

test('split once after an explicit truncation on a smaller spread and do not retry again', async t => {
  t.mock.method(console, 'error', () => {});
  for (const failLast of [false, true]) {
    const data = spreadInput('after');
    const calls = [];
    const spy = t.mock.method(globalThis, 'fetch', async (_, opts) => {
      const request = JSON.parse(JSON.parse(opts.body).messages[1].content);
      calls.push(request.segment?.from);
      if (!request.segment) return completion('truncated', 'length');
      if (failLast && calls.length === 3) return completion('invalid');
      return segmentResponse(request);
    });
    const res = await post(data);
    assert.deepEqual(calls, [undefined, 1, 3]);
    if (failLast) assert.deepEqual(await res.json(), { error: 'INVALID_JSON' });
    else assert.equal(parseReading((await res.json()).content, data).card_readings.length, 5);
    spy.mock.restore();
  }
});

test('hide upstream errors and pass static requests through', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('confidential', { status: 401 }));
  assert.deepEqual(await (await post()).json(), { error: 'AUTH' });
  const homepage = await worker.fetch(new Request(origin), { ASSETS: { fetch: () => new Response('ok') } });
  assert.equal(await homepage.text(), 'ok');
});

function sse(content, size = 7, finish_reason = 'stop') {
  const encoder = new TextEncoder();
  const frames = [];
  for (let i = 0; i < content.length; i += size) {
    frames.push(`data: ${JSON.stringify({ choices: [{ delta: { content: content.slice(i, i + size) } }] })}\n\n`);
  }
  frames.push(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason }] })}\n\ndata: [DONE]\n\n`);
  // Split frames at awkward byte boundaries, like a real network would.
  const bytes = encoder.encode(frames.join(''));
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 13) controller.enqueue(bytes.slice(i, i + 13));
      controller.close();
    }
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}
async function events(res) {
  assert.match(res.headers.get('content-type'), /application\/x-ndjson/);
  return (await res.text()).split('\n').filter(Boolean).map(line => JSON.parse(line));
}
const streamPost = (data = input, overrides = {}) => post(data, overrides, { Accept: 'application/x-ndjson' });

test('scanner emits finished fields and cards from arbitrary chunks, tolerating raw newlines and escapes', async () => {
  const { createScanner } = await import('../server/reading-stream.js');
  const body = '```json\n{"conclusion":"引用 \\"{月亮}\\"","overview":"第一行\n第二行","insights":["核实","观察"],' +
    '"card_readings":[{"position":"a","card":"b","orientation":"c","interpretation":"}]"},{"position":"d"}],"advice":"问清楚","n":3}\n```';
  for (const size of [1, 2, 5, 17, body.length]) {
    const fields = {}, rows = [];
    const scan = createScanner({ onField: (k, v) => (fields[k] = v), onItem: (i, raw) => rows.push([i, JSON.parse(raw)]) });
    for (let i = 0; i < body.length; i += size) scan.push(body.slice(i, i + size));
    assert.deepEqual(Object.keys(fields), ['conclusion', 'overview', 'insights', 'card_readings', 'advice', 'n']);
    assert.equal(fields.conclusion, '引用 "{月亮}"');
    assert.equal(fields.overview, '第一行\n第二行');
    assert.deepEqual(fields.insights, ['核实', '观察']);
    assert.equal(fields.n, 3);
    assert.deepEqual(rows.map(([i, row]) => [i, row.position]), [[0, 'a'], [1, 'd']]);
    assert.equal(rows[0][1].interpretation, '}]');
  }
});

test('streaming readings emit live deltas and finished sections in order, including astro_lens', async t => {
  const data = spreadInput('three', true);
  const { card_readings: [row], ...summary } = joint;
  const full = { ...summary, card_readings: data.cards.map(card => ({ ...row, ...card })) };
  const spy = t.mock.method(globalThis, 'fetch', async () => sse(JSON.stringify(full)));
  const list = await events(await streamPost(data));
  assert.equal(JSON.parse(spy.mock.calls[0].arguments[1].body).stream, true);
  assert.equal(list[0].t, 'start');
  assert.ok(list.some(e => e.t === 'delta' && e.k === 'astro_lens'), 'Expected live delta for astro_lens');
  const kinds = list.filter(e => e.t !== 'ping' && e.t !== 'delta').map(e => e.t === 'field' ? e.k : e.t === 'card' ? 'card' + e.i : e.t);
  assert.deepEqual(kinds, ['start', 'conclusion', 'overview', 'astro_lens', 'insights', 'advice', 'follow_up', 'card0', 'card1', 'card2', 'done']);
  assert.deepEqual(list.find(e => e.t === 'field' && e.k === 'insights').v, joint.insights);
  assert.deepEqual(list.filter(e => e.t === 'card').map(e => e.v.card), data.cards.map(c => c.card));
  assert.deepEqual(parseReading(list.at(-1).content, data), full);
});

test('streamed large spreads pipeline parallel batches, retry only failed slices and hide upstream errors', async t => {
  t.mock.method(console, 'error', () => {});
  const data = spreadInput('repair');
  let failedBatch1Once = false;
  const seenFroms = [];
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    const request = JSON.parse(JSON.parse(opts.body).messages[1].content);
    seenFroms.push(request.segment.from);
    if (request.segment.from === 4 && !failedBatch1Once) {
      failedBatch1Once = true;
      return sse('{"card_readings":[{"private":"broken"');
    }
    const done = await segmentResponse(request).json();
    return sse(done.choices[0].message.content, 23);
  });
  const list = await events(await streamPost(data));
  assert.deepEqual(seenFroms.sort((a, b) => a - b), [1, 4, 4, 9]);
  assert.deepEqual(list.filter(e => e.t === 'retry'), [{ t: 'retry', from: 3, to: 8 }]);
  const cardsSeen = [...new Set(list.filter(e => e.t === 'card').map(e => e.i))].sort((a, b) => a - b);
  assert.deepEqual(cardsSeen, data.cards.map((_, i) => i));
  assert.equal(parseReading(list.at(-1).content, data).card_readings.length, 13);

  t.mock.method(globalThis, 'fetch', async () => new Response('private', { status: 401 }));
  const failed = await events(await streamPost());
  assert.deepEqual(failed.at(-1), { t: 'error', code: 'AUTH' });
  assert.doesNotMatch(JSON.stringify(failed), /private/);
});

test('structured traditional astro-tarot context is accepted and parallel batches overlap in flight', async t => {
  const data = {
    ...spreadInput('reunion', true),
    natal_chart: {
      time_known: true,
      placements: [{ body: '金星', sign: '天秤', house: 7 }],
      houses: [{ house: 7, sign: '天秤', domain: '伙伴关系' }],
      aspects: [{ a: '金星', aspect: '拱相', b: '月亮', orb: 1.2 }],
      focus: { theme: '感情与恋爱', planets: ['金星 · 天秤 · 第 7 宫'], houses: ['第 7 宫(伙伴关系) · 天秤'] },
      element_balance: { spread: { Fire: 3, Earth: 2, Air: 3, Water: 2 }, natal: { Fire: 1, Earth: 2, Air: 2, Water: 1 }, dignities: [] },
      card_astro_links: [{ position: '现状', card: '愚人', book_t: '风', element: '风', matches: [] }],
      active_transit: { transit_planet: '金星', aspect: '合相', natal_planet: '金星', angle: 0, orb: 0.8 },
    },
  };
  let batch0Open = false;
  let overlapped = false;
  const gate = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    const request = JSON.parse(JSON.parse(opts.body).messages[1].content);
    const done = await segmentResponse(request).json();
    const content = done.choices[0].message.content;
    if (request.segment.from === 1) {
      batch0Open = true;
      const cut = content.indexOf('"card_readings":[') + '"card_readings":['.length;
      const enc = new TextEncoder();
      return new Response(new ReadableStream({
        async start(controller) {
          controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: content.slice(0, cut) } }] })}\n\n`));
          await gate.promise;
          controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: content.slice(cut) } }] })}\n\n`));
          controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`));
          batch0Open = false;
          controller.close();
        }
      }), { headers: { 'Content-Type': 'text/event-stream' } });
    }
    if (batch0Open) overlapped = true;
    gate.resolve();
    return sse(content, 40);
  });
  const list = await events(await streamPost(data));
  assert.equal(overlapped, true, 'Expected continuation batch to launch before Batch 0 finished its cards');
  assert.equal(parseReading(list.at(-1).content, data).card_readings.length, 10);
});
