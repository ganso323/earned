// Works out which reminders are due and when.
// It knows nothing about screens or calendars, so it can move to a server later.

export const ALERT_MINUTES = 30;

// The same goal and times always give the same id, so a calendar can spot a repeat.
export function remindersFor(goal, sessions) {
  return sessions.map(({ start, end }) => ({
    id: `${goal.id}-${start}-${end}`.replace(/:/g, ''),
    title: goal.name,
    start: new Date(start),
    end: new Date(end),
    alertMinutes: ALERT_MINUTES,
  }));
}
