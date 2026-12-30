// The Goals tab, and the first screen you see.

import { el, formatDateTime, formatHours } from '../dom.js';
import { load } from '../storage.js';
import { rewardTakenEarly, stateOf } from '../goals.js';
import { progressOf } from '../progress.js';
import { pointsEarned, pointsPossible } from '../points.js';
import { statusText } from './progress.js';
import { quarterCard } from './quarter.js';
import { scene } from './scene.js';

export function goalsScreen() {
  const data = load();
  const { goals, availability } = data;
  const now = new Date();
  const hasFreeTime = Object.values(availability).some((times) => times.length > 0);
  const sorted = [...goals].sort((a, b) => a.due.localeCompare(b.due));
  const finished = sorted.filter((goal) => ['hit', 'late'].includes(stateOf(goal, now)));
  const current = sorted.filter((goal) => !finished.includes(goal));

  return [
    scene(),
    el('h1', {}, 'Goals'),
    quarterCard(data, now),
    hasFreeTime ? null : el('p', { class: 'notice' },
      'Start by adding your ',
      el('a', { href: '#/availability' }, 'weekly free time'),
      ', so Earned can plan work sessions.'),
    current.length
      ? goalList(current, data, now)
      : el('p', {}, 'No goals in progress. Pick something you are looking forward to, and earn it.'),
    el('a', { class: 'button', href: '#/new' }, 'New goal'),
    ...(finished.length ? [el('h2', { class: 'list-title' }, 'Finished'), goalList(finished, data, now)] : []),
  ].filter(Boolean);
}

const goalList = (goals, data, now) => el('ul', { class: 'goal-list' }, ...goals.map((goal) => (
  el('li', {},
    el('a', { class: 'card', href: `#/goal/${goal.id}` },
      el('span', { class: 'goal-title' }, el('strong', {}, goal.name), pointsBadge(goal)),
      el('span', {}, rewardLine(goal, now)),
      el('span', {}, `Due ${formatDateTime(goal.due)}`),
      ...stateLines(goal, data, now))))));

// What the goal can earn, or what it earned once it's finished.
function pointsBadge(goal) {
  if (!goal.points) return null;
  const isFinished = goal.unlockedAt || (goal.finishedAt && !goal.reward);
  return el('span', { class: 'points' }, isFinished ? `+${pointsEarned(goal)} points` : `${pointsPossible(goal)} points`);
}

function rewardLine(goal, now) {
  if (goal.reward) return `Reward: ${goal.reward}`;
  if (rewardTakenEarly(goal)) return 'Reward taken without earning it';
  return {
    active: 'Reward lost: you missed the first due date',
    missed: 'Reward already lost',
    late: 'Finished late, with no reward',
  }[stateOf(goal, now)];
}

function stateLines(goal, data, now) {
  const line = (text) => el('span', { class: 'status' }, text);
  const state = stateOf(goal, now);
  if (state === 'hit') return [line(goal.unlockedWithFriend ? 'Reward unlocked' : `Unlocked without ${goal.lock.friend}`)];
  // Without a taken reward, the reward line already says it was finished late.
  if (state === 'late') return rewardTakenEarly(goal) ? [line('Finished late')] : [];
  if (state === 'missed') return [line('Missed. Open it to decide what happens next.')];
  if (state === 'waiting') return [line(`Waiting for ${goal.lock.friend} to check`)];

  const progress = progressOf(goal, data, now);
  return [
    el('progress', { max: goal.hours, value: Math.min(progress.done, goal.hours), 'aria-label': 'Hours done' }),
    el('span', {}, `${progress.done} of ${formatHours(goal.hours)} done`),
    line(statusText(progress)),
    ...(goal.invite ? [line(`Waiting for ${goal.invite.friend}'s setup code`)] : []),
  ];
}
