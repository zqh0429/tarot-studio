import test from 'node:test';
import assert from 'node:assert/strict';
import { cardPath, nearestCard } from '../src/features/card-path.js';

test('a wide table keeps the fan, narrow tables wrap according to card count', () => {
  assert.equal(cardPath(680, 78, false), null);
  assert.equal(cardPath(410, 22, true), null);
  assert.ok(cardPath(410, 78, true));
});

test('all folded cards have reachable centers, including both turns', () => {
  for (const w of [230, 275, 320, 390, 430, 768]) {
    const path = cardPath(w, 78, true);
    assert.equal(path.points.length, 78);
    path.points.forEach(({x,y,angle}, i) => {
      const half = (Math.abs(Math.cos(angle))*path.width + Math.abs(Math.sin(angle))*path.height)/2;
      assert.ok(x >= half && x <= w-half && y > 0 && y < path.extent);
      assert.equal(nearestCard(path, x, y), i);
      assert.notEqual(nearestCard(path, x, y, [i]), i);
    });
  }
});
