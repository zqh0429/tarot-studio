import { plans, prompts } from './spreads.js';

function spreadSlots(plan, picks) {
  const layout = plans[plan];
  if (!layout || layout[2].length !== picks.length) throw Error('INVALID_SCHEMA');
  return layout[2].map((_, index) => ({
    key: `${plan}:${index}`,
    label: layout[3 + index],
    prompt: prompts[plan]?.[index],
    cardId: picks[index].id,
    reversed: picks[index].rev,
  }));
}

function bindReading(reading, result) {
  const { plan, picks } = reading;
  const slots = spreadSlots(plan, picks);
  if (result.card_readings.length !== slots.length) throw Error('INVALID_SCHEMA');
  return {
    ...result,
    spreadId: plan,
    card_readings: result.card_readings.map((row, i) => ({
      ...row,
      slot: slots[i].key,
      cardId: slots[i].cardId,
      reversed: slots[i].reversed,
    })),
  };
}

function detailsFor({ plan, picks, ai }) {
  const rows = ai?.card_readings;
  if (!Array.isArray(rows) || !picks.length || rows.length !== picks.length) return null;
  if (!ai.spreadId) return rows;
  if (ai.spreadId !== plan) return null;
  const bySlot = new Map(rows.map((row) => [row.slot, row]));
  const ordered = picks.map((pick, index) => {
    const row = bySlot.get(`${plan}:${index}`);
    return row?.cardId === pick.id && row.reversed === pick.rev ? row : null;
  });
  return ordered.every(Boolean) ? ordered : null;
}

export { bindReading, detailsFor, spreadSlots };
