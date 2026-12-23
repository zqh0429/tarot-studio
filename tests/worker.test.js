import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { systemPrompt } from '../server/reading-prompts.js';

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
    { route: 'tarot_and_natal_chart', natal_chart: { time_known: false, placements: [], houses: [] }, local_summary: {} }]) {
    assert.equal((await post({ ...input, ...bad })).status, 400);
  }
  assert.equal(spy.mock.callCount(), 0);
});

for (const data of [input, { ...input, language: 'English', route: 'tarot_and_natal_chart',
  natal_chart: { time_known: false, placements: [] }, local_summary: {} }]) {
  test(data.route + ' uses the existing prompt and server key', async t => {
    const spy = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ choices: [{ message: { content: 'result' } }] }));
    const res = await post(data, { READING_ACCESS_CODE: 'private' }, { 'X-Reading-Code': 'private' });
    assert.deepEqual(await res.json(), { content: 'result' });
    const [endpoint, opts] = spy.mock.calls[0].arguments;
    assert.equal(endpoint, 'https://wochovy.cc/v1/chat/completions');
    assert.equal(new Headers(opts.headers).get('Authorization'), 'Bearer fake-test-key');
    assert.deepEqual(JSON.parse(opts.body).messages, [
      { role: 'system', content: systemPrompt(data.route, data.language) },
      { role: 'user', content: JSON.stringify(data) }
    ]);
  });
}

test('hide upstream errors and pass static requests through', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('confidential', { status: 401 }));
  assert.deepEqual(await (await post()).json(), { error: 'AUTH' });
  const homepage = await worker.fetch(new Request(origin), { ASSETS: { fetch: () => new Response('ok') } });
  assert.equal(await homepage.text(), 'ok');
});
