// The quarterly goal: setting it up, following it and unlocking its big reward.

import { el, formatDateTime, rowLink } from '../dom.js';
import { load, save, updateQuarter } from '../storage.js';
import {
  asGoal, checkQuarter, createQuarter, openQuarter, periodsToChoose, quarterProgress, quarterState,
} from '../quarter.js';
import { celebrate } from './confetti.js';
import { field, selectField, showErrors } from './form.js';
import { inviteSection } from './invite.js';
import { lockForm } from './lock.js';
import { questionsForm } from './missed.js';
import { unlockPanel } from './unlock.js';

const RESULTS = {
  hit: 'Big reward unlocked', lost: 'Missed', deleted: 'Deleted', upcoming: 'Not started yet', active: 'In progress',
  reached: 'Target reached', checking: 'Waiting for a friend to check', missed: 'Missed. Open it to answer.',
};

// The card at the top of the Goals screen.
export function quarterCard(data, now) {
  const quarter = openQuarter(data, now);
  if (!quarter) {
    return el('div', { class: 'card menu' }, periodsToChoose(data.quarters, now).length
      ? rowLink('#/quarter', 'Set a quarterly goal', 'Earn points towards a big reward')
      : rowLink('#/quarters', 'Quarterly goals', 'See how they went'));
  }
  return el('a', { class: 'card quarter', href: `#/quarter/${quarter.id}` },
    el('strong', {}, `Big reward: ${quarter.reward}`),
    ...progressLines(quarter, data, now),
    !quarter.lock ? el('span', { class: 'status' }, "Not locked yet. Your friend's PIN is missing.") : null);
}

function progressLines(quarter, data, now) {
  const progress = quarterProgress(quarter, data, now);
  return [
    el('progress', { max: quarter.target, value: Math.min(progress.earned, quarter.target), 'aria-label': 'Points earned' }),
    el('span', {}, `${progress.earned} of ${quarter.target} points, ${quarter.name}`),
    el('span', { class: 'status' }, statusLine(quarterState(quarter, data, now), progress, quarter)),
  ];
}

export function statusLine(state, { toGo, waiting, daysLeft }, quarter) {
  if (state === 'active') return `${toGo} points to go, ${timeLeft(daysLeft)}`;
  if (state === 'upcoming') return `Starts ${formatDateTime(quarter.start)}`;
  if (state === 'reached') return 'You reached your target. Unlock your big reward.';
  if (state === 'checking') return `Quarter over. ${waiting} points are waiting for a friend to check.`;
  return RESULTS[state];
}

function timeLeft(days) {
  if (days === 1) return 'last day';
  return days < 14 ? `${days} days left` : `${Math.floor(days / 7)} weeks left`;
}

// With no id, this is the form for a new quarterly goal.
export function quarterScreen(id, refresh) {
  if (!id) return setUp();
  const data = load();
  const now = new Date();
  const quarter = data.quarters.find((item) => item.id === id);
  if (!quarter) return [el('h1', {}, 'Quarterly goal not found'), el('a', { class: 'button', href: '#/quarters' }, 'See quarterly goals')];

  const error = el('p', { class: 'error', role: 'alert' });
  function store(changes) {
    try {
      updateQuarter(id, changes);
      refresh();
      if (changes.unlockedAt) celebrate();
    } catch (failure) {
      error.textContent = `Couldn't save. ${failure.message}`;
    }
  }

  const state = quarterState(quarter, data, now);
  const isFinished = ['hit', 'lost', 'deleted'].includes(state);
  const { counted, open, waiting } = quarterProgress(quarter, data, now);
  const detail = (term, text) => [el('dt', {}, term), el('dd', {}, text)];

  return [
    el('h1', {}, quarter.name),
    ...(isFinished ? [resultView(quarter, state)] : [actionFor(quarter, state, store)]),
    error,
    el('section', { class: 'quarter' }, el('h2', {}, 'Points'), ...progressLines(quarter, data, now),
      counted.length
        ? el('ul', {}, ...counted.map(({ name, points }) => el('li', {}, `${name}: ${points} points`)))
        : el('p', { class: 'hint' }, 'No points yet. Finish goals this quarter to earn them.'),
      !isFinished && waiting ? el('p', { class: 'hint' }, `${waiting} more points are waiting for a friend to check.`) : null,
      !isFinished && open ? el('p', { class: 'hint' }, `Goals in progress could add ${open} points.`) : null),
    el('dl', { class: 'card' },
      ...detail('Target', `${quarter.target} points by ${formatDateTime(quarter.end)}`),
      ...detail('Big reward', `${quarter.reward}, ${formatDateTime(quarter.rewardAt)}`),
      ...(quarter.lock ? detail('PIN held by', quarter.lock.friend) : [])),
    ...(isFinished ? [] : [deleteButton(quarter, error)]),
  ].filter(Boolean);
}

