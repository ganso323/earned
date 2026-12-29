// The Sessions tab: what's coming up across all your goals.

import { el, formatDay, formatTime, rowLink } from '../dom.js';
import { load } from '../storage.js';
import { localText, upcomingByDay } from '../schedule.js';
import { calendarSection } from './calendar.js';

export function sessionsScreen() {
  const now = new Date();
  const { goals } = load();
  const days = upcomingByDay(goals, now);

  return [
    el('h1', {}, 'Sessions'),
    ...(days.length ? days.map((day) => daySection(day, now)) : [el('p', {}, 'No sessions coming up. Create a goal and Earned will plan them.')]),
    ...(goals.length ? [calendarSection().section] : []),
    el('div', { class: 'card menu' }, rowLink('#/availability', 'Free time', 'When you can usually work')),
  ];
}

function daySection({ date, sessions }, now) {
  return el('section', {},
    el('h2', {}, dayName(date, now)),
    ...sessions.map(({ start, end, goalId, goalName }) => (
      rowLink(`#/goal/${goalId}`, `${formatTime(start)} to ${formatTime(end)}`, goalName))));
}

function dayName(date, now) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (date === localText(now).slice(0, 10)) return 'Today';
  if (date === localText(tomorrow).slice(0, 10)) return 'Tomorrow';
  return formatDay(`${date}T00:00`);
}
