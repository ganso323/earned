// One goal. The friend's PIN is added in a later step.

import { el, formatDateTime, formatHours } from '../dom.js';
import { load, save } from '../storage.js';
import { calendarSection } from './calendar.js';
import { progressSection } from './progress.js';
import { sessionsSection } from './sessions.js';

export function goalDetailScreen(id) {
  const goal = load().goals.find((item) => item.id === id);
  if (!goal) {
    return [
      el('h1', {}, 'Goal not found'),
      el('a', { class: 'button', href: '#/goals' }, 'See your goals'),
    ];
  }

  // Each part redraws the others that depend on it.
  const calendar = calendarSection(id);
  const sessions = sessionsSection(id, () => { calendar.redraw(); progress.redraw(); });
  const progress = progressSection(id, () => sessions.redraw());
  const status = el('p', { role: 'status', class: 'error' });

  function remove() {
    const { calendar: added } = load().goals.find((item) => item.id === id);
    const events = added.some(({ end }) => new Date(end) > new Date())
      ? ' Its events will stay in your calendar until you delete them there.'
      : '';
    if (!confirm(`Delete "${goal.name}"? You can't undo this.${events}`)) return;
    try {
      const data = load();
      save({ ...data, goals: data.goals.filter((item) => item.id !== id) });
      location.hash = '#/goals';
    } catch (error) {
      status.textContent = `Couldn't delete this goal. ${error.message}`;
    }
  }

  return [
    el('h1', {}, goal.name),
    el('dl', {},
      ...detail('Done means', goal.done),
      ...detail('Due', formatDateTime(goal.due)),
      ...detail('Reward', `${goal.reward}, ${formatDateTime(goal.rewardAt)}`),
      ...detail('Estimated work', formatHours(goal.hours)),
      ...detail('Session limits', `Up to ${formatHours(goal.sessionHours)} each, ${formatHours(goal.dailyHours)} a day`)),
    progress.section,
    sessions.section,
    calendar.section,
    el('section', {},
      el('button', { type: 'button', class: 'secondary', onclick: remove }, 'Delete goal'),
      status),
  ];
}

const detail = (term, text) => [el('dt', {}, term), el('dd', {}, text)];
