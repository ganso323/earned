// The list of work sessions on a goal's page.

import { el, formatDay, formatHours, formatTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { checkSession, planSessions, sessionFrom, sessionHours, unplannedHours } from '../schedule.js';

// onChange runs after sessions change, so other parts of the page can update.
// Returns the section, and a function that redraws it after hours are logged.
export function sessionsSection(goalId, onChange) {
  const list = el('div', {});
  const status = el('p', { role: 'status' });
  let editing = null;

  const readGoal = () => load().goals.find(({ id }) => id === goalId);

  function draw() {
    const goal = readGoal();
    const unplanned = unplannedHours(goal, new Date());
    const stillOpen = new Date(goal.due) > new Date();
    list.replaceChildren(...[
      goal.sessions.length
        ? el('ul', { class: 'session-list' }, ...goal.sessions.map(sessionItem))
        : el('p', {}, 'No sessions planned.'),
      unplanned > 0
        ? el('p', { class: 'warning' }, `${formatHours(unplanned)} of work not planned yet.`)
        : null,
      unplanned > 0 && stillOpen
        ? el('button', { type: 'button', onclick: planMissing }, 'Plan the missing hours')
        : null,
    ].filter(Boolean));
  }

  function sessionItem(session) {
    if (editing === session.id) return el('li', {}, editForm(session));
    const when = `${formatDay(session.start)}, ${formatTime(session.start)}`;
    const button = (text, onclick) => el('button', {
      type: 'button', class: 'secondary small', 'aria-label': `${text} session on ${when}`, onclick,
    }, text);
    return el('li', { class: 'session' },
      el('div', {},
        el('strong', {}, formatDay(session.start)),
        el('span', {}, `${formatTime(session.start)} to ${formatTime(session.end)}`),
        el('span', { class: 'hint' }, formatHours(sessionHours(session)))),
      ...(new Date(session.end) > new Date()
        ? [button('Change', () => edit(session.id)), button('Remove', () => remove(session.id))]
        : []));
  }

  function editForm(session) {
    const input = (type, label, value) => el('input', { type, value, 'aria-label': label });
    const date = input('date', 'Date', session.start.slice(0, 10));
    const start = input('time', 'Start', session.start.slice(11));
    const end = input('time', 'End', session.end.slice(11));
    const error = el('p', { class: 'error', role: 'alert' });

    function submit(event) {
      event.preventDefault();
      const changed = sessionFrom(date.value, start.value, end.value);
      const { goals } = load();
      const goal = goals.find(({ id }) => id === goalId);
      const others = goals.flatMap(({ sessions }) => sessions).filter(({ id }) => id !== session.id);
      const message = checkSession(changed, goal.due, others, new Date());
      if (message) {
        error.textContent = message;
        return;
      }
      editing = null;
      store(goal.sessions.map((item) => (item.id === session.id ? { ...item, ...changed } : item)), 'Session changed.');
    }

    return el('form', { class: 'session-form', novalidate: true, onsubmit: submit },
      date,
      el('div', { class: 'pair' }, start, end),
      error,
      el('div', { class: 'pair' },
        el('button', { type: 'submit' }, 'Save'),
        el('button', { type: 'button', class: 'secondary', onclick: () => edit(null) }, 'Cancel')));
  }

  function edit(id) {
    editing = id;
    status.textContent = '';
    draw();
    list.querySelector('.session-form input')?.focus();
  }

  function remove(id) {
    editing = null;
    store(readGoal().sessions.filter((session) => session.id !== id), 'Session removed.');
  }

  function planMissing() {
    const { goals, availability } = load();
    const goal = goals.find(({ id }) => id === goalId);
    const { sessions, hoursShort } = planSessions({
      goal, availability, now: new Date(),
      otherSessions: goals.filter(({ id }) => id !== goalId).flatMap((other) => other.sessions),
    });
    editing = null;
    store([...goal.sessions, ...addIds(sessions)], hoursShort
      ? `${formatHours(hoursShort)} won't fit before the due date. Add free time, or move a session by hand.`
      : 'All your hours are planned.');
  }

  function store(sessions, message) {
    try {
      updateGoal(goalId, { sessions: sessions.sort((a, b) => a.start.localeCompare(b.start)) });
      status.textContent = message;
      onChange();
    } catch (error) {
      status.textContent = `Couldn't save. ${error.message}`;
    }
    draw();
  }

  draw();
  return {
    section: el('section', {}, el('h2', {}, 'Work sessions'), list, status),
    redraw: () => { status.textContent = ''; draw(); },
  };
}

export const addIds = (sessions) => sessions.map((session) => ({ id: crypto.randomUUID(), ...session }));
