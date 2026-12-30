// Checks the app's rules. Open tests.html to run them.
// Tests use a pretend store, so they never touch real saved data.

import { exportBackup, load, readBackup, save } from './storage.js';
import { historyOf } from './history.js';
import { remindersFor } from './reminders.js';
import { buildCalendar, calendarChanges } from './calendar.js';
import {
  checkGoal, checkLog, checkMissAnswers, checkRestart, createGoal, finish, finishLate, leavesRecord,
  notDoneYet, restart, rewardTakenEarly, stateOf, unlock,
} from './goals.js';
import { checkApproval, checkNewPin, createLock, tryPin } from './pin.js';
import {
  approvalCode, approvalLink, createInvite, inviteLink, readApproval, readApprovalCode, readInvite, readSetupCode, setupCode,
} from './invite.js';
import { pointsEarned, pointsPossible } from './points.js';
import { placeFor, stopsOf, trailShape } from './trail.js';
import { checkQuarter, createQuarter, openQuarter, periodOf, periodsToChoose, quarterProgress, quarterState } from './quarter.js';
import { progressOf, statusOf } from './progress.js';
import { checkSession, checkTimes, localText, planSessions, sessionFrom, sortTimes, suggestSession, upcomingByDay } from './schedule.js';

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
  start: '2026-12-28T12:00:00Z',
  end: '2026-12-28T14:00:00Z',
};
const calendarFor = ({ title = 'Build my app' } = {}) => buildCalendar(remindersFor({ id: 'one', name: title }, [session]), now);

test('Storage starts empty', () => equal(load(pretendStore()), { version: 1, availability: {}, goals: [], deletedGoals: [], quarters: [], settings: { name: '', theme: 'auto' } }));

