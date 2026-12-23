import test from 'node:test';
import assert from 'node:assert/strict';
import { allSpreads, plans, prompts } from '../src/features/tarot/spreads.js';
import { bindReading, detailsFor, spreadSlots } from '../src/features/tarot/reading-slots.js';

function sample(plan) {
  const picks = plans[plan][2].map((_, i) => ({ id: 21 - i, rev: plan === 'yn' ? null : !!(i % 2) }));
  const reading = { plan, picks };
  const card_readings = plans[plan].slice(3).map((position) => ({ position }));
  return { ...reading, ai: bindReading(reading, { card_readings }) };
}

test('each spread binds the same logical slots to its prompts, draw and saved details', () => {
  for (const plan of allSpreads) {
    const reading = sample(plan);
    const slots = spreadSlots(plan, reading.picks);
    const saved = JSON.parse(JSON.stringify(reading));
    saved.ai.card_readings.reverse();
    const rows = detailsFor(saved);
    slots.forEach((slot, i) => {
      assert.equal(slot.label, plans[plan][3 + i]);
      assert.equal(slot.prompt, prompts[plan]?.[i]);
      assert.equal(rows[i].position, slot.label);
      assert.equal(rows[i].cardId, reading.picks[i].id);
      assert.equal(rows[i].reversed, reading.picks[i].rev);
    });
  }
});

test('equal card counts cannot substitute one spread, pick or orientation for another', () => {
  const reading = sample('three');
  for (const plan of ['time', 'triangle']) assert.equal(detailsFor({ ...reading, plan }), null);
  assert.equal(detailsFor({ ...reading, picks: [...reading.picks].reverse() }), null);
  reading.picks[0].rev = !reading.picks[0].rev;
  assert.equal(detailsFor(reading), null);
});

test('legacy journal entries retain the original order; no AI means no clickable details', () => {
  const { plan, picks } = sample('trade');
  const card_readings = [{ position: '失去' }, { position: '得到' }];
  assert.equal(detailsFor({ plan, picks, ai: { card_readings } }), card_readings);
  assert.equal(detailsFor({ plan, picks }), null);
  assert.equal(detailsFor({ plan, picks, ai: { card_readings: [] } }), null);
});
