import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { birthCities, cityGroups } from '../src/features/astrology/cities.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('cityGroups partitions birthCities completely without gaps or overlaps', () => {
  let cursor = 0;
  for (const [label, start, end] of cityGroups) {
    assert.match(label, /^[^|]+\|[^|]+$/);
    assert.equal(start, cursor);
    assert.ok(end > start);
    cursor = end;
  }
  assert.equal(cursor, birthCities.length);
  for (const [zh, en, lat, lon] of birthCities) {
    assert.ok(zh.trim() && en.trim());
    assert.ok(Math.abs(lat) < 90 && Math.abs(lon) <= 180);
  }
});

test('profile form exposes unknown-time toggle and city filter alongside required IDs', () => {
  const html = read('index.html');
  for (const id of [
    'birthForm',
    'birthDate',
    'birthTime',
    'unknownTime',
    'citySearch',
    'birthCity',
    'autoJoint',
    'buildSky',
    'chartResult',
    'jointTools',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing #${id}`);
  }
});

test('light-theme joint toggle track remains distinct from its knob and card surface', () => {
  const css = read('src/features/astrology/cosmos.css');
  const track = css.match(/#jointToggle\s*\{[^}]*background:\s*([^;]+);/);
  const knob = css.match(/#jointToggle:before\s*\{[^}]*background:\s*([^;]+);/);
  assert.ok(track && knob, 'Expected #jointToggle and #jointToggle:before background declarations');
  assert.notEqual(track[1].trim().toLowerCase(), knob[1].trim().toLowerCase());
});

test('astrology reflection avoids blunt no-direct-match copy and intent controls stay unlocked', () => {
  const cosmos = read('src/features/astrology/cosmos.js');
  assert.doesNotMatch(cosmos, /主题对照 · 无直接对应|相关星体没有直接对应/);
  const controls = read('src/features/tarot/controls.js');
  assert.match(controls, /menu\.disabled = false/);
  assert.match(controls, /b\.disabled = false/);
  assert.match(controls, /\$\('question'\)\.disabled = false/);
  const starJar = read('src/features/star-jar.js');
  for (const tone of ['rose:', 'blue:', 'sand:']) {
    assert.ok(starJar.includes(tone), `Missing ${tone} palette in star-jar.js`);
  }
  assert.match(starJar, /JAR_CAPACITY\s*=\s*10\b/, 'Star jar should fill in ~10s (10 stars)');
  const readingAI = read('src/features/tarot/reading-ai.js');
  assert.match(readingAI, /mountStarJar\(sky,\s*\{compact:true,backdrop:true/);
  const closeHandler = readingAI.match(/dialog\.addEventListener\('close',[\s\S]*?\}\);/);
  assert.ok(closeHandler && !closeHandler[0].includes('cancel()'), 'Closing dialog must keep AI generation running in background');
});

test('waiting for an AI reading keeps its controls anchored to the viewport', () => {
  const css = read('src/features/tarot/reading-ai.css');
  const theme = read('src/styles/mucha.css');
  assert.match(css, /#readingDialog\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;/);
  assert.doesNotMatch(theme, /#readingDialog[^{]*\{[^}]*position:\s*(relative|absolute)/);
  assert.match(css, /#readingBody\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto/);
  assert.match(theme, /\.starJarWrap\.backdrop\s*\{[^}]*pointer-events:\s*none/);
});