// What there is to do right now, if anything.
function actionFor(quarter, state, store) {
  if (state === 'missed') return missedView(quarter, store);
  if (!quarter.lock && quarter.invite) return inviteSection(asGoal(quarter), store);
  if (!quarter.lock) {
    return el('section', {}, el('h2', {}, "Add your friend's PIN"), lockForm(asGoal(quarter), {
      onLock: (lock) => store({ lock }), onInvite: (invite) => store({ invite }),
    }));
  }
  return state === 'reached' ? reachedView(quarter, store) : null;
}

function reachedView(quarter, store) {
  const { friend } = quarter.lock;
  const readLock = () => load().quarters.find(({ id }) => id === quarter.id).lock;
  const open = (withFriend) => ({ unlockedAt: new Date().toISOString(), unlockedWithFriend: withFriend });

  function unlockAlone() {
    if (confirm(`Unlock without ${friend}? Past quarters will always show it.`)) store(open(false));
  }
  return el('section', { class: 'result' },
    el('h2', {}, 'You reached your target'),
    el('p', { class: 'reward' }, quarter.reward),
    el('p', {}, `Show ${friend} your points to unlock it.`),
    unlockPanel({
      item: asGoal(quarter), readLock,
      saveLock: (lock) => updateQuarter(quarter.id, { lock }),
      onUnlock: (lock) => store({ lock, ...open(true) }),
    }),
    el('button', { type: 'button', class: 'secondary', onclick: unlockAlone }, `Unlock without ${friend}`));
}

function missedView(quarter, store) {
  return el('section', { class: 'result missed' },
    el('h2', {}, 'You missed your quarterly goal'),
    el('p', {}, `You haven't earned your big reward, "${quarter.reward}". The next quarter starts from zero.`),
    questionsForm(quarter, ({ why, tookReward, worthIt }) => store({
      invite: null,
      miss: {
        why: why.trim(), tookReward: tookReward === 'yes',
        worthIt: tookReward === 'yes' ? worthIt.trim() : '', answeredAt: new Date().toISOString(),
      },
    }), 'Save answers'));
}

function resultView(quarter, state) {
  const { miss, lock, reward } = quarter;
  const lines = {
    hit: () => [quarter.unlockedWithFriend ? `${lock.friend} checked it. You earned it.` : `Unlocked without ${lock.friend}.`],
    lost: () => [
      miss.tookReward ? 'You took the big reward unearned.' : 'You gave up the big reward.',
      `Why you missed it: ${miss.why}`,
      ...(miss.tookReward ? [`Why it was worth it: ${miss.worthIt}`] : []),
    ],
    deleted: () => [`Deleted ${formatDateTime(quarter.deletedAt)}`],
  }[state]();
  return el('section', { class: `result${state === 'hit' ? '' : ' missed'}` },
    el('h2', {}, RESULTS[state]), el('p', { class: 'reward' }, reward), ...lines.map((line) => el('p', {}, line)));
}

