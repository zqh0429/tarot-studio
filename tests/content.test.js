import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import en from '../src/locales/en.js';
import zh from '../src/locales/zh.js';
import { allSpreads, plans, prompts, themes } from '../src/features/tarot/spreads.js';
import { getReading, state } from '../src/core/state.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const data = (name) => JSON.parse(read('data/' + name + '.json'));

test('language packs have matching keys, array lengths and placeholders', () => {
  function check(a, b, key) {
    if (typeof a === 'string') {
      assert.equal(typeof b, 'string', key);
      const tokens = (s) => (s.match(/\{\w+\}/g) || []).sort();
      assert.deepEqual(tokens(a), tokens(b), key);
      assert.equal(Boolean(a.trim()), Boolean(b.trim()), key);
      return;
    }
    assert.equal(Array.isArray(a), Array.isArray(b), key);
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), key);
    for (const k of Object.keys(a)) check(a[k], b[k], key + '.' + k);
  }
  check(en, zh, 'locale');
  for (const [, key] of read('index.html').matchAll(/data-sky="([^"]+)"/g)) {
    assert.ok(en.profile[key], key);
  }
  assert.equal(en.topics.length, themes.length);
  assert.equal(en.actions.length, themes.length);
  assert.ok(en.answers.pages.length >= 64, 'Keep existing bookmark indices');
});

test('site fallback snapshots match the GitHub knowledge sources', () => {
  for (const file of ['cards.json', 'waite.json']) {
    assert.ok(read(file) === read('data/' + file), file + ' is stale. Run npm run sync:data');
  }
});

test('78 card IDs match historical notes, correspondences, themes and both decks', () => {
  const cards = data('cards');
  const notes = data('waite').cards;
  const book = data('book-t').cards;
  const topics = data('themes').cards;
  assert.equal(cards.length, 78);
  for (const [id, card] of cards.entries()) {
    assert.equal(card.id, id);
    assert.equal(notes[id].id, id);
    assert.equal(notes[id].en, card.en);
    assert.equal(book[id].id, id);
    assert.ok(topics[id].themes);
    for (const field of ['en', 'zh', 'up', 'rev', 'zup', 'zrev', 'art', 'num']) {
      assert.ok(card[field].trim(), id + ' ' + field);
    }
    for (const lang of ['en', 'zh']) {
      assert.ok(notes[id].upright[lang] && notes[id].reversed[lang] && book[id].meaning[lang]);
    }
    for (const number of [id, id + cards.length]) {
      for (const dir of ['art/', 'art/thumb/']) {
        const file = dir + number + '.webp';
        assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
      }
    }
  }
});

test('spread IDs, bilingual positions, prompts and interaction slots agree', () => {
  const links = data('interactions').spreads;
  assert.deepEqual([...allSpreads].sort(), Object.keys(plans).sort());
  for (const id of themes.flat()) assert.ok(plans[id], id);
  for (const [id, [title, intro, layout, ...positions]] of Object.entries(plans)) {
    assert.equal(layout.length, positions.length, id);
    if (prompts[id]) assert.equal(prompts[id].length, layout.length, id);
    for (const text of [title, intro, ...positions, ...(prompts[id] || [])]) {
      assert.match(text, /^[^|]+\|[^|]+$/, id);
    }
    if (layout.length === 1) continue;
    const slots = new Set(links[id].links.flatMap((link) => link.slots));
    assert.deepEqual(slots, new Set(layout.map((_, i) => i + 1)), id);
  }
});

test('journal preserves draw order and bilingual readings without storing the offered deck', () => {
  const offered = [
    { id: 2, rev: false },
    { id: 1, rev: true },
    { id: 5, rev: null },
  ];
  const reading = { plan: 'trade', weave: { en: { focus: 'A' }, zh: { focus: '甲' } } };
  const previous = { ...state };
  try {
    state.session = { ...reading, offered };
    state.selected = [2, 0];
    assert.deepEqual(getReading(), { ...reading, picks: [offered[2], offered[0]] });
  } finally {
    Object.assign(state, previous);
  }
});
