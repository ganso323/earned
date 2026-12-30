// Turns your goals into a history: what you hit, what you missed and what you took anyway.

import { rewardTakenEarly, stateOf } from './goals.js';
import { pointsEarned } from './points.js';

// Returns the totals, and a list of events with the newest first.
export function historyOf({ goals, deletedGoals }, now) {
  const events = [...goals, ...deletedGoals].flatMap((goal) => eventsOf(goal, now));
  const count = (test) => events.filter(test).length;
  return {
    events: events.sort((a, b) => b.date - a.date),
    totals: {
      hit: count(({ type }) => type === 'hit'),
      withoutFriend: count(({ type, withFriend }) => type === 'hit' && !withFriend),
      missed: count(({ type }) => type === 'missed'),
      unearned: count(({ tookReward }) => tookReward),
      late: count(({ type }) => type === 'late'),
      deleted: count(({ type }) => type === 'deleted'),
    },
  };
}

function eventsOf(goal, now) {
  const { name, reward } = goal;
  const events = goal.misses.map((miss) => ({ ...miss, type: 'missed', name, date: new Date(miss.due), answered: true }));

  // A deleted goal is judged by where it stood when you deleted it.
  const deleted = Boolean(goal.deletedAt);
  const state = stateOf(goal, deleted ? new Date(goal.deletedAt) : now);

  if (state === 'hit') {
    events.push({ type: 'hit', name, reward, date: new Date(goal.unlockedAt), points: pointsEarned(goal), withFriend: goal.unlockedWithFriend, friend: goal.lock.friend });
  } else if (state === 'late') {
    events.push({ type: 'late', name, points: pointsEarned(goal), date: new Date(goal.finishedAt), takenEarly: Boolean(rewardTakenEarly(goal)) });
  } else if (state === 'missed') {
    events.push({ type: 'missed', name, reward, date: new Date(goal.due), answered: false, deleted });
  } else if (deleted) {
    events.push({ type: 'deleted', name, reward, date: new Date(goal.deletedAt) });
  }
  return events;
}
