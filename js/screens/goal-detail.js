// One goal.

import { el, formatDateTime, formatHours } from '../dom.js';
import { load, save } from '../storage.js';
import { leavesRecord, rewardTakenEarly, stateOf } from '../goals.js';
import { calendarChanges } from '../calendar.js';
import { pointsEarned, pointsPossible } from '../points.js';
import { calendarSection } from './calendar.js';
import { finishSection } from './finish.js';
import { progressSection } from './progress.js';
import { sessionsSection } from './sessions.js';

export function goalDetailScreen(id, refresh) {
  const goal = load().goals.find((item) => item.id === id);
  if (!goal) {
    return [
      el('h1', {}, 'Goal not found'),
      el('a', { class: 'button', href: '#/goals' }, 'See your goals'),
    ];
  }

  const title = el('h1', {}, goal.name);
  const finish = finishSection(id, refresh);
  const state = stateOf(goal, new Date());

  if (state === 'hit' || state === 'late') {
    const eventsToDelete = calendarChanges(goal, new Date()).toDelete.length > 0;
    return [
      title, finish, details(goal),
      ...(eventsToDelete ? [calendarSection(id).section] : []),
      deleteSection(goal),
    ];
  }

  // You can still log hours you worked before the due time.
  if (state === 'missed') {
    return [title, finish, details(goal), progressSection(id, () => {}).section, deleteSection(goal)];
  }

  // Each part redraws the others that depend on it.
  const calendar = calendarSection(id);
  const sessions = sessionsSection(id, () => { calendar.redraw(); progress.redraw(); });
  const progress = progressSection(id, () => sessions.redraw());
  const rest = [sessions.section, calendar.section, deleteSection(goal)];

  // Your friend's part comes first when it's the next thing to do.
  return state === 'waiting' || (goal.reward && !goal.lock)
    ? [title, finish, details(goal), progress.section, ...rest]
    : [title, details(goal), progress.section, finish, ...rest];
}

function details(goal) {
  const detail = (term, text) => [el('dt', {}, term), el('dd', {}, text)];
  return el('dl', { class: 'card' },
    ...detail('Done means', goal.done),
    ...detail('Due', formatDateTime(goal.due)),
    ...detail('Reward', rewardText(goal)),
    ...(goal.points ? detail('Points', pointsText(goal)) : []),
    ...goal.misses.flatMap((miss) => detail('Missed', formatDateTime(miss.due))),
    ...(goal.lock && goal.reward ? detail('PIN held by', goal.lock.friend) : []),
    ...(goal.invite ? detail('PIN', `Waiting for ${goal.invite.friend}'s setup code`) : []),
    ...detail('Estimated work', formatHours(goal.hours)),
    ...detail('Session limits', `Up to ${formatHours(goal.sessionHours)} each, ${formatHours(goal.dailyHours)} a day`));
}

function pointsText(goal) {
  if (rewardTakenEarly(goal)) return `0 of ${goal.points}, because you took the reward unearned`;
  const isFinished = goal.unlockedAt || (goal.finishedAt && !goal.reward);
  if (isFinished) return `Earned ${pointsEarned(goal)} of ${goal.points}`;
  return goal.reward ? String(goal.points) : `${pointsPossible(goal)} of ${goal.points}, because you missed the due date`;
}

function rewardText(goal) {
  if (goal.reward) return `${goal.reward}, ${formatDateTime(goal.rewardAt)}`;
  const taken = rewardTakenEarly(goal);
  return taken ? `${taken}, taken without earning it` : 'None. You lost it by missing the goal.';
}

function deleteSection(goal) {
  const status = el('p', { role: 'status', class: 'error' });

  function remove() {
    const data = load();
    const { calendar } = data.goals.find(({ id }) => id === goal.id);
    const events = calendar.some(({ end }) => new Date(end) > new Date())
      ? ' Its events will stay in your calendar until you delete them there.'
      : '';
    const isFinished = ['hit', 'late'].includes(stateOf(goal, new Date()));
    const record = !leavesRecord(goal) ? ''
      : isFinished ? ' It will stay in your history.'
      : ' Your history will show it as deleted before finishing.';
    if (!confirm(`Delete "${goal.name}"? You can't undo this.${record}${events}`)) return;
    try {
      const latest = data.goals.find(({ id }) => id === goal.id);
      save({
        ...data,
        goals: data.goals.filter(({ id }) => id !== goal.id),
        deletedGoals: leavesRecord(latest)
          ? [...data.deletedGoals, { ...latest, sessions: [], calendar: [], deletedAt: new Date().toISOString() }]
          : data.deletedGoals,
      });
      location.hash = '#/goals';
    } catch (error) {
      status.textContent = `Couldn't delete this goal. ${error.message}`;
    }
  }

  return el('section', {},
    el('button', { type: 'button', class: 'secondary', onclick: remove }, 'Delete goal'),
    status);
}
