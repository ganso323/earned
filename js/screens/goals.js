// The first screen: your goals.

import { el, formatDateTime } from '../dom.js';
import { load } from '../storage.js';
import { rewardTakenEarly, stateOf } from '../goals.js';
import { progressOf } from '../progress.js';
import { statusText } from './progress.js';

export function goalsScreen() {
  const { goals, availability } = load();
  const now = new Date();
  const hasFreeTime = Object.values(availability).some((times) => times.length > 0);
  const sorted = [...goals].sort((a, b) => a.due.localeCompare(b.due));
  const finished = sorted.filter((goal) => ['hit', 'late'].includes(stateOf(goal, now)));
  const current = sorted.filter((goal) => !finished.includes(goal));

  return [
    el('h1', {}, 'Goals'),
    hasFreeTime ? null : el('p', { class: 'notice' },
      'Start by adding your ',
      el('a', { href: '#/availability' }, 'weekly free time'),
      ', so Earned can plan work sessions.'),
    current.length
      ? goalList(current, now)
      : el('p', {}, 'No goals in progress. Pick something you are looking forward to, and earn it.'),
    el('a', { class: 'button', href: '#/new' }, 'New goal'),
    ...(finished.length ? [el('h2', { class: 'list-title' }, 'Finished'), goalList(finished, now)] : []),
  ].filter(Boolean);
}

const goalList = (goals, now) => el('ul', { class: 'goal-list' }, ...goals.map((goal) => (
  el('li', {},
    el('a', { href: `#/goal/${goal.id}` },
      el('strong', {}, goal.name),
      el('span', {}, `Due ${formatDateTime(goal.due)}`),
      el('span', {}, rewardLine(goal)),
      el('span', {}, stateText(goal, now)))))));

function rewardLine(goal) {
  if (goal.reward) return `Reward: ${goal.reward}`;
  return rewardTakenEarly(goal) ? 'Reward taken without earning it' : 'No reward left';
}

function stateText(goal, now) {
  const state = stateOf(goal, now);
  if (state === 'hit') return goal.unlockedWithFriend ? 'Reward unlocked' : `Unlocked without ${goal.lock.friend}`;
  if (state === 'late') return 'Finished late';
  if (state === 'missed') return 'Missed. Open it to decide what happens next.';
  if (state === 'waiting') return `Waiting for ${goal.lock.friend} to check`;
  return statusText(progressOf(goal, now));
}
