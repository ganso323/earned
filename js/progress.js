// Works out how a goal is going: hours done, hours left, days left and whether you're on track.

import { hoursLeft, loggedHours } from './goals.js';
import { totalHours, unplannedHours } from './schedule.js';

const DAY = 24 * 60 * 60 * 1000;

export function progressOf(goal, now) {
  const done = loggedHours(goal);
  const left = hoursLeft(goal);

  // On track means you've logged at least the hours of the sessions that are over.
  // After a miss, that's on top of the hours you had logged when you restarted.
  const expected = goal.hoursAtStart + totalHours(goal.sessions.filter(({ end }) => new Date(end) <= now));
  const behind = Math.max(0, Math.min(expected, goal.hours) - done);

  return {
    done, left, behind,
    daysLeft: daysBetween(now, new Date(goal.due)),
    unplanned: unplannedHours(goal, now),
    pastDue: new Date(goal.due) <= now,
  };
}

// Counts calendar days, so tonight to tomorrow morning is 1 day.
function daysBetween(from, to) {
  const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((midnight(to) - midnight(from)) / DAY);
}
