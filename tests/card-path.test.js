import test from 'node:test';
import assert from 'node:assert/strict';
import { cardPath, nearestCard, stackedDeck } from '../src/features/card-path.js';

test('a wide table keeps the fan, narrow tables wrap according to card count', () => {
  assert.equal(cardPath(680, 78, false), null);
  assert.equal(cardPath(410, 22, true), null);
  assert.equal(cardPath(410, 78, true), null);
});

test('all folded cards have reachable centers, including both turns', () => {
  for (const w of [230, 275, 320, 390, 430]) {
    const path = cardPath(w, 27, true);
    assert.equal(path.points.length, 27);
    path.points.forEach(({x,y,angle}, i) => {
      const half = (Math.abs(Math.cos(angle))*path.width + Math.abs(Math.sin(angle))*path.height)/2;
      assert.ok(x >= half && x <= w-half && y > 0 && y < path.extent);
      assert.equal(nearestCard(path, x, y), i);
      assert.notEqual(nearestCard(path, x, y, [i]), i);
    });
  }
});

test('full decks never wrap into an S and phone stacks fit the table', () => {
  for (const w of [230, 358, 390, 600, 768, 850, 1024]) {
    assert.equal(cardPath(w, 78, true), null);
    const {points, width, height, extent} = stackedDeck(w);
    assert.equal(points.length, 78);
    for (const {x,y,angle} of points) {
      const half = (width * Math.cos(angle) + height * Math.abs(Math.sin(angle))) / 2;
      assert.ok(x >= half && x + half <= w);
      assert.ok(y >= height / 2 && y + height / 2 <= extent);
    }
  }
});
