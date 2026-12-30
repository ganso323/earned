// Rules about free time and work sessions. Nothing here knows about screens or saved data.

import { hoursLeft } from './goals.js';

// Monday first. The numbers match JavaScript's own, where Sunday is 0.
export const DAYS = [
  { number: 1, name: 'Monday' },
  { number: 2, name: 'Tuesday' },
  { number: 3, name: 'Wednesday' },
  { number: 4, name: 'Thursday' },
  { number: 5, name: 'Friday' },
  { number: 6, name: 'Saturday' },
  { number: 0, name: 'Sunday' },
];

// '12:30' becomes 750, the number of minutes since the day began.
export function minutesOf(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// Ending at 00:00 means midnight at the end of that day.
export const endMinutesOf = (time) => minutesOf(time) || 24 * 60;

// Checks one day's times, such as [{ start: '12:00', end: '22:00' }].
// Returns a message, or nothing if they are fine.
export function checkTimes(times) {
  if (times.some(({ start, end }) => !start || !end)) return 'Fill in every start and end time.';
  if (times.some(({ start, end }) => endMinutesOf(end) <= minutesOf(start))) {
    return 'Each end time must be after its start. For time past midnight, use the next day.';
  }
  const sorted = sortTimes(times);
  if (sorted.some((time, i) => i > 0 && minutesOf(time.start) < endMinutesOf(sorted[i - 1].end))) {
    return 'These times overlap.';
  }
}

export const sortTimes = (times) => [...times].sort((a, b) => minutesOf(a.start) - minutesOf(b.start));

const HOUR = 60 * 60 * 1000;
const HALF_HOUR = HOUR / 2;
const BREAK = HALF_HOUR;

// Turns a Date into local text such as '2026-12-31T18:00'.
export function localText(date) {
  const two = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
    + `T${two(date.getHours())}:${two(date.getMinutes())}`;
}

export const sessionHours = ({ start, end }) => (new Date(end) - new Date(start)) / HOUR;

export const totalHours = (sessions) => sessions.reduce((sum, session) => sum + sessionHours(session), 0);

const upcoming = (sessions, now) => sessions.filter(({ end }) => new Date(end) > now);

// How much of the work left has no session. A session that's over only counts if you logged the hours.
export const unplannedHours = (goal, now) => (
  Math.max(0, hoursLeft(goal) - totalHours(upcoming(goal.sessions, now))));

// Suggests sessions for the hours that have none yet, using the earliest free time first.
// Sessions the goal already has are kept. otherSessions belong to your other goals.
// Returns the new sessions, and how many hours didn't fit before the due date.
export function planSessions({ goal, availability, otherSessions, now }) {
  const sessions = [];
  const due = new Date(goal.due).getTime();
  const earliest = nextHalfHour(now);
  const busy = [...goal.sessions, ...otherSessions].map(({ start, end }) => (
    { start: new Date(start).getTime(), end: new Date(end).getTime() }));
  let left = roundUp(unplannedHours(goal, now) * HOUR);

  const hasFreeTime = Object.values(availability).some((times) => times.length);
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // setDate moves to the next calendar day, even when the clocks change overnight.
  for (; hasFreeTime && left > 0 && day.getTime() < due; day.setDate(day.getDate() + 1)) {
    const date = localText(day).slice(0, 10);
    const planned = totalHours(upcoming(goal.sessions, now).filter(({ start }) => start.startsWith(date)));
    const worked = goal.logs.filter((log) => log.date === date).reduce((sum, { hours }) => sum + hours, 0);
    let leftToday = (goal.dailyHours - planned - worked) * HOUR;

    for (const free of availability[day.getDay()] ?? []) {
      let time = Math.max(atMinutes(day, minutesOf(free.start)), earliest);
      const freeEnd = Math.min(atMinutes(day, endMinutesOf(free.end)), due);

      while (left > 0 && leftToday > 0) {
        // Too close to another session? Move past it, plus a break.
        const clash = busy.find(({ start, end }) => time < end + BREAK && time + HALF_HOUR > start - BREAK);
        if (clash) {
          time = clash.end + BREAK;
          continue;
        }
        const nextBusy = busy.filter(({ start }) => start > time).map(({ start }) => start - BREAK);
        const room = Math.min(freeEnd, ...nextBusy) - time;
        const length = roundDown(Math.min(goal.sessionHours * HOUR, left, leftToday, room));
        if (length <= 0) break;

        const session = { start: time, end: time + length };
        busy.push(session);
        sessions.push({ start: localText(new Date(session.start)), end: localText(new Date(session.end)) });
        left -= length;
        leftToday -= length;
      }
    }
  }
  return { sessions, hoursShort: left / HOUR };
}

const atMinutes = (day, minutes) => (
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).getTime());

const roundDown = (length) => Math.floor(length / HALF_HOUR) * HALF_HOUR;
const roundUp = (length) => Math.ceil(length / HALF_HOUR) * HALF_HOUR;

function nextHalfHour(now) {
  const date = new Date(now);
  date.setMinutes(Math.ceil((date.getMinutes() + date.getSeconds() / 60) / 30) * 30, 0, 0);
  return date.getTime();
}

// Checks a session you changed by hand. It may be outside your free time; that's your choice.
// Returns a message, or nothing if it's fine.
export function checkSession({ start, end }, due, otherSessions, now) {
  if (!start || !end) return 'Fill in the date, start and end.';
  if (end <= start) return 'The end must be after the start.';
  if (new Date(start) < now) return 'The session must start in the future.';
  if (end > due) return 'The session must end before the goal is due.';
  if (otherSessions.some((other) => start < other.end && end > other.start)) {
    return 'This overlaps another session.';
  }
}

// A starting point for a session you add yourself: the next full hour, for the goal's usual length.
// It stops at midnight, because a session stays within one day.
export function suggestSession(goal, now) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
  const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const end = new Date(Math.min(start.getTime() + goal.sessionHours * HOUR, midnight.getTime()));
  return { start: localText(start), end: localText(end) };
}

// Joins the boxes of a form into a session. Ending at 00:00 means midnight that night.
export function sessionFrom(date, startTime, endTime) {
  if (!date || !startTime || !endTime) return { start: '', end: '' };
  const [year, month, day] = date.split('-').map(Number);
  return {
    start: `${date}T${startTime}`,
    end: localText(new Date(year, month - 1, day, 0, endMinutesOf(endTime))),
  };
}

// Every goal's sessions that aren't over, grouped by day with the earliest first.
export function upcomingByDay(goals, now) {
  const sessions = goals
    .flatMap((goal) => upcoming(goal.sessions, now).map((session) => ({ ...session, goalId: goal.id, goalName: goal.name })))
    .sort((a, b) => a.start.localeCompare(b.start));
  const days = [];
  for (const session of sessions) {
    const date = session.start.slice(0, 10);
    if (days.at(-1)?.date !== date) days.push({ date, sessions: [] });
    days.at(-1).sessions.push(session);
  }
  return days;
}
