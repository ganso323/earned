// Sends sessions to the phone's calendar, for one goal or for all of them.

import { el, formatDay, formatTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { buildCalendar, calendarChanges } from '../calendar.js';
import { ALERT_MINUTES, remindersFor } from '../reminders.js';

const MINUTE = 60 * 1000;
const FILE_NAME = 'earned-sessions.ics';
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const isSame = (a, b) => a.start === b.start && a.end === b.end;

// Leave out goalId to cover every goal.
// Returns the section, and a function that redraws it after sessions change.
export function calendarSection(goalId = null) {
  const section = el('section', {});
  const status = el('p', { role: 'status' });
  let sent = null; // What's in the file you just opened, until you say whether it was added.

  const readGoals = () => load().goals.filter(({ id }) => goalId === null || id === goalId);

  // Each item is { goal, session }, so it's clear which goal a session belongs to.
  const collect = (pick) => readGoals()
    .flatMap((goal) => pick(goal).map((session) => ({ goal, session })))
    .sort((a, b) => a.session.start.localeCompare(b.session.start));

  function draw() {
    const now = new Date();
    const toAdd = collect((goal) => calendarChanges(goal, now).toAdd);
    const toDelete = collect((goal) => calendarChanges(goal, now).toDelete);
    const upcoming = collect((goal) => goal.sessions.filter(({ start }) => new Date(start) > now));
    section.replaceChildren(...[
      el('h2', {}, 'Calendar'),
      ...(sent ? askIfAdded() : addPart(toAdd, upcoming)),
      ...(toDelete.length ? deletePart(toDelete) : []),
      status,
    ]);
  }

  function addPart(toAdd, upcoming) {
    if (toAdd.length) {
      return [
        el('p', {}, `${count(toAdd.length, 'session')} to add. Each has an alert ${ALERT_MINUTES} minutes before.`),
        el('button', { type: 'button', onclick: () => openFile(toAdd) }, 'Add to calendar'),
      ];
    }
    if (!upcoming.length) return [el('p', {}, 'No upcoming sessions to add.')];
    return [
      el('p', {}, 'All your upcoming sessions are in your calendar.'),
      el('button', { type: 'button', class: 'secondary', onclick: () => openFile(upcoming) }, 'Add them again'),
    ];
  }

  function askIfAdded() {
    return [
      el('p', { class: 'warning' }, 'Did you add the events to your calendar?'),
      el('div', { class: 'pair' },
        el('button', { type: 'button', onclick: confirmAdded }, 'Yes, added'),
        el('button', { type: 'button', class: 'secondary', onclick: () => { sent = null; say(''); } }, 'Not yet')),
      el('button', { type: 'button', class: 'secondary', onclick: shareFile }, 'Nothing opened? Use the share menu'),
    ];
  }

  function deletePart(toDelete) {
    return [
      el('p', { class: 'warning' }, 'Delete these old events from your calendar:'),
      el('ul', {}, ...toDelete.map(({ goal, session: { start, end } }) => (
        el('li', {}, `${goalId === null ? `${goal.name}: ` : ''}${formatDay(start)}, ${formatTime(start)} to ${formatTime(end)}`)))),
      el('p', { class: 'hint' }, "Earned can't delete them for you."),
      el('button', { type: 'button', class: 'secondary', onclick: () => confirmDeleted(toDelete) }, "I've deleted them"),
    ];
  }

  function makeFile() {
    const reminders = sent.flatMap(({ goal, session }) => remindersFor(goal, [session]));
    return new File([buildCalendar(reminders, new Date())], FILE_NAME, { type: 'text/calendar' });
  }

  function openFile(items) {
    sent = items;
    const url = URL.createObjectURL(makeFile());
    el('a', { href: url, download: FILE_NAME }).click();
    setTimeout(() => URL.revokeObjectURL(url), MINUTE);
    say('');
  }

  async function shareFile() {
    const files = [makeFile()];
    if (!navigator.canShare?.({ files })) {
      say("This browser can't share calendar files.");
      return;
    }
    try {
      await navigator.share({ files });
    } catch (error) {
      if (error.name !== 'AbortError') say(`Couldn't share. ${error.message}`);
    }
  }

  function confirmAdded() {
    const added = sent;
    store(added, 'Calendar updated.', (calendar, times) => (
      [...calendar.filter((item) => !times.some((time) => isSame(item, time))), ...times]));
  }

  function confirmDeleted(deleted) {
    store(deleted, 'Old events cleared.', (calendar, times) => (
      calendar.filter((item) => !times.some((time) => isSame(item, time)))));
  }

  // Updates the calendar list of each goal that has items in the list.
  function store(items, message, change) {
    try {
      for (const goal of readGoals()) {
        const times = items.filter((item) => item.goal.id === goal.id)
          .map(({ session: { start, end } }) => ({ start, end }));
        if (times.length) updateGoal(goal.id, { calendar: change(goal.calendar, times) });
      }
      sent = null;
      say(message);
    } catch (error) {
      say(`Couldn't save. ${error.message}`);
    }
  }

  function say(message) {
    status.textContent = message;
    draw();
  }

  draw();
  return { section, redraw: () => say('') };
}
