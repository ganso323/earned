// Checks the app's rules. Open tests.html to run them.
// Tests use a pretend store, so they never touch real saved data.

import { load, save } from './storage.js';
import { remindersFor } from './reminders.js';
import { buildCalendar } from './calendar.js';
import { checkGoal, createGoal } from './goals.js';
import { checkTimes, sortTimes } from './schedule.js';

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

test('Storage starts empty', () => equal(load(pretendStore()), { version: 1, availability: {}, goals: [] }));

test('Storage returns what was saved', () => {
  const store = pretendStore();
  save({ availability: {}, goals: [{ id: 'one' }] }, store);
  equal(load(store).goals, [{ id: 'one' }]);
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

// The example from the project brief, checked at 9am on Monday Dec 28, 2026.
const morning = new Date(2026, 11, 28, 9);
const example = {
  name: 'Build my first app', done: 'Both paths work on my phone', hours: '10',
  due: '2026-12-31T18:00', reward: 'NYE party', rewardAt: '2026-12-31T20:00',
  sessionHours: '2', dailyHours: '4',
};
const badFields = (changes) => Object.keys(checkGoal({ ...example, ...changes }, morning));

test('Goal: the example is accepted', () => equal(badFields(), []));
test('Goal: due at the same time as the reward is accepted', () => equal(badFields({ due: example.rewardAt }), []));
test('Goal: due one minute after the reward is refused', () => equal(badFields({ due: '2026-12-31T20:01' }), ['due']));
test('Goal: due in the past is refused', () => equal(badFields({ due: '2026-12-28T08:59' }), ['due']));
test('Goal: every empty field is reported', () => {
  const empty = Object.fromEntries(Object.keys(example).map((key) => [key, '']));
  equal(badFields(empty).sort(), Object.keys(example).sort());
});
test('Goal: zero, negative and quarter hours are refused', () => {
  for (const hours of ['0', '-1', '1.25']) equal(badFields({ hours }), ['hours']);
});
test('Goal: a daily limit shorter than a session is refused', () => equal(badFields({ dailyHours: '1' }), ['dailyHours']));
test('Goal: hours are stored as numbers', () => equal(createGoal(example, 'one', morning).hours, 10));

test('Free time: noon to 10pm is accepted', () => equal(checkTimes([{ start: '12:00', end: '22:00' }]), undefined));
test('Free time: ending at midnight is accepted', () => equal(checkTimes([{ start: '18:00', end: '00:00' }]), undefined));
test('Free time: missing, backwards and overlapping times are refused', () => {
  for (const times of [
    [{ start: '12:00', end: '' }],
    [{ start: '22:00', end: '12:00' }],
    [{ start: '15:00', end: '18:00' }, { start: '12:00', end: '16:00' }],
  ]) equal(typeof checkTimes(times), 'string');
});
test('Free time: times are put in order', () => {
  const [early, late] = [{ start: '08:00', end: '09:00' }, { start: '12:00', end: '13:00' }];
  equal(sortTimes([late, early]), [early, late]);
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
