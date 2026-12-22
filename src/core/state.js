// In-memory UI state only. getReading() builds the persisted journal snapshot.
const state = {
  view: 'read',
  topic: 0,
  plan: 'one',
  spread: 1,
  session: null,
  selected: [],
  revealed: false,
  saved: false,
};
function getReading() {
  const { session, selected } = state;
  const { offered, ...reading } = session;
  return { ...reading, picks: selected.map((i) => offered[i]) };
}

export { getReading, state };
