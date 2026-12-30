// Progress on a goal, and the form for logging hours.

import { el, formatDay, formatHours } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { checkLog } from '../goals.js';
import { progressOf, statusOf } from '../progress.js';
import { localText } from '../schedule.js';

export function statusText(progress) {
  return {
    done: 'All hours done',
    pastDue: `Past due with ${formatHours(progress.left)} left`,
    onTrack: 'On track',
    atRisk: `At risk: ${formatHours(progress.unplanned)} not planned`,
    wontFit: "Won't fit: cut scope or move the date",
  }[statusOf(progress)];
}

function daysText({ daysLeft, pastDue }) {
  if (pastDue) return 'Past due';
  if (daysLeft === 0) return 'Due today';
  return `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
}

// Returns the section, and a function that redraws it after sessions change.
export function progressSection(goalId, onChange) {
  const summary = el('div', {});
  const history = el('div', {});
  const error = el('p', { class: 'error', role: 'alert' });
  const status = el('p', { role: 'status' });

  const readGoal = () => load().goals.find(({ id }) => id === goalId);

  const date = el('input', { type: 'date', id: 'log-date', value: localText(new Date()).slice(0, 10) });
  const hours = el('input', {
    type: 'number', id: 'log-hours', inputmode: 'decimal', min: 0.5, step: 0.5, value: readGoal().sessionHours,
  });
  const form = el('form', { novalidate: true, onsubmit: submit },
    el('div', { class: 'pair' },
      el('div', {}, el('label', { for: 'log-date' }, 'Day'), date),
      el('div', {}, el('label', { for: 'log-hours' }, 'Hours worked'), hours)),
    error,
    el('button', { type: 'submit' }, 'Log hours'));

  function draw() {
    const data = load();
    const goal = data.goals.find(({ id }) => id === goalId);
    const progress = progressOf(goal, data, new Date());
    summary.replaceChildren(
      el('p', { class: 'warning' }, statusText(progress)),
      el('progress', { max: goal.hours, value: Math.min(progress.done, goal.hours), 'aria-label': 'Hours done' }),
      el('p', { class: 'stats' },
        el('span', {}, `${formatHours(progress.done)} done`),
        el('span', {}, `${formatHours(progress.left)} left`),
        el('span', {}, daysText(progress))));

    const logs = [...goal.logs].sort((a, b) => b.date.localeCompare(a.date));
    history.replaceChildren(...(logs.length
      ? [el('h3', {}, 'Logged so far'), el('ul', { class: 'session-list' }, ...logs.map(logItem))]
      : []));
  }

  function logItem(log) {
    const day = formatDay(`${log.date}T00:00`);
    return el('li', { class: 'session' },
      el('div', {}, el('span', {}, `${day}: ${formatHours(log.hours)}`)),
      el('button', {
        type: 'button', class: 'secondary small', 'aria-label': `Remove ${formatHours(log.hours)} on ${day}`,
        onclick: () => store(readGoal().logs.filter(({ id }) => id !== log.id), 'Hours removed.'),
      }, 'Remove'));
  }

  function submit(event) {
    event.preventDefault();
    const entry = { date: date.value, hours: hours.value };
    const message = checkLog(entry, new Date());
    error.textContent = message ?? '';
    if (message) return;
    const log = { id: crypto.randomUUID(), date: entry.date, hours: Number(entry.hours) };
    store([...readGoal().logs, log], `${formatHours(log.hours)} logged.`);
  }

  function store(logs, message) {
    try {
      updateGoal(goalId, { logs });
      status.textContent = message;
      onChange();
    } catch (failure) {
      status.textContent = `Couldn't save. ${failure.message}`;
    }
    draw();
  }

  draw();
  return {
    section: el('section', {}, el('h2', {}, 'Progress'), summary, form, status, history),
    redraw: () => { status.textContent = ''; draw(); },
  };
}
