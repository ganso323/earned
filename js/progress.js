// Works out how a goal is going: hours done, hours left, days left and whether the plan covers the rest.

import { hoursLeft, loggedHours } from './goals.js';
import { planSessions, unplannedHours } from './schedule.js';

const DAY = 24 * 60 * 60 * 1000;

// data is everything saved: your free time, and all your goals, because their sessions use up that time.
export function progressOf(goal, { availability, goals }, now) {
  const hasFreeTime = Object.values(availability).some((times) => times.length);
  const otherSessions = goals.filter(({ id }) => id !== goal.id).flatMap(({ sessions }) => sessions);
  const { hoursShort } = planSessions({ goal, availability, otherSessions, now });

  return {
    done: loggedHours(goal),
    left: hoursLeft(goal),
    daysLeft: daysBetween(now, new Date(goal.due)),
    unplanned: unplannedHours(goal, now),
    // Without any free time entered, there's nothing to compare with yet.
    wontFit: hasFreeTime && hoursShort > 0,
    pastDue: new Date(goal.due) <= now,
  };
}

// On track only if the hours you've logged plus the sessions still to come cover the whole estimate.
export function statusOf({ left, unplanned, wontFit, pastDue }) {
  if (left === 0) return 'done';
  if (pastDue) return 'pastDue';
  if (unplanned === 0) return 'onTrack';
  return wontFit ? 'wontFit' : 'atRisk';
}

// Counts calendar days, so tonight to tomorrow morning is 1 day.
function daysBetween(from, to) {
  const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((midnight(to) - midnight(from)) / DAY);
}