// Once your friend has locked it, deleting leaves a record.
function deleteButton(quarter, error) {
  function remove() {
    const record = quarter.lock ? ' Past quarters will show it as deleted.' : '';
    if (!confirm(`Delete this quarterly goal? You can't undo this.${record}`)) return;
    try {
      const data = load();
      save({
        ...data,
        quarters: quarter.lock
          ? data.quarters.map((item) => (item.id === quarter.id ? { ...item, invite: null, deletedAt: new Date().toISOString() } : item))
          : data.quarters.filter(({ id }) => id !== quarter.id),
      });
      location.replace('#/goals');
    } catch (failure) {
      error.textContent = `Couldn't delete. ${failure.message}`;
    }
  }
  return el('button', { type: 'button', class: 'danger', onclick: remove }, 'Delete quarterly goal');
}

function setUp() {
  const now = new Date();
  const periods = periodsToChoose(load().quarters, now);
  if (!periods.length) return [el('h1', {}, 'Quarterly goal'), el('p', {}, 'This quarter and the next one already have goals.')];

  const page = el('div', {});
  // With two weeks or less to go, the next quarter is the sensible choice.
  const options = periods.map(({ start, name }) => [start, name]);
  const form = el('form', { class: 'card', novalidate: true, onsubmit: submit },
    selectField('period', 'Quarter', options),
    field('target', 'Points target', { type: 'number', inputmode: 'numeric', min: 10, step: 10 },
      'Leave some room. If your goals add up to about 400 points, aim for 300.'),
    field('reward', 'Big reward', { maxlength: 100 }, 'Something worth three months, such as a trip or a shopping day.'),
    field('rewardAt', 'Date of the reward', { type: 'date' }, 'On or after the last day of the quarter.'),
    el('p', { class: 'warning' }, "It's all or nothing: miss the target and the whole reward is lost. You can't change it later."),
    el('button', { type: 'submit' }, "Next: friend's PIN"));
  const soonOver = periods.length > 1 && (new Date(`${periods[1].start}T00:00`) - now) < 14 * 24 * 60 * 60 * 1000;
  if (soonOver) form.querySelector('select').value = periods[1].start;

  function submit(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(form));
    const period = periods.find(({ start }) => start === input.period);
    const errors = checkQuarter(input, period);
    showErrors(form, errors);
    if (!Object.keys(errors).length) showLock(createQuarter(input, period, crypto.randomUUID(), new Date()));
  }

  // Like a goal, it's only saved once your friend has set the PIN or you've chosen to send a link.
  function showLock(quarter) {
    const keep = (changes) => {
      const data = load();
      save({ ...data, quarters: [...data.quarters, { ...quarter, ...changes }] });
      location.replace(`#/quarter/${quarter.id}`);
    };
    page.replaceChildren(
      el('h1', {}, "Friend's PIN"),
      el('section', {}, lockForm(asGoal(quarter), { onLock: (lock) => keep({ lock }), onInvite: (invite) => keep({ invite }) })),
      el('button', { type: 'button', class: 'secondary', onclick: showForm }, 'Back to the quarterly goal'));
    scrollTo(0, 0);
  }

  function showForm() {
    page.replaceChildren(el('h1', {}, 'Quarterly goal'), form);
    scrollTo(0, 0);
  }
  showForm();
  return [page];
}

// Every quarterly goal, newest first. Opened from Profile.
export function quartersScreen() {
  const data = load();
  const now = new Date();
  const quarters = [...data.quarters].sort((a, b) => b.start.localeCompare(a.start) || b.createdAt.localeCompare(a.createdAt));
  return [
    el('h1', {}, 'Quarterly goals'),
    quarters.length
      ? el('div', { class: 'card menu' }, ...quarters.map((quarter) => rowLink(`#/quarter/${quarter.id}`, quarter.name,
        `${quarterProgress(quarter, data, now).earned} of ${quarter.target} points. ${RESULTS[quarterState(quarter, data, now)]}`)))
      : el('p', {}, 'No quarterly goals yet.'),
    ...(periodsToChoose(data.quarters, now).length ? [el('a', { class: 'button', href: '#/quarter' }, 'Set a quarterly goal')] : []),
  ];
}
