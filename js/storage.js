// The only file that touches saved data.
// Everything is kept as one record in this browser, on this device.

const KEY = 'earned';
const VERSION = 1;

export function load(store = localStorage) {
  const text = store.getItem(KEY);
  const data = text === null ? { version: VERSION } : JSON.parse(text);
  if (data?.version !== VERSION) {
    throw new Error('This saved data is from a different version of Earned.');
  }
  return {
    version: VERSION,
    availability: data.availability ?? {},
    // Goals made in earlier versions may not have these yet.
    goals: (data.goals ?? []).map((goal) => (
      { sessions: [], calendar: [], logs: [], misses: [], hoursAtStart: 0, ...goal })),
    // Deleted goals that history still needs to show.
    deletedGoals: data.deletedGoals ?? [],
  };
}

export function save(data, store = localStorage) {
  store.setItem(KEY, JSON.stringify({ ...data, version: VERSION }));
}

export function updateGoal(id, changes) {
  const data = load();
  save({ ...data, goals: data.goals.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)) });
}
