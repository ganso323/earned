// Checks the app's rules. Open tests.html to run them.
// Tests use a pretend store, so they never touch real saved data.

import { load, save } from './storage.js';
import { remindersFor } from './reminders.js';
import { buildCalendar } from './calendar.js';

const results = [];

function test(name, check) {
  try {
    check();
    results.push({ name, passed: true });
  } catch (error) {
    results.push({ name: `${name}: ${error.message}`, passed: false });
  }
}

function equal(actual, expected) {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== b) throw new Error(`expected ${b}, got ${a}`);
}

function throws(action) {
  try { action(); } catch { return; }
  throw new Error('expected an error');
}

function pretendStore(text = null) {
  return { getItem: () => text, setItem: (key, value) => { text = value; } };
}

const now = new Date('2026-12-28T09:00:00Z');
const session = {
  id: 'one',
  title: 'Build my app',
  start: new Date('2026-12-28T12:00:00Z'),
  end: new Date('2026-12-28T14:00:00Z'),
};
const calendarFor = (changes) => buildCalendar(remindersFor([{ ...session, ...changes }]), now);

test('Storage starts empty', () => equal(load(pretendStore()), { version: 1 }));

test('Storage returns what was saved', () => {
  const store = pretendStore();
  save({ note: 'hello' }, store);
  equal(load(store).note, 'hello');
});

test('Storage refuses damaged data', () => throws(() => load(pretendStore('{oops'))));

test('Storage refuses data from another version', () => throws(() => load(pretendStore('{"version":99}'))));

test('Calendar has the right start, end and alert', () => {
  const lines = calendarFor().split('\r\n');
  for (const line of ['DTSTART:20261228T120000Z', 'DTEND:20261228T140000Z', 'TRIGGER:-PT30M']) {
    equal(lines.includes(line), true);
  }
});

test('Calendar escapes special characters', () => {
  equal(calendarFor({ title: 'Plan, build; test' }).includes('SUMMARY:Plan\\, build\\; test'), true);
});

test('Calendar lines stay within 75 bytes and rejoin correctly', () => {
  const title = 'Déjà vu 🎉 '.repeat(20).trim();
  const text = calendarFor({ title });
  const longest = Math.max(...text.split('\r\n').map((line) => new TextEncoder().encode(line).length));
  equal(longest <= 75, true);
  equal(text.replaceAll('\r\n ', '').includes(`SUMMARY:${title}`), true);
});

const failed = results.filter((result) => !result.passed).length;
document.getElementById('summary').textContent = failed
  ? `${failed} of ${results.length} tests failed`
  : `All ${results.length} tests passed`;
document.getElementById('results').append(...results.map(({ name, passed }) => {
  const item = document.createElement('li');
  item.textContent = `${passed ? 'Pass' : 'FAIL'}: ${name}`;
  return item;
}));
