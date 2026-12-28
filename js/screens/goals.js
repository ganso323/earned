// The first screen: your goals.

import { el, formatDateTime } from '../dom.js';
import { load } from '../storage.js';
import { progressOf } from '../progress.js';
import { statusText } from './progress.js';

export function goalsScreen() {
  const { goals, availability } = load();
  const hasFreeTime = Object.values(availability).some((times) => times.length > 0);
  const sorted = [...goals].sort((a, b) => a.due.localeCompare(b.due));

  return [
    el('h1', {}, 'Goals'),
    hasFreeTime ? null : el('p', { class: 'notice' },
      'Start by adding your ',
      el('a', { href: '#/availability' }, 'weekly free time'),
      ', so Earned can plan work sessions.'),
    sorted.length
      ? el('ul', { class: 'goal-list' }, ...sorted.map(goalItem))
      : el('p', {}, 'No goals yet. Pick something you are looking forward to, and earn it.'),
    el('a', { class: 'button', href: '#/new' }, 'New goal'),
  ].filter(Boolean);
}

function goalItem(goal) {
  return el('li', {},
    el('a', { href: `#/goal/${goal.id}` },
      el('strong', {}, goal.name),
      el('span', {}, `Due ${formatDateTime(goal.due)}`),
      el('span', {}, `Reward: ${goal.reward}`),
      el('span', {}, statusText(progressOf(goal, new Date())))));
}
