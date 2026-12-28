// Finishing a goal: you say it's done, your friend checks it and unlocks the reward.

import { el, formatDateTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { finish, notDoneYet, stateOf, unlock } from '../goals.js';
import { tryPin } from '../pin.js';
import { lockForm, pinInput } from './lock.js';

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
  if (state === 'missed') {
    return el('section', {}, el('h2', {}, 'Finish'),
      el('p', {}, "The due time has passed, so this goal can't be marked as finished on time."));
  }
  if (!goal.lock) {
    return el('section', {}, el('h2', {}, "Add your friend's PIN"), lockForm(goal, (lock) => store({ lock })), error);
  }

  function finishNow() {
    const now = new Date();
    // The page may have been open since before the due time.
    if (stateOf(goal, now) === 'active') store(finish(now));
    else refresh();
  }
  return el('section', {},
    el('h2', {}, 'Finish'),
    el('p', {}, `Done? ${goal.lock.friend} needs to see it before the reward unlocks.`),
    el('button', { type: 'button', onclick: finishNow }, 'I finished'),
    error);
}

function hitView(goal) {
  return el('section', { class: 'result' },
    el('h2', {}, 'Reward unlocked'),
    el('p', { class: 'reward' }, goal.reward),
    el('p', {}, `You finished on ${formatDateTime(goal.finishedAt)}. `
      + (goal.unlockedWithFriend ? `${goal.lock.friend} checked it. You earned it.` : `Unlocked without ${goal.lock.friend}.`)));
}

function waitingView(goal, store, error) {
  const { friend } = goal.lock;
  const pin = pinInput('unlock-pin');
  const button = el('button', { type: 'submit' }, 'Unlock reward');

  async function submit(event) {
    event.preventDefault();
    if (!pin.value) {
      error.textContent = 'Enter the PIN.';
      return;
    }
    button.disabled = true;
    try {
      // Read the lock again, so wrong tries are counted correctly.
      const current = load().goals.find(({ id }) => id === goal.id);
      const now = new Date();
      const { opened, lock, message } = await tryPin(current.lock, pin.value, now);
      if (opened) {
        store({ lock, ...unlock(current, true, now) });
        return;
      }
      updateGoal(goal.id, { lock });
      error.textContent = message;
    } catch (failure) {
      error.textContent = `Couldn't check the PIN. ${failure.message}`;
    }
    pin.value = '';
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
    el('p', {}, `You said you finished on ${formatDateTime(goal.finishedAt)}. ${friend} decides if it meets this:`),
    el('p', { class: 'reward' }, goal.done),
    el('form', { novalidate: true, onsubmit: submit },
      el('label', { for: 'unlock-pin' }, `${friend}'s PIN`), pin, error, button),
    el('div', { class: 'pair' },
      el('button', { type: 'button', class: 'secondary', onclick: reject }, 'Not done yet'),
      el('button', { type: 'button', class: 'secondary', onclick: unlockAlone }, 'Unlock without PIN')));
}
