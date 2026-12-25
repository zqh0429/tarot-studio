import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fanLayer } from '../src/features/fan-order.js';

test('all 78 previews stay below their right neighbour, only dealt cards move above', () => {
  const layers = Array.from({length:78}, (_, i) => Number(fanLayer(i)));
  for (let i=1; i<78; i++) assert.ok(layers[i] > layers[i-1]);
  assert.ok(Number(fanLayer(0,0)) > layers.at(-1));
});

test('both fans delegate stacking to fanLayer and never override it on hover', () => {
  for (const path of ['features/fan.js','features/tarot/draw-table.js']) {
    const code = readFileSync(new URL('../src/'+path, import.meta.url),'utf8');
    assert.equal(code.match(/\.style\.zIndex\s*=/g)?.length,1,path);
    assert.match(code,/\.style\.zIndex\s*=\s*fanLayer\(/);
  }
  for (const path of ['features/fan.js','styles/rose.css','styles/main.css','styles/atelier.css']) {
    const code = readFileSync(new URL('../src/'+path, import.meta.url),'utf8');
    assert.doesNotMatch(code,/\.leaf\.hot\s*\{[^}]*z-index/i);
  }
});
