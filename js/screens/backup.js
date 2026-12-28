// Saving a backup file, restoring one, and erasing everything.
// This screen still works if the saved data is damaged, so you can restore a backup.

import { el, formatDateTime } from '../dom.js';
import { eraseAll, exportBackup, load, readBackup, save } from '../storage.js';
import { localText } from '../schedule.js';

const goalCount = (data) => `${data.goals.length} ${data.goals.length === 1 ? 'goal' : 'goals'}`;

export function backupScreen() {
  let data = null;
  try { data = load(); } catch { /* Damaged data: restoring and erasing still work. */ }

  return [
    el('h1', {}, 'Backup'),
    data
      ? el('p', {}, 'Your goals are saved only on this phone. Keep a backup file somewhere safe, such as iCloud Drive.')
      : el('p', { class: 'error' }, "Your saved data can't be read. Restore a backup to carry on."),
    data ? saveSection() : null,
    restoreSection(),
    eraseSection(data),
  ].filter(Boolean);
}

function saveSection() {
  const status = el('p', { role: 'status' });

  async function saveBackup() {
    const now = new Date();
    const name = `earned-backup-${localText(now).slice(0, 10)}.json`;
    const file = new File([exportBackup(now)], name, { type: 'application/json' });
    // On a phone, the share menu offers Save to Files. Elsewhere, the file downloads.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        status.textContent = 'Check that the file is where you saved it.';
        return;
      } catch (error) {
        if (error.name === 'AbortError') {
          status.textContent = 'No backup saved.';
          return;
        }
      }
    }
    const url = URL.createObjectURL(file);
    el('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
    status.textContent = `Backup made: ${name}`;
  }

  return el('section', {},
    el('h2', {}, 'Save a backup'),
    el('button', { type: 'button', onclick: saveBackup }, 'Save backup file'),
    status);
}

function restoreSection() {
  const error = el('p', { class: 'error', role: 'alert' });
  const panel = el('div', {});
  const input = el('input', { id: 'backup-file', type: 'file', accept: '.json,application/json', onchange: choose });

  async function choose() {
    error.textContent = '';
    panel.replaceChildren();
    const [file] = input.files;
    if (!file) return;
    try {
      const { data, savedAt } = readBackup(await file.text());
      panel.replaceChildren(askFirst(
        `This backup has ${goalCount(data)} and was saved ${formatDateTime(savedAt)}. `
          + 'It replaces all your goals, history and free time on this phone.',
        'Replace my data',
        () => save(data),
        reset));
    } catch (failure) {
      error.textContent = failure.message;
      input.value = '';
    }
  }

  function reset() {
    input.value = '';
    panel.replaceChildren();
  }

  return el('section', {},
    el('h2', {}, 'Restore a backup'),
    el('label', { for: 'backup-file' }, 'Choose a backup file'), input, error, panel);
}

function eraseSection(data) {
  const panel = el('div', {});
  const ask = () => panel.replaceChildren(askFirst(
    `This deletes ${data ? goalCount(data) : 'all goals'}, your whole history and your free time. You can't undo it `
      + 'unless you have a backup. Events already in your calendar stay there.',
    'Yes, erase everything',
    eraseAll,
    () => panel.replaceChildren()));

  return el('section', {},
    el('h2', {}, 'Erase everything'),
    el('p', {}, 'Meant for clearing test goals. It also erases real misses, so be honest with yourself.'),
    el('button', { type: 'button', class: 'danger', onclick: ask }, 'Erase everything'),
    panel);
}

// Shows a warning with a button to go ahead and one to cancel.
function askFirst(warning, action, onConfirm, onCancel) {
  const error = el('p', { class: 'error', role: 'alert' });
  function confirmed() {
    try {
      onConfirm();
      location.hash = '#/goals';
    } catch (failure) {
      error.textContent = `That didn't work. ${failure.message}`;
    }
  }
  return el('div', { class: 'result missed ask', role: 'alert' },
    el('p', { class: 'warning' }, warning),
    el('button', { type: 'button', class: 'danger', onclick: confirmed }, action),
    el('button', { type: 'button', class: 'secondary', onclick: onCancel }, 'Cancel'),
    error);
}