test('Storage returns what was saved', () => {
  const store = pretendStore();
  save({ availability: {}, goals: [{ id: 'one' }] }, store);
  equal(load(store).goals, [{ sessions: [], calendar: [], logs: [], misses: [], hoursAtStart: 0, id: 'one' }]);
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
  sessionHours: '2', dailyHours: '4', points: '50',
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

// The brief's free time: noon to 10pm, Monday to Thursday.
const free = Object.fromEntries([1, 2, 3, 4].map((day) => [day, [{ start: '12:00', end: '22:00' }]]));
function plan(changes = {}, { availability = free, otherSessions = [], now = morning, sessions = [], worked = [] } = {}) {
  const goal = { ...createGoal({ ...example, ...changes }, 'one', now), sessions, logs: worked };
  const result = planSessions({ goal, availability, otherSessions, now });
  return {
    short: result.hoursShort,
    times: result.sessions.map(({ start, end }) => `${start.slice(8).replace('T', ' ')}-${end.slice(11)}`),
  };
}

test('Plan: the example gives five 2-hour sessions', () => equal(plan(), {
  short: 0,
  times: ['28 12:00-14:00', '28 14:30-16:30', '29 12:00-14:00', '29 14:30-16:30', '30 12:00-14:00'],
}));
test('Plan: a 2-hour daily limit is 2 hours short', () => equal(plan({ dailyHours: '2' }), {
  short: 2,
  times: ['28 12:00-14:00', '29 12:00-14:00', '30 12:00-14:00', '31 12:00-14:00'],
}));
test('Plan: starts at the next half hour and stops at the end of free time', () => {
  equal(plan({ hours: '3' }, { now: new Date(2026, 11, 28, 20, 10) }).times, ['28 20:30-22:00', '29 12:00-13:30']);
});
test('Plan: nothing runs past the due time', () => {
  equal(plan({ due: '2026-12-28T13:00' }), { short: 9, times: ['28 12:00-13:00'] });
});
test('Plan: no free time means nothing fits', () => equal(plan({}, { availability: {} }), { short: 10, times: [] }));
test('Plan: works around another goal, with breaks', () => {
  const otherSessions = [{ start: '2026-12-28T13:00', end: '2026-12-28T15:00' }];
  equal(plan({ hours: '2' }, { otherSessions }).times, ['28 12:00-12:30', '28 15:30-17:00']);
});
test('Plan: keeps existing sessions and counts them in the daily limit', () => {
  const sessions = [{ id: 'a', start: '2026-12-28T18:00', end: '2026-12-28T21:00' }];
  equal(plan({ hours: '6' }, { sessions }).times, ['28 12:00-13:00', '29 12:00-14:00']);
});
test('Plan: a session can end at midnight', () => {
  const availability = { 1: [{ start: '22:00', end: '00:00' }] };
  equal(plan({ hours: '2' }, { availability }).times, ['28 22:00-00:00']);
});
test('Plan: start times stay the same when the clocks change', () => {
  const everyDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((day) => [day, [{ start: '06:00', end: '08:00' }]]));
  const { times } = plan({ hours: '700', due: '2027-12-27T18:00' }, { availability: everyDay });
  equal(times.length, 350);
  equal(times.every((time) => time.endsWith('06:00-08:00')), true);
});

const change = (start, end, others = []) => typeof checkSession(
  { start: `2026-12-${start}`, end: `2026-12-${end}` }, example.due, others, morning);
test('Session change: a free slot is accepted', () => equal(change('29T18:00', '29T20:00'), 'undefined'));
test('Session change: past, backwards, too late and overlapping are refused', () => {
  equal(change('28T08:00', '28T10:00'), 'string');
  equal(change('29T18:00', '29T17:00'), 'string');
  equal(change('31T17:00', '31T18:30'), 'string');
  equal(change('29T18:00', '29T20:00', [{ start: '2026-12-29T19:00', end: '2026-12-29T21:00' }]), 'string');
});
test('Session change: ending at 00:00 means that night', () => {
  equal(sessionFrom('2026-12-31', '22:00', '00:00'), { start: '2026-12-31T22:00', end: '2027-01-01T00:00' });
});
test('Storage: goals from step 2 gain the missing lists', () => {
  equal(load(pretendStore('{"version":1,"goals":[{"id":"old"}]}')).goals, [{ sessions: [], calendar: [], logs: [], misses: [], hoursAtStart: 0, id: 'old' }]);
});

const slot = (day, hour) => ({ start: `2026-12-${day}T${hour}:00`, end: `2026-12-${day}T${hour + 1}:00` });
const changes = (sessions, calendar) => calendarChanges({ sessions, calendar }, morning);

test('Calendar: new sessions need adding', () => {
  equal(changes([slot(29, 12)], []), { toAdd: [slot(29, 12)], toDelete: [] });
});
test('Calendar: nothing to do once added', () => {
  equal(changes([slot(29, 12)], [slot(29, 12)]), { toAdd: [], toDelete: [] });
});
test('Calendar: a moved session means one to add and one to delete', () => {
  equal(changes([slot(29, 15)], [slot(29, 12)]), { toAdd: [slot(29, 15)], toDelete: [slot(29, 12)] });
});
test('Calendar: past sessions are left alone', () => {
  equal(changes([slot(27, 12)], [slot(27, 15)]), { toAdd: [], toDelete: [] });
});
test('Calendar: each session has its own id, and it stays the same', () => {
  const ids = () => remindersFor({ id: 'one', name: 'x' }, [slot(29, 12), slot(29, 15)]).map(({ id }) => id);
  equal(new Set(ids()).size, 2);
  equal(ids(), ids());
});

const logs = (...hours) => hours.map((amount, i) => ({ id: String(i), date: '2026-12-28', hours: amount }));
const exampleSessions = [[28, 12], [28, 14.5], [29, 12], [29, 14.5], [30, 12]].map(([day, hour]) => ({
  start: localText(new Date(2026, 11, day, 0, hour * 60)), end: localText(new Date(2026, 11, day, 0, hour * 60 + 120)),
}));
const freeWeek = Object.fromEntries([1, 2, 3, 4].map((day) => [day, [{ start: '12:00', end: '22:00' }]]));
const progressAt = (time, worked = [], sessions = exampleSessions, changes = {}, data = {}) => progressOf(
  { ...createGoal(example, 'one', morning), sessions, logs: worked, ...changes },
  { availability: freeWeek, goals: [], ...data }, time);
const pick = ({ done, left, unplanned, daysLeft }) => ({ done, left, unplanned, daysLeft });

test('Progress: sessions that cover all the work mean on track', () => {
  equal(pick(progressAt(morning)), { done: 0, left: 10, unplanned: 0, daysLeft: 3 });
  equal(statusOf(progressAt(morning)), 'onTrack');
});
test('Progress: a session in progress still counts as planned', () => {
  equal(statusOf(progressAt(new Date(2026, 11, 28, 13))), 'onTrack');
});
test('Progress: a session that is over but not logged puts you at risk', () => {
  const progress = progressAt(new Date(2026, 11, 28, 14));
  equal(pick(progress), { done: 0, left: 10, unplanned: 2, daysLeft: 3 });
  equal(statusOf(progress), 'atRisk');
});
test('Progress: logging the session puts you back on track', () => {
  const progress = progressAt(new Date(2026, 11, 28, 14), logs(2));
  equal(pick(progress), { done: 2, left: 8, unplanned: 0, daysLeft: 3 });
  equal(statusOf(progress), 'onTrack');
});
test('Progress: extra hours never go below zero left', () => {
  const progress = progressAt(new Date(2026, 11, 31, 9), logs(8, 4));
  equal(pick(progress), { done: 12, left: 0, unplanned: 0, daysLeft: 0 });
  equal(statusOf(progress), 'done');
});
test('Progress: hours with no session are at risk while they still fit', () => {
  equal(statusOf(progressAt(morning, [], [])), 'atRisk');
  equal(statusOf(progressAt(morning, logs(5), [])), 'atRisk');
});
test("Progress: hours that don't fit your free time won't fit", () => {
  equal(statusOf(progressAt(morning, [], [], { hours: 40 })), 'wontFit');
  equal(statusOf(progressAt(new Date(2026, 11, 31, 17), [], [])), 'wontFit');
});
test("Progress: other goals' sessions use up free time", () => {
  const busy = { id: 'two', sessions: [28, 29, 30, 31].map((day) => ({ start: `2026-12-${day}T12:00`, end: `2026-12-${day}T22:00` })) };
  equal(statusOf(progressAt(morning, [], [], {}, { goals: [busy] })), 'wontFit');
});
test('Session: one outside your free time is allowed and counts as planned', () => {
  const early = { start: '2026-12-31T08:00', end: '2026-12-31T10:00' };
  equal(checkSession(early, example.due, exampleSessions, morning), undefined);
  equal(statusOf(progressAt(morning, [], exampleSessions.slice(1))), 'atRisk');
  equal(statusOf(progressAt(morning, [], [...exampleSessions.slice(1), early])), 'onTrack');
});
test('Session: the suggested time is the next hour and stops at midnight', () => {
  equal(suggestSession({ sessionHours: 2 }, new Date(2026, 11, 28, 9, 20)), { start: '2026-12-28T10:00', end: '2026-12-28T12:00' });
  equal(suggestSession({ sessionHours: 2 }, new Date(2026, 11, 28, 22, 20)), { start: '2026-12-28T23:00', end: '2026-12-29T00:00' });
  equal(suggestSession({ sessionHours: 2 }, new Date(2026, 11, 28, 23, 20)), { start: '2026-12-29T00:00', end: '2026-12-29T02:00' });
});
test('Progress: with no free time entered, unplanned hours are at risk', () => {
  equal(statusOf(progressAt(morning, [], [], {}, { availability: {} })), 'atRisk');
});
test('Progress: past due starts at the due time', () => {
  equal(progressAt(new Date(2026, 11, 31, 17, 59)).pastDue, false);
  equal(progressAt(new Date(2026, 11, 31, 18)).pastDue, true);
});
test('Plan: a missed session is planned again', () => {
  const sessions = exampleSessions.slice(0, 2);
  equal(plan({ hours: '4' }, { sessions, now: new Date(2026, 11, 28, 14) }).times, ['28 17:00-19:00']);
});
test('Plan: hours logged today count in the daily limit', () => {
  equal(plan({}, { worked: logs(3) }).times[0], '28 12:00-13:00');
});
test('Log: today and earlier days are accepted, later days and bad hours are not', () => {
  equal(checkLog({ date: '2026-12-28', hours: '2' }, morning), undefined);
  equal(checkLog({ date: '2026-12-20', hours: '0.5' }, morning), undefined);
  for (const [date, hours] of [['2026-12-29', '2'], ['', '2'], ['2026-12-28', '0'], ['2026-12-28', '25']]) {
    equal(typeof checkLog({ date, hours }, morning), 'string');
  }
});

const lock = await createLock(' Sam ', '4821');
const tryAt = (current, pin, seconds = 0) => tryPin(current, pin, new Date(morning.getTime() + seconds * 1000));

test('PIN: the PIN itself is not stored', () => {
  equal(JSON.stringify(lock).includes('4821'), false);
  equal(lock.friend, 'Sam');
});
const right = await tryAt(lock, '4821');
test('PIN: the right PIN opens the lock', () => equal(right.opened, true));
const wrong = await tryAt(lock, '4822');
test('PIN: a wrong PIN is refused and counted', () => equal([wrong.opened, wrong.lock.wrongTries], [false, 1]));

let blocked = lock;
for (let i = 0; i < 5; i += 1) blocked = (await tryAt(blocked, '0000')).lock;
const during = await tryAt(blocked, '4821', 59);
const after = await tryAt(blocked, '4821', 60);
test('PIN: five wrong tries cause a 1-minute wait, even for the right PIN', () => equal(during.opened, false));
test('PIN: it works again after the wait', () => equal(after.opened, true));
test('PIN: missing name, short, non-digit and mismatched PINs are refused', () => {
  const fine = { friend: 'Sam', pin: '4821', repeat: '4821' };
  equal(checkNewPin(fine), undefined);
  for (const change of [{ friend: ' ' }, { pin: '123', repeat: '123' }, { pin: 'abcd', repeat: 'abcd' }, { repeat: '4822' }]) {
    equal(typeof checkNewPin({ ...fine, ...change }), 'string');
  }
});

const goalNow = { ...createGoal(example, 'one', morning), sessions: exampleSessions };
const afterDue = new Date(2027, 0, 1, 9);
test('Finish: a goal moves from active to waiting to hit', () => {
  equal(stateOf(goalNow, morning), 'active');
  const waiting = { ...goalNow, ...finish(morning) };
  equal(stateOf(waiting, morning), 'waiting');
  equal(stateOf({ ...waiting, ...unlock(waiting, true, morning) }, morning), 'hit');
});
test('Finish: finished in time still counts if checked after the due time', () => {
  equal(stateOf({ ...goalNow, ...finish(morning) }, afterDue), 'waiting');
});
test('Finish: "not done yet" goes back to active, or missed after the due time', () => {
  const rejected = { ...goalNow, ...finish(morning), ...notDoneYet() };
  equal([stateOf(rejected, morning), stateOf(rejected, afterDue)], ['active', 'missed']);
});
test('Finish: unlocking drops future sessions and records how it was unlocked', () => {
  const result = unlock(goalNow, false, new Date(2026, 11, 29, 9));
  equal([result.sessions.length, result.unlockedWithFriend], [2, false]);
});

const answers = { why: 'Too busy', tookReward: 'yes', worthIt: 'Friends are visiting' };
const missedGoal = { ...goalNow, logs: logs(4) };
const next = { choice: 'sessions', done: example.done, hoursNeeded: '6', due: '2027-01-05T18:00' };

test('Miss: every question needs an answer', () => {
  equal(checkMissAnswers(answers, true), {});
  equal(Object.keys(checkMissAnswers({ why: '', tookReward: '', worthIt: '' }, true)), ['why', 'tookReward']);
  equal(Object.keys(checkMissAnswers({ ...answers, worthIt: ' ' }, true)), ['worthIt']);
  equal(checkMissAnswers({ ...answers, tookReward: 'no', worthIt: '' }, true), {});
});
test('Miss: after the reward is lost, only the first question is asked', () => {
  equal(checkMissAnswers({ why: 'Ill', tookReward: '', worthIt: '' }, false), {});
});
test('Miss: a new due date must be in the future', () => {
  equal(checkRestart(next, missedGoal, afterDue), {});
  equal(Object.keys(checkRestart({ ...next, due: '2026-12-31T18:00' }, missedGoal, afterDue)), ['due']);
});
test('Miss: cutting the scope needs a different "done" and fewer hours', () => {
  equal(Object.keys(checkRestart({ ...next, choice: 'scope' }, missedGoal, afterDue)), ['done', 'hoursNeeded']);
  equal(checkRestart({ ...next, choice: 'scope', done: 'One path works', hoursNeeded: '3' }, missedGoal, afterDue), {});
});
const restarted = restart(missedGoal, answers, next, afterDue);
test('Miss: the reward is gone and the miss is recorded', () => {
  equal([restarted.reward, restarted.rewardAt, restarted.sessions, restarted.hours], [null, null, [], 10]);
  const { reward, tookReward, why, worthIt, logged, due } = restarted.misses[0];
  equal({ reward, tookReward, why, worthIt, logged, due },
    { reward: 'NYE party', tookReward: true, ...{ why: answers.why, worthIt: answers.worthIt }, logged: 4, due: example.due });
});
test('Miss: a session you miss after restarting is unplanned work again', () => {
  equal(stateOf(restarted, afterDue), 'active');
  const withSession = { ...restarted, sessions: [{ start: '2027-01-02T12:00', end: '2027-01-02T14:00' }] };
  const data = { availability: {}, goals: [] };
  equal([afterDue, new Date(2027, 0, 2, 15)].map((time) => progressOf(withSession, data, time).unplanned), [4, 6]);
});
test('Miss: finishing later counts as late, and missing again is possible', () => {
  equal(stateOf({ ...restarted, ...finishLate(restarted, afterDue) }, afterDue), 'late');
  equal(stateOf(restarted, new Date(2027, 0, 6)), 'missed');
  equal(restart(restarted, answers, next, afterDue).misses.map(({ tookReward }) => tookReward), [true, false]);
});
const invited = { ...createGoal({ ...example, name: 'Café 🎉 "app"' }, 'one', morning), invite: createInvite(' Sam ') };
const linkFor = (goal) => inviteLink('https://example.test/earned/', goal, 'Alex');
const partOf = (link) => link.split('#/friend/')[1].split('/')[0];
test('Link: your friend sees the same goal, accents and emoji included', () => {
  const { from, friend, name, done, due, reward, rewardAt } = readInvite(partOf(linkFor(invited)));
  equal([from, friend, name, done, due, reward, rewardAt],
    ['Alex', 'Sam', 'Café 🎉 "app"', invited.done, invited.due, invited.reward, invited.rewardAt]);
});
test('Link: safe to send, and a cut-off or made-up link is refused', () => {
  const link = linkFor(invited);
  equal(/^[\w:/.#-]+\/pin$/.test(link), true);
  equal([partOf(link).slice(0, -9), '', 'hello', '!!'].map(readInvite), [undefined, undefined, undefined, undefined]);
});
const farLock = await createLock('Sam', '482193');
const code = setupCode(invited.invite.id, farLock);
const accepted = readSetupCode(`Setup code for "x". Copy this.\n\n${code}\nthanks!`, invited.invite);
const farRight = await tryPin(accepted.lock, '482193', morning);
const farWrong = await tryPin(accepted.lock, '482194', morning);
test('Setup code: works inside a longer message, and only the right PIN opens it', () => {
  equal([accepted.lock.friend, accepted.lock.remote, farRight.opened, farWrong.opened], ['Sam', true, true, false]);
});
test('Setup code: does not contain the PIN', () => equal(JSON.stringify(accepted).includes('482193'), false));
test('Setup code: cut-off, changed, missing and older codes are refused', () => {
  const changed = code.slice(0, 40) + (code[40] === '0' ? '1' : '0') + code.slice(41);
  const refused = [code.slice(0, -5), changed, 'hello', ''].map((text) => readSetupCode(text, invited.invite));
  equal(refused.map(({ lock, message }) => [lock === undefined, Boolean(message)]), refused.map(() => [true, true]));
  equal(readSetupCode(code, createInvite('Sam')).lock, undefined);
});
test('PIN: a friend far away needs at least 6 digits', () => {
  equal(checkNewPin({ friend: 'Sam', pin: '48219', repeat: '48219' }, 6), 'Use 6 to 8 digits.');
  equal(checkNewPin({ friend: 'Sam', pin: '482193', repeat: '482193' }, 6), undefined);
});
test('Miss: a link still waiting for its code is dropped with the reward', () => {
  equal(restart(invited, answers, next, afterDue).invite, null);
});
test('Delete: goals with a PIN or a miss leave a record', () => {
  equal([leavesRecord(goalNow), leavesRecord({ ...goalNow, lock }), leavesRecord(restarted)], [false, true, true]);
});

const hitGoal = { ...goalNow, lock, ...finish(morning), ...unlock(goalNow, true, morning) };
const aloneGoal = { ...hitGoal, unlockedWithFriend: false };
const lateGoal = { ...restarted, ...finishLate(restarted, afterDue) };
const deletedAt = (goal, time) => ({ ...goal, deletedAt: time.toISOString() });
const totalsFor = (goals, deletedGoals = []) => historyOf({ goals, deletedGoals }, afterDue).totals;
const none = { hit: 0, withoutFriend: 0, missed: 0, unearned: 0, late: 0, deleted: 0 };

test('History: goals hit, with and without your friend', () => {
  equal(totalsFor([hitGoal, aloneGoal]), { ...none, hit: 2, withoutFriend: 1 });
});
test('History: a miss with the reward taken, then finished late', () => {
  equal(totalsFor([lateGoal]), { ...none, missed: 1, unearned: 1, late: 1 });
});
test('History: a missed goal counts before you answer, and goals in progress do not', () => {
  equal(historyOf({ goals: [goalNow], deletedGoals: [] }, afterDue).totals, { ...none, missed: 1 });
  equal(historyOf({ goals: [goalNow], deletedGoals: [] }, morning).totals, none);
});
test('History: deleting early, deleting after a miss and deleting after a win', () => {
  equal(totalsFor([], [deletedAt(goalNow, morning)]), { ...none, deleted: 1 });
  equal(totalsFor([], [deletedAt(goalNow, afterDue)]), { ...none, missed: 1 });
  equal(totalsFor([], [deletedAt(hitGoal, afterDue)]), { ...none, hit: 1 });
});

const fullStore = pretendStore();
save({ availability: free, goals: [hitGoal, restarted], deletedGoals: [deletedAt(goalNow, morning)] }, fullStore);
const backupText = exportBackup(morning, fullStore);
test('Backup: everything comes back the same', () => {
  equal(readBackup(backupText).data, load(fullStore));
  equal(readBackup(backupText).savedAt, morning.toISOString());
});
test('Backup: damaged and unrelated files are refused', () => {
  throws(() => readBackup(backupText.slice(0, -20)));
  throws(() => readBackup('{"hello":"world"}'));
  throws(() => readBackup('null'));
  for (const damage of [{ due: 'soon' }, { hours: 'ten' }, { sessions: 'none' }, { logs: [{ hours: 2 }] }]) {
    const backup = JSON.parse(backupText);
    Object.assign(backup.data.goals[0], damage);
    throws(() => readBackup(JSON.stringify(backup)));
  }
});

test('Miss: a reward taken early is remembered, and one given up is not', () => {
  equal(rewardTakenEarly(restarted), 'NYE party');
  equal(rewardTakenEarly(restart(missedGoal, { ...answers, tookReward: 'no' }, next, afterDue)), undefined);
  equal(historyOf({ goals: [lateGoal], deletedGoals: [] }, afterDue).events.find(({ type }) => type === 'late').takenEarly, true);
});

test('Sessions tab: all goals together, by day, without sessions that are over', () => {
  const one = { id: 'a', name: 'A', sessions: [slot(28, 12), slot(29, 15)] };
  const two = { id: 'b', name: 'B', sessions: [slot(29, 12), slot(27, 12)] };
  const days = upcomingByDay([one, two], morning);
  equal(days.map(({ date, sessions }) => [date, sessions.map(({ goalName }) => goalName)]),
    [['2026-12-28', ['A']], ['2026-12-29', ['B', 'A']]]);
});
test('Settings: kept in backups, and unknown colors are refused', () => {
  const store = pretendStore();
  save({ ...load(store), settings: { name: 'Sam', theme: 'night' } }, store);
  const text = exportBackup(morning, store);
  equal(readBackup(text).data.settings, { name: 'Sam', theme: 'night' });
  throws(() => readBackup(text.replace('"night"', '"purple"')));
});

const finishedGoal = { ...goalNow, lock: accepted.lock, ...finish(morning) };
const request = readApproval(approvalLink('https://example.test/', finishedGoal, 'Alex').split('#/approve/')[1].split('/')[0]);
const friendTry = await tryPin({ ...request, approval: true, wrongTries: 0, waitUntil: 0 }, '482193', morning);
const approved = readApprovalCode(`Approved!\n\n${approvalCode(friendTry.proof)}`);
const opensOwn = await checkApproval(accepted.lock, approved.proof);
const samePin = await createLock('Sam', '482193');
const opensOther = await checkApproval(samePin, approved.proof);
const opensWithHash = await checkApproval(accepted.lock, accepted.lock.hash);
test('Approval: the code opens its own goal, but not another goal with the same PIN', () => {
  equal([friendTry.opened, opensOwn, opensOther], [true, true, false]);
});
test('Approval: what is saved on your phone is not enough to approve', () => equal(opensWithHash, false));
test('Approval: neither the link nor the code shows the PIN, and damaged codes are refused', () => {
  equal(JSON.stringify([request, approved]).includes('482193'), false);
  equal([approvalCode(friendTry.proof).slice(0, -3), 'hello', code].map((text) => readApprovalCode(text).proof), [undefined, undefined, undefined]);
  equal(['', 'abc'].map(readApproval), [undefined, undefined]);
});
const { approval, ...olderLock } = { ...samePin, hash: friendTry.proof, salt: request.salt };
const olderOpens = await tryPin(olderLock, '482193', morning);
const olderApproves = await checkApproval(olderLock, friendTry.proof);
test('Approval: locks from before this update still open with the PIN', () => {
  equal([olderOpens.opened, olderApproves], [true, false]);
});

const withPoints = (changes) => ({ ...goalNow, points: 50, ...changes });
const onTime = (withFriend) => withPoints({ finishedAt: morning.toISOString(), unlockedAt: morning.toISOString(), unlockedWithFriend: withFriend });
const lateWith = (tookReward) => {
  const again = restart(withPoints(), { ...answers, tookReward }, next, afterDue);
  return { ...again, ...finishLate(again, afterDue) };
};
test('Points: full, half without your friend, half when late, none if you took the reward', () => {
  equal([onTime(true), onTime(false), lateWith('no'), lateWith('yes')].map(pointsEarned), [50, 25, 25, 0]);
});
test('Points: nothing until your friend unlocks it, and none for goals from before points', () => {
  equal([withPoints(), withPoints(finish(morning)), { ...onTime(true), points: undefined }].map(pointsEarned), [0, 0, 0]);
  equal(pointsPossible(restart(withPoints(), { ...answers, tookReward: 'no' }, next, afterDue)), 25);
});
test('Points: missing twice does not halve them twice', () => {
  const once = restart(withPoints(), { ...answers, tookReward: 'no' }, next, afterDue);
  const twice = restart(once, { ...answers, tookReward: '' }, next, afterDue);
  equal(pointsEarned({ ...twice, ...finishLate(twice, afterDue) }), 25);
});
test('Points: 10 to 100 in tens', () => {
  equal(['', '5', '15', '110', '0'].map((points) => badFields({ points })), Array(5).fill(['points']));
  equal(['10', '100'].map((points) => badFields({ points })), [[], []]);
});

const spring = periodOf(new Date(2027, 1, 10));
const quarterInput = { target: '100', reward: 'Trip', rewardAt: '2027-04-10' };
const quarter = createQuarter(quarterInput, spring, 'q', morning);
const doneOn = (year, month, day, points = 50) => {
  const at = new Date(year, month - 1, day, 23, 30).toISOString();
  return withPoints({ points, finishedAt: at, unlockedAt: new Date(2027, 3, 5).toISOString(), unlockedWithFriend: true });
};
const holding = (...goals) => ({ goals, deletedGoals: [], quarters: [quarter] });
const february = new Date(2027, 1, 10);
const april = new Date(2027, 3, 1);
test('Quarter: names and dates, including the end of the year', () => {
  equal(spring, { name: 'January to March 2027', start: '2027-01-01', end: '2027-03-31' });
  equal(periodsToChoose([], morning).map(({ start }) => start), ['2026-10-01', '2027-01-01']);
  equal(periodsToChoose([quarter], morning).map(({ start }) => start), ['2026-10-01']);
});
test('Quarter: the target, reward and date are checked', () => {
  equal(checkQuarter(quarterInput, spring), {});
  equal(Object.keys(checkQuarter({ target: '105', reward: ' ', rewardAt: '2027-03-30' }, spring)), ['target', 'reward', 'rewardAt']);
});
test('Quarter: points count by the day you finished, first and last day included', () => {
  const data = holding(doneOn(2026, 12, 31), doneOn(2027, 1, 1, 20), doneOn(2027, 3, 31, 30), doneOn(2027, 4, 1));
  const { earned, toGo } = quarterProgress(quarter, data, february);
  equal([earned, toGo], [50, 50]);
});
test('Quarter: a finished goal you deleted keeps its points', () => {
  equal(quarterProgress(quarter, { goals: [], deletedGoals: [doneOn(2027, 2, 1)] }, february).earned, 50);
});
test('Quarter: upcoming, active, reached early and missed', () => {
  const enough = holding(doneOn(2027, 2, 1), doneOn(2027, 2, 2));
  const half = holding(doneOn(2027, 2, 1));
  equal([[half, morning], [half, february], [enough, february], [enough, april], [half, april]]
    .map(([data, time]) => quarterState(quarter, data, time)), ['upcoming', 'active', 'reached', 'reached', 'missed']);
  equal(quarterState(quarter, half, new Date(2027, 2, 31, 23, 59)), 'active');
});
test('Quarter: not missed while a friend still has to check enough points', () => {
  const unchecked = { ...doneOn(2027, 3, 31, 100), unlockedAt: null };
  equal(quarterState(quarter, holding(unchecked), april), 'checking');
});
test('Quarter: finished ones make room for the next', () => {
  const done = { ...quarter, unlockedAt: april.toISOString(), unlockedWithFriend: true };
  equal(openQuarter({ ...holding(), quarters: [done] }, april), undefined);
  equal(openQuarter(holding(), april).id, 'q');
});
test('Quarter: kept in backups, and damaged ones are refused', () => {
  const store = pretendStore();
  save({ ...load(store), quarters: [quarter] }, store);
  const text = exportBackup(morning, store);
  equal(readBackup(text).data.quarters, [quarter]);
  throws(() => readBackup(text.replace('"target": 100', '"target": "lots"')));
});

test('Map: the trail runs from the start to the summit, with even steps', () => {
  for (const target of [10, 100, 300, 5000]) {
    const shape = trailShape(target);
    equal([placeFor(shape, target, target), placeFor(shape, target + 50, target)].map(({ x, y }) => [Math.abs(x), y]), [[0, 0], [0, 0]]);
    equal(placeFor(shape, 0, target).y, shape.depth);
    equal(shape.line.every(({ x }) => Math.abs(x) <= 115), true);
    equal(shape.steps, target / 10);
  }
  const shape = trailShape(300);
  const heights = [0, 50, 55, 100, 200, 300].map((points) => placeFor(shape, points, 300).y);
  equal(heights, [...heights].sort((a, b) => b - a));
});
test('Map: finished goals, then stops ahead in order of their due dates', () => {
  const open = (id, due, points) => withPoints({ id, due, points });
  const data = holding(open('b', '2027-03-20T18:00', 30), doneOn(2027, 1, 20, 20), open('a', '2027-02-20T18:00', 40));
  const { earned, done, ahead } = stopsOf(quarter, data, february);
  equal([earned, done.map(({ at }) => at), ahead.map(({ id, at }) => [id, at])], [20, [20], [['a', 60], ['b', 90]]]);
});
test('Map: a missed goal has no stop, and comes back with half its points after a restart', () => {
  const missed = withPoints({ id: 'a', due: '2027-02-01T18:00', points: 40 });
  const later = withPoints({ id: 'b', due: '2027-03-20T18:00', points: 30 });
  equal(stopsOf(quarter, holding(missed, later), february).ahead.map(({ id, at }) => [id, at]), [['b', 30]]);
  const again = restart(missed, { ...answers, tookReward: 'no' }, { ...next, due: '2027-03-01T18:00' }, february);
  equal(stopsOf(quarter, holding(again, later), february).ahead.map(({ id, at }) => [id, at]), [['a', 20], ['b', 50]]);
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
