// Works out which reminders are due and when.
// It knows nothing about screens or calendars, so it can move to a server later.

export const ALERT_MINUTES = 30;

// Each session is { id, title, start, end }, where start and end are Dates.
export function remindersFor(sessions) {
  return sessions.map((session) => ({ ...session, alertMinutes: ALERT_MINUTES }));
}
