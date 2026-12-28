// Step 1 only: a small page that tests saving and calendar alerts on an iPhone.
// The real screens replace this in step 2.

import { load, save } from './storage.js';
import { remindersFor } from './reminders.js';
import { buildCalendar } from './calendar.js';

const byId = (id) => document.getElementById(id);
const MINUTE = 60 * 1000;

const fromHomeScreen = navigator.standalone === true
  || matchMedia('(display-mode: standalone)').matches;
byId('opened-from').textContent = fromHomeScreen
  ? 'Opened from your Home Screen.'
  : 'Opened in a browser. Add it to your Home Screen, then open it there before testing.';

try {
  const { note } = load();
  if (note) {
    byId('note').value = note;
    byId('note-status').textContent = `Found your saved text: ${note}`;
  }
} catch (error) {
  byId('note-status').textContent = `Couldn't read your saved data. ${error.message}`;
}

byId('note-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    save({ ...load(), note: byId('note').value });
    byId('note-status').textContent = 'Saved. Close the app fully, then open it again.';
  } catch (error) {
    byId('note-status').textContent = `Couldn't save. ${error.message}`;
  }
});

function sampleFile() {
  const now = new Date();
  const soon = new Date(now.getTime() + 35 * MINUTE);
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  const sessions = [
    { id: crypto.randomUUID(), title: 'Earned test: soon', start: soon },
    { id: crypto.randomUUID(), title: 'Earned test: tomorrow', start: noon },
  ].map((session) => ({ ...session, end: new Date(session.start.getTime() + 30 * MINUTE) }));

  return new File([buildCalendar(remindersFor(sessions), now)], 'earned-test.ics', { type: 'text/calendar' });
}

byId('calendar-open').addEventListener('click', () => {
  const url = URL.createObjectURL(sampleFile());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'earned-test.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), MINUTE);
  byId('calendar-status').textContent = 'File made. If nothing opened, try way 2.';
});

byId('calendar-share').addEventListener('click', async () => {
  const files = [sampleFile()];
  if (!navigator.canShare?.({ files })) {
    byId('calendar-status').textContent = "This browser can't share calendar files.";
    return;
  }
  try {
    await navigator.share({ files });
    byId('calendar-status').textContent = 'Share menu finished. Check your calendar.';
  } catch (error) {
    byId('calendar-status').textContent = error.name === 'AbortError'
      ? 'Share menu closed.'
      : `Couldn't share. ${error.message}`;
  }
});
