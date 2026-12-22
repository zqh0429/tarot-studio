import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import zh from '../src/locales/zh.js';
import en from '../src/locales/en.js';
import {
  volumes,
  bookmarkKey,
  readMarks,
  createDraw,
  localPage,
  dateKey,
  snapshot,
  entries,
  writeLocal,
} from '../src/features/answers/pages.js';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const data = JSON.parse(read('data/answers.json'));

test('each volume has stable page IDs, answers, prompts and provenance in both languages', () => {
  assert.deepEqual(Object.keys(data), volumes);
  for (const [lang, pack] of Object.entries({ en, zh })) {
    const a = pack.answers;
    assert.equal(a.pages.length, data.classic.length);
    assert.equal(a.volumes.length, volumes.length);
    assert.equal(a.openings.length, volumes.length);
    for (const [i, v] of volumes.entries()) {
      const pages = data[v],
        unique = new Set();
      assert.ok(pages.length >= [128, 12, 22, 12, 12, 12, 12][i]);
      for (const [j, row] of pages.entries()) {
        assert.equal(row.id, j + 1);
        const p = localPage(data, v, j + 1, a, lang);
        for (const s of [p.quote, p.prompt, p.source, p.origin])
          assert.ok(s.trim(), v + ' ' + p.id);
        assert.ok(!unique.has(p.quote), p.quote);
        unique.add(p.quote);
        if (v === 'cinema') assert.ok(Number.isInteger(row.afi) && row.afi > 0 && row.afi <= 100);
        if (v === 'literature') assert.ok(row.gutenberg > 0);
        if (['cinema', 'literature', 'east'].includes(v))
          assert.equal(p.original, row.text[v === 'east' ? 'zh' : 'en']);
      }
    }
  }
});
test('existing classic bookmarks survive, invalid and overlapping theme keys do not collide', () => {
  for (const [a, hash] of [
    [zh, 'c240173669932b19f7116d18b3e7047cf0dd54bbad2e6b460454597deb5159ae'],
    [en, '1c87d8491e62264c2f96d51e4511602c910e9cbad357232fbf230080863fb32e'],
  ]) {
    assert.equal(
      createHash('sha256')
        .update(JSON.stringify(a.answers.pages.slice(0, 64)))
        .digest('hex'),
      hash,
    );
  }
  assert.deepEqual(
    [
      ...readMarks(
        [0, 63, -1, null, 0, '0', 9999, 'east:1', 'cinema:1', 'moon:0', 'tarot:xx', 'other:1'],
        data,
      ).keys(),
    ],
    [0, 63, 'east:1', 'cinema:1'],
  );
  for (const v of volumes)
    for (const { id } of data[v]) {
      const key = bookmarkKey(v, id);
      assert.deepEqual(readMarks([key], data).get(key), { volume: v, id });
    }
});
test('shuffle cycles visit every page once with no immediate repeats across cycles', () => {
  const draw = createDraw();
  for (const v of volumes) {
    let prev;
    for (let pass = 0; pass < 3; pass++) {
      const seen = new Set();
      for (const _ of data[v]) {
        const id = draw(v, data[v], prev);
        assert.notEqual(id, prev);
        seen.add(id);
        prev = id;
      }
      assert.equal(seen.size, data[v].length);
    }
  }
});
test('editing day, page and answer preserves the dated source snapshot and storage fallback', () => {
  const p = localPage(data, 'cinema', 1, zh.answers, 'zh');
  const d = snapshot(p, dateKey(new Date(2026, 0, 2, 0, 4)), 'zh');
  assert.deepEqual([d.date, d.num, d.quote], ['2026-01-02', '001', p.quote]);
  Object.assign(d, { date: '2026-01-01', num: '012', quote: '个人改写', later: '后来' });
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, s) => storage.set(k, s),
  };
  try {
    assert.ok(writeLocal('answerJournal', [d]));
    assert.deepEqual(entries()[0].original, { ...p, date: '2026-01-02', lang: 'zh' });
    assert.equal(entries()[0].later, '后来');
    assert.equal(storage.has('arcana.journal'), false);
    globalThis.localStorage.setItem = () => {
      throw new Error('quota exceeded');
    };
    assert.equal(writeLocal('answerJournal', []), false);
    assert.deepEqual(entries(), []);
  } finally {
    delete globalThis.localStorage;
  }
});
test('book controls have unique IDs and translated labels', () => {
  const html = read('index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, key] of html.matchAll(/data-book="([^"]+)"/g))
    assert.ok(zh.answers[key] && en.answers[key], key);
  for (const file of ['art', 'book', 'feedback', 'diary']) {
    for (const [, key] of read('src/features/answers/' + file + '.js').matchAll(
      /(?:\$|set)\('([a-zA-Z]+)'[,)]/g,
    ))
      assert.ok(ids.includes(key), key);
  }
});
