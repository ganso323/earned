// Finishing a goal: you say it's done, your friend checks it and unlocks the reward.

import { el, formatDateTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { finish, finishLate, notDoneYet, rewardTakenEarly, stateOf, unlock } from '../goals.js';
import { tryPin } from '../pin.js';
import { inviteSection } from './invite.js';
import { lockForm, pinPad } from './lock.js';
import { missedSection } from './missed.js';
import { shareButtons } from './share.js';

// refresh redraws the whole goal page.
export function finishSection(goalId, refresh) {
  const goal = load().goals.find(({ id }) => id === goalId);
  const error = el('p', { class: 'error', role: 'alert' });

  function store(changes) {
    try {
      updateGoal(goalId, changes);
      refresh();
    } catch (failure) {
      error.textContent = `Couldn't save. ${failure.message}`;
    }
  }

  const state = stateOf(goal, new Date());
  if (state === 'hit') return hitView(goal);
  if (state === 'waiting') return waitingView(goal, store, error);
  if (state === 'late') return lateView(goal);
  if (state === 'missed') return missedSection(goalId, refresh);
  if (goal.reward && !goal.lock && goal.invite) return el('div', {}, inviteSection(goal, store), error);
  if (goal.reward && !goal.lock) {
    return el('section', {}, el('h2', {}, "Add your friend's PIN"), lockForm(goal, {
      onLock: (lock) => store({ lock }),
      onInvite: (invite) => store({ invite }),
    }), error);
  }

  function finishNow() {
    const now = new Date();
    // The page may have been open since before the due time.
    if (stateOf(goal, now) === 'active') store(goal.reward ? finish(now) : finishLate(goal, now));
    else refresh();
  }
  return el('section', {},
    el('h2', {}, 'Finish'),
    el('p', {}, goal.reward
      ? `Done? ${goal.lock.friend} needs to see it before the reward unlocks.`
      : 'This goal has no reward left, but finishing it still counts.'),
    el('button', { type: 'button', onclick: finishNow }, 'I finished'),
    error);
}

function hitView(goal) {
  return el('section', { class: 'result' },
    el('h2', {}, 'Reward unlocked'),
    el('p', { class: 'reward' }, goal.reward),
    el('p', {}, `Finished ${formatDateTime(goal.finishedAt)}`),
    el('p', {}, goal.unlockedWithFriend
      ? `${goal.lock.friend} checked it. You earned it.`
      : `Unlocked without ${goal.lock.friend}.`));
}

function lateView(goal) {
  return el('section', { class: 'result' },
    el('h2', {}, 'Finished late'),
    el('p', { class: 'reward' }, goal.done),
    el('p', {}, `Finished ${formatDateTime(goal.finishedAt)}`),
    el('p', {}, rewardTakenEarly(goal)
      ? 'You took the reward before earning it, then finished the goal anyway.'
      : "No reward this time, but you didn't give up."));
}

// For a friend who isn't with you.
function askForPin({ name, done, reward, lock: { friend } }) {
  const text = `I finished "${name}". Done means: ${done}. If you agree, send me the PIN you chose, so I can unlock my reward: ${reward}.`;
  return [
    el('p', {}, `Send ${friend} your proof, such as photos or a link. They message you the PIN if they agree.`),
    shareButtons({ label: `Ask ${friend} for the PIN`, copyLabel: 'Copy the message', message: { text }, copy: text }),
  ];
}

function waitingView(goal, store, error) {
  const { friend } = goal.lock;
  const pad = pinPad(`${friend}'s PIN`);
  const button = el('button', { type: 'button', onclick: tryUnlock }, 'Unlock reward');

  async function tryUnlock() {
    if (!pad.read()) {
      error.textContent = 'Enter the PIN.';
      return;
    }
    button.disabled = true;
    try {
      // Read the lock again, so wrong tries are counted correctly.
      const current = load().goals.find(({ id }) => id === goal.id);
      const now = new Date();
      const { opened, lock, message } = await tryPin(current.lock, pad.read(), now);
      if (opened) {
        store({ lock, ...unlock(current, true, now) });
        return;
      }
      updateGoal(goal.id, { lock });
      error.textContent = message;
    } catch (failure) {
      error.textContent = `Couldn't check the PIN. ${failure.message}`;
    }
    pad.clear();
    button.disabled = false;
  }

  function reject() {
    const pastDue = new Date(goal.due) <= new Date();
    if (pastDue && !confirm('The due time has passed, so this goal will count as missed. Continue?')) return;
    store(notDoneYet());
  }

  function unlockAlone() {
    if (confirm(`Unlock without ${friend}? Your history will always show it.`)) {
      store(unlock(goal, false, new Date()));
    }
  }

  return el('section', { class: 'result' },
    el('h2', {}, `Show ${friend} what you did`),
    el('p', {}, `You said you finished ${formatDateTime(goal.finishedAt)}`),
    el('p', {}, `${friend} decides if it meets this:`),
    el('p', { class: 'reward' }, goal.done),
    ...(goal.lock.remote ? askForPin(goal) : []),
    pad.element, error, button,
    el('div', { class: 'pair' },
      el('button', { type: 'button', class: 'secondary', onclick: reject }, 'Not done yet'),
      el('button', { type: 'button', class: 'secondary', onclick: unlockAlone }, 'Unlock without PIN')));
}
