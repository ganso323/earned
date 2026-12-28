// Sends a goal's sessions to the phone's calendar.

import { el, formatDay, formatTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { buildCalendar, calendarChanges } from '../calendar.js';
import { ALERT_MINUTES, remindersFor } from '../reminders.js';

const MINUTE = 60 * 1000;
const FILE_NAME = 'earned-sessions.ics';
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;

// Returns the section, and a function that redraws it after sessions change.
export function calendarSection(goalId) {
  const section = el('section', {});
  const status = el('p', { role: 'status' });
  let sent = null; // Sessions in the file you just opened, until you say whether they were added.

  const readGoal = () => load().goals.find(({ id }) => id === goalId);

  function draw() {
    const goal = readGoal();
    const { toAdd, toDelete } = calendarChanges(goal, new Date());
    const upcoming = goal.sessions.filter(({ start }) => new Date(start) > new Date());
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
      el('ul', {}, ...toDelete.map(({ start, end }) => (
        el('li', {}, `${formatDay(start)}, ${formatTime(start)} to ${formatTime(end)}`)))),
      el('p', { class: 'hint' }, "Earned can't delete them for you."),
      el('button', { type: 'button', class: 'secondary', onclick: () => confirmDeleted(toDelete) }, "I've deleted them"),
    ];
  }

  function makeFile() {
    const text = buildCalendar(remindersFor(readGoal(), sent), new Date());
    return new File([text], FILE_NAME, { type: 'text/calendar' });
  }

  function openFile(sessions) {
    sent = sessions;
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

  const same = (a, b) => a.start === b.start && a.end === b.end;

  function confirmAdded() {
    const { calendar } = readGoal();
    const added = sent.map(({ start, end }) => ({ start, end }));
    store([...calendar.filter((item) => !added.some((other) => same(item, other))), ...added], 'Calendar updated.');
  }

  function confirmDeleted(deleted) {
    store(readGoal().calendar.filter((item) => !deleted.some((other) => same(item, other))), 'Old events cleared.');
  }

  function store(calendar, message) {
    try {
      updateGoal(goalId, { calendar });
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
