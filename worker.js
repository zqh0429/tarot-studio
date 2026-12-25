import { batchMessages, readingBatches } from './server/reading-batches.js';
import { createScanner, readCompletion, streamEvents } from './server/reading-stream.js';
import { parseJSON, parseReading, parseRow } from './src/features/tarot/reading-response.js';
import { handlePair } from './server/pair-api.js';
import { pairMessages, parsePair } from './server/pair-reading.js';
export { PairRoom } from './server/pair-room.js';

const model = 'deepseek-v4.1-flash-1214';
const endpoint = 'https://wochovy.cc/v1/chat/completions';
const reply = (status, data) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' }
});
const fail = (status, error) => reply(status, { error });
const nonempty = value => typeof value === 'string' && !!value.trim();
const object = value => value && typeof value === 'object' && !Array.isArray(value);

function valid(data) {
  if (!object(data)) return false;
  const { route, language, topic, question, cards, spread, natal_chart: chart } = data;
  const fields = ['route', 'language', 'topic', 'question', 'spread', 'cards'];
  if (route === 'tarot_and_natal_chart') {
    fields.push('local_summary', 'natal_chart');
    const allowed = ['placements', 'time_known'];
    if (chart?.time_known === true) allowed.push('houses', 'aspects');
    if (!object(data.local_summary) || typeof chart?.time_known !== 'boolean' ||
        !Array.isArray(chart.placements) || Object.keys(chart).some(k => !allowed.includes(k))) return false;
  } else if (route !== 'tarot_only') return false;
  return Object.keys(data).every(k => fields.includes(k)) &&
    ['中文', 'English'].includes(language) && typeof topic === 'string' && nonempty(question) &&
    nonempty(spread?.id) && Array.isArray(spread.positions) && Array.isArray(cards) &&
    cards.length > 0 && cards.length <= 78 && spread.positions.length === cards.length &&
    cards.every((c, i) => nonempty(c?.position) && c.position === spread.positions[i] &&
      nonempty(c.card) && nonempty(c.orientation));
}

async function readInput(request, limit = 98304) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json' ||
      !request.body) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > bytes.length) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
}

async function rejectsJSONMode(response) {
  if (![400, 422].includes(response.status)) return false;
  const detail = await response.text();
  return /response[_ -]?format|json[_ -]?(?:mode|object)/i.test(detail);
}

