import { parseJSON } from '../src/features/tarot/reading-response.js';

// Incremental scanner for the model's single top-level JSON object.
// Each character is visited once, so long readings stay cheap on Worker CPU.
// onField(key, value) fires when a top-level value is complete;
// onItem(index, raw) fires for every finished object inside "card_readings".
export function createScanner({ onField, onItem }) {
  let buf = '',
    pos = 0,
    started = false,
    depth = 0,
    inString = false,
    escape = false,
    expectKey = true,
    key = null,
    keyStart = -1,
    valueStart = -1,
    inRows = false,
    itemStart = -1,
    item = 0;
  function finishValue(end) {
    const raw = buf.slice(valueStart, end).trim();
    valueStart = -1;
    if (!raw || key === null) return;
    let value;
    try {
      // Wrapping lets parseJSON repair raw control characters inside strings.
      value = parseJSON(`{"v":${raw}}`).v;
    } catch {
      return;
    }
    onField?.(key, value);
  }
  function readKey(end) {
    const raw = buf.slice(keyStart, end);
    keyStart = -1;
    try {
      key = JSON.parse(raw);
    } catch {
      key = raw.slice(1, -1);
    }
  }
  return {
    push(chunk) {
      buf += chunk;
      for (; pos < buf.length; pos++) {
        const c = buf[pos];
        if (!started) {
          if (c === '{') {
            started = true;
            depth = 1;
          }
          continue;
        }
        if (depth === 0) return;
        if (inString) {
          if (escape) escape = false;
          else if (c === '\\') escape = true;
          else if (c === '"') {
            inString = false;
            if (depth === 1) {
              if (keyStart >= 0) readKey(pos + 1);
              else if (valueStart >= 0) finishValue(pos + 1);
            }
          }
          continue;
        }
        if (c === '"') {
          inString = true;
          if (depth === 1) {
            if (expectKey) keyStart = pos;
            else if (valueStart < 0) valueStart = pos;
          }
          continue;
        }
        if (depth === 1) {
          if (/\s/.test(c)) continue;
          if (c === ':') expectKey = false;
          else if (c === ',') {
            if (valueStart >= 0) finishValue(pos);
            expectKey = true;
            key = null;
          } else if (c === '}') {
            if (valueStart >= 0) finishValue(pos);
            depth = 0;
            return;
          } else if (c === '{' || c === '[') {
            if (valueStart < 0) valueStart = pos;
            depth = 2;
            inRows = c === '[' && key === 'card_readings';
            item = 0;
          } else if (valueStart < 0 && !expectKey) valueStart = pos;
          continue;
        }
        if (c === '{' || c === '[') {
          depth++;
          if (inRows && depth === 3 && c === '{') itemStart = pos;
        } else if (c === '}' || c === ']') {
          if (inRows && depth === 3 && c === '}' && itemStart >= 0) {
            onItem?.(item++, buf.slice(itemStart, pos + 1));
            itemStart = -1;
          }
          depth--;
          if (depth === 1) {
            inRows = false;
            finishValue(pos + 1);
          }
        }
      }
    },
  };
}

// Read an OpenAI-compatible completion. Server-sent events are consumed as they
// arrive; a plain JSON body (providers that ignore `stream`) is handled the same way.
export async function readCompletion(response, onDelta, onActivity) {
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/event-stream')) {
    const choice = (await response.json())?.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content === 'string' && content) onDelta?.(content);
    return { content, finish: choice?.finish_reason };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '',
    content = '',
    finish = null,
    done = false;
  function handle(line) {
    line = line.trim();
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (data === '[DONE]') {
      done = true;
      return;
    }
    const json = JSON.parse(data);
    if (json?.error) throw Error('INVALID_RESPONSE');
    const choice = json?.choices?.[0];
    const delta = choice?.delta?.content ?? choice?.message?.content ?? '';
    if (typeof delta === 'string' && delta) {
      content += delta;
      onDelta?.(delta);
    }
    if (choice?.finish_reason) finish = choice.finish_reason;
  }
  while (!done) {
    const { value, done: end } = await reader.read();
    if (end) break;
    onActivity?.();
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) {
      handle(line);
      if (done) break;
    }
  }
  if (!done) {
    pending += decoder.decode();
    if (pending) handle(pending);
  } else reader.cancel().catch(() => {});
  return { content, finish };
}

const ndjson = { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' };

// Wrap a completion runner as a newline-delimited JSON event stream.
// run(emit) must resolve to the regular JSON Response of the reading API.
export function streamEvents(run, ping = 10000) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  let open = true;
  const emit = (event) => {
    if (!open) return;
    writer.write(encoder.encode(JSON.stringify(event) + '\n')).catch(() => {
      open = false;
    });
  };
  const timer = setInterval(() => emit({ t: 'ping' }), ping);
  (async () => {
    emit({ t: 'start' });
    const response = await run(emit);
    const body = await response.json();
    emit(response.ok ? { t: 'done', content: body.content } : { t: 'error', code: body.error });
  })()
    .catch(() => emit({ t: 'error', code: 'UPSTREAM_NETWORK' }))
    .finally(() => {
      clearInterval(timer);
      open = false;
      writer.close().catch(() => {});
    });
  return new Response(readable, { headers: ndjson });
}
