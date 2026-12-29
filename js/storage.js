// The only file that touches saved data.
// Everything is kept as one record in this browser, on this device.

const KEY = 'earned';
const VERSION = 1;
const DEFAULT_SETTINGS = { name: '', theme: 'auto' };

export function load(store = localStorage) {
  const text = store.getItem(KEY);
  return complete(text === null ? { version: VERSION } : JSON.parse(text));
}

export function save(data, store = localStorage) {
  store.setItem(KEY, JSON.stringify({ ...data, version: VERSION }));
}

export function updateGoal(id, changes) {
  const data = load();
  save({ ...data, goals: data.goals.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)) });
}

export function saveSettings(changes) {
  const data = load();
  save({ ...data, settings: { ...data.settings, ...changes } });
}

// Colors are needed even when the rest of the data can't be read.
export function readSettings() {
  try {
    return load().settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function eraseAll(store = localStorage) {
  store.removeItem(KEY);
}

export function exportBackup(now, store = localStorage) {
  return JSON.stringify({ app: 'Earned', savedAt: now.toISOString(), data: load(store) }, null, 2);
}

// Checks a backup file before anything is replaced. Returns its data and when it was saved.
export function readBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error("This file is damaged or isn't an Earned backup.");
  }
  if (backup?.app !== 'Earned' || Number.isNaN(Date.parse(backup.savedAt))) {
    throw new Error("This file isn't an Earned backup.");
  }
  const data = complete(backup.data);
  if (!isSound(data)) throw new Error('This backup is damaged, so nothing was changed.');
  return { data, savedAt: backup.savedAt };
}

// Fills in anything that data from an earlier step of the app doesn't have.
function complete(data) {
  if (data?.version !== VERSION) {
    throw new Error('This data is from a different version of Earned.');
  }
  return {
    version: VERSION,
    availability: data.availability ?? {},
    goals: (data.goals ?? []).map((goal) => (
      { sessions: [], calendar: [], logs: [], misses: [], hoursAtStart: 0, ...goal })),
    // Deleted goals that history still needs to show.
    deletedGoals: data.deletedGoals ?? [],
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
  };
}

function isSound({ availability, goals, deletedGoals, settings }) {
  const isDate = (text) => typeof text === 'string' && !Number.isNaN(Date.parse(text));
  const areTimes = (list) => Array.isArray(list) && list.every((item) => isDate(item?.start) && isDate(item?.end));
  const isTime = (text) => /^\d\d:\d\d$/.test(text);
  const isGoal = (goal) => typeof goal?.id === 'string' && typeof goal.name === 'string'
    && [goal.hours, goal.sessionHours, goal.dailyHours].every((hours) => hours > 0)
    && isDate(goal.due) && areTimes(goal.sessions) && areTimes(goal.calendar)
    && Array.isArray(goal.logs) && goal.logs.every((log) => isDate(log?.date) && log.hours > 0)
    && Array.isArray(goal.misses) && goal.misses.every((miss) => isDate(miss?.due));

  return typeof settings.name === 'string' && ['auto', 'day', 'night'].includes(settings.theme)
    && Array.isArray(deletedGoals) && [...goals, ...deletedGoals].every(isGoal)
    && Object.values(availability).every((times) => (
      Array.isArray(times) && times.every((time) => isTime(time?.start) && isTime(time?.end))));
}