async function complete(data, key, clientSignal, pair = false, emit = null) {
  const started = Date.now();
  const controller = new AbortController();
  const { signal } = controller;
  const abort = () => controller.abort();
  // Live readings stream tokens: abort only when the provider goes quiet, not
  // because a large spread legitimately needs longer to write.
  const live = !!emit && !pair;
  let batches = readingBatches(data.cards.length);
  let timer = setTimeout(abort, live ? 300000 : batches.length * 100000);
  let idle;
  const tick = () => {
    if (!live) return;
    clearTimeout(idle);
    idle = setTimeout(abort, 60000);
  };
  clientSignal?.addEventListener('abort', abort, { once: true });
  let stage = 'prepare';
  const diagnostic = (code, status, extra = {}) => {
    console.error(JSON.stringify({ event: 'reading_upstream_error', code, stage, endpoint, model, elapsedMs: Date.now() - started, ...extra }));
    return fail(status, code);
  };
  try {
    const payload = { model, max_tokens: 8192, response_format: { type: 'json_object' } };
    if (live) payload.stream = true;
    let summary;
    const rows = [];
    stage = 'headers';
    if (!/^[\x21-\x7e]+$/.test(key)) return diagnostic('INVALID_KEY_FORMAT', 503);
    const headers = new Headers({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + key });
    // Every batch shares one extra attempt; never repeat an accepted batch.
    let retryAvailable = true;
    for (let index = 0; index < batches.length;) {
      if (clientSignal?.aborted || signal.aborted) return fail(504, 'TIMEOUT');
      const batch = batches[index];
      payload.messages = pair ? pairMessages(data) : batchMessages(data, batch, summary);
      stage = 'fetch';
      tick();
      const response = await fetch(endpoint, {
        method: 'POST', redirect: 'manual', signal, headers, body: JSON.stringify(payload)
      });
      if (response.status >= 300 && response.status < 400) {
        return diagnostic('UPSTREAM_REDIRECT', 502, { upstreamStatus: response.status });
      }
      if (!response.ok) {
        if (retryAvailable && await rejectsJSONMode(response)) {
          retryAvailable = false;
          delete payload.response_format;
          continue;
        }
        const code = { 401: 'AUTH', 403: 'DENIED', 404: 'MODEL', 429: 'RATE' }[response.status];
        return diagnostic(code || 'UPSTREAM_HTTP', response.status === 429 ? 429 : 502, { upstreamStatus: response.status });
      }
      stage = 'decode';
      try {
        const first = index === 0;
        const scan = live && createScanner({
          onField(k, v) {
            if (!first || k === 'card_readings') return;
            const value = typeof v === 'string' ? v.trim()
              : Array.isArray(v) ? v.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()) : null;
            if (value?.length) emit({ t: 'field', k, v: value });
          },
          onItem(j, raw) {
            const i = batch.start + j;
            if (i >= batch.end) return;
            try {
              emit({ t: 'card', i, v: parseRow(parseJSON(raw), data.cards[i], data) });
            } catch { /* The final validation decides whether to retry. */ }
          },
        });
        const choice = await readCompletion(response, scan ? delta => scan.push(delta) : null, tick);
        if (choice.finish === 'length') {
          if (pair || !retryAvailable || batches.length > 1 || data.cards.length < 2) return diagnostic('LENGTH', 502);
          retryAvailable = false;
          batches = readingBatches(data.cards.length, true);
          if (live) emit({ t: 'retry', from: 0 });
          else {
            clearTimeout(timer);
            timer = setTimeout(abort, Math.max(0, 200000 - (Date.now() - started)));
          }
          continue;
        }
        stage = 'validate';
        if (pair) return reply(200, parsePair(choice.content, data));
        const cards = data.cards.slice(batch.start, batch.end);
        const { card_readings, ...overview } = parseReading(choice.content,
          { ...data, cards }, { detailsOnly: index > 0 });
        if (index === 0) summary = overview;
        rows.push(...card_readings);
        index++;
      } catch (error) {
        const code = error instanceof SyntaxError ? 'INVALID_RESPONSE' : error.message;
        if (!['INVALID_RESPONSE', 'EMPTY_RESPONSE', 'INVALID_JSON', 'INVALID_SCHEMA'].includes(code)) throw error;
        if (!retryAvailable) return diagnostic(code, 502);
        retryAvailable = false;
        if (live) emit({ t: 'retry', from: batch.start });
      }
    }
    return reply(200, { content: JSON.stringify({ ...summary, card_readings: rows }) });
  } catch (error) {
    const name = ['TypeError', 'SyntaxError', 'AbortError', 'ReferenceError', 'RangeError'].includes(error?.name) ? error.name : 'Error';
    const message = String(error?.message || '');
    const reason = /header|byte.?string|latin.?1/i.test(message) ? 'HEADER_INVALID' :
      /redirect/i.test(message) ? 'REDIRECT' :
      /dns|resolve/i.test(message) ? 'DNS' :
      /tls|ssl|certificate/i.test(message) ? 'TLS' :
      /signal|abort/i.test(message) ? 'SIGNAL' :
      /connect|network|fetch/i.test(message) ? 'CONNECTION' : 'UNKNOWN';
    return diagnostic(signal?.aborted ? 'TIMEOUT' : stage === 'prepare' ? 'PREPARE_FAILED' : stage === 'decode' ? 'INVALID_RESPONSE' : 'UPSTREAM_NETWORK', signal?.aborted ? 504 : 502, { exceptionType: name, reason });
  } finally {
    clearTimeout(timer);
    clearTimeout(idle);
    clientSignal?.removeEventListener('abort', abort);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname.startsWith('/api/pair/')) return handlePair(request, env, readInput, complete);
    if (url.pathname !== '/api/reading') return fail(404, 'NOT_FOUND');
    const key = env.WOCHOVY_API_KEY?.trim();
    const access = env.READING_ACCESS_CODE?.trim();
    if (request.method === 'GET') return reply(200, { configured: !!key, model, restricted: !!access });
    if (request.method !== 'POST') return fail(405, 'METHOD');
    if (request.headers.get('Origin') !== url.origin) return fail(403, 'ORIGIN');
    if (!key) return fail(503, 'KEY_REQUIRED');
    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    const result = await env.READING_LIMIT.limit({ key: ip });
    if (!result.success) return fail(429, 'RATE');
    if (access && request.headers.get('X-Reading-Code') !== access) return fail(403, 'ACCESS_REQUIRED');
    const data = await readInput(request).catch(() => null);
    if (!valid(data)) return fail(400, 'BAD_INPUT');
    // Clients that accept NDJSON get each section as soon as it is written.
    if (request.headers.get('Accept')?.includes('application/x-ndjson')) {
      return streamEvents(emit => complete(data, key, request.signal, false, emit));
    }
    return complete(data, key, request.signal);
  }
};
