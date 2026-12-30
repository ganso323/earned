// Finishing a goal: you say it's done, your friend checks it and unlocks the reward.

import { el, formatDateTime } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { finish, finishLate, notDoneYet, rewardTakenEarly, stateOf, unlock } from '../goals.js';
import { celebrate } from './confetti.js';
import { inviteSection } from './invite.js';
import { lockForm } from './lock.js';
import { missedSection } from './missed.js';
import { unlockPanel } from './unlock.js';

// refresh redraws the whole goal page.
export function finishSection(goalId, refresh) {
  const goal = load().goals.find(({ id }) => id === goalId);
  const error = el('p', { class: 'error', role: 'alert' });

  function store(changes) {
    try {
      updateGoal(goalId, changes);
      refresh();
      // Celebrate once it's truly finished: the reward is unlocked, or there was none left to unlock.
      if (changes.unlockedAt || (changes.finishedAt && !goal.reward)) celebrate();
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

function waitingView(goal, store, error) {
  const { friend } = goal.lock;
  const readGoal = () => load().goals.find(({ id }) => id === goal.id);

  function reject() {
    const pastDue = new Date(goal.due) <= new Date();
    if (pastDue && !confirm('The due time has passed, so this goal will count as missed. Continue?')) return;
    store(notDoneYet());
  }

  function unlockAlone() {
    const cost = goal.points ? ` You'll get ${goal.points / 2} points instead of ${goal.points}.` : '';
    if (confirm(`Unlock without ${friend}? Your history will always show it.${cost}`)) {
      store(unlock(goal, false, new Date()));
    }
  }

  return el('section', { class: 'result' },
    el('h2', {}, `Show ${friend} what you did`),
    el('p', {}, `You said you finished ${formatDateTime(goal.finishedAt)}`),
    el('p', {}, `${friend} decides if it meets this:`),
    el('p', { class: 'reward' }, goal.done),
    unlockPanel({
      item: goal,
      readLock: () => readGoal().lock,
      saveLock: (lock) => updateGoal(goal.id, { lock }),
      onUnlock: (lock) => store({ lock, ...unlock(readGoal(), true, new Date()) }),
    }),
    error,
    el('div', { class: 'pair' },
      el('button', { type: 'button', class: 'secondary', onclick: reject }, 'Not done yet'),
      el('button', { type: 'button', class: 'secondary', onclick: unlockAlone }, `Unlock without ${friend}`)));
}
