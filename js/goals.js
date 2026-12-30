// The rules for goals. Nothing here knows about screens or saved data.

// Dates are kept as local text such as '2026-12-31T18:00'.
// Written this way, an earlier date always sorts before a later one.

// Returns a message for each field that needs fixing. No messages means the goal is fine.
export function checkGoal(input, now) {
  const errors = {};

  if (!input.name.trim()) errors.name = 'Give your goal a name.';
  if (!input.done.trim()) errors.done = 'Describe how your friend will know it is finished.';
  if (!input.reward.trim()) errors.reward = 'Say what the reward is.';

  const points = Number(input.points);
  if (!(points >= 10 && points <= 100 && points % 10 === 0)) errors.points = 'Choose how many points this goal is worth.';

  errors.hours = checkHours(input.hours, 1000);
  errors.sessionHours = checkHours(input.sessionHours, 24);
  errors.dailyHours = checkHours(input.dailyHours, 24);
  if (!errors.sessionHours && !errors.dailyHours && Number(input.dailyHours) < Number(input.sessionHours)) {
    errors.dailyHours = 'The daily limit must be at least as long as one session.';
  }

  if (!input.due) errors.due = 'Choose a due date and time.';
  else if (new Date(input.due) <= now) errors.due = 'The due date must be in the future.';

  if (!input.rewardAt) errors.rewardAt = 'Choose the reward date and time.';
  else if (input.due && input.due > input.rewardAt) {
    errors.due ??= 'The goal must be due on or before the reward.';
  }

  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

function checkHours(text, most) {
  const hours = Number(text);
  if (!(hours > 0)) return 'Enter the number of hours.';
  if (hours > most) return `Enter ${most} hours or fewer.`;
  if (hours * 2 % 1 !== 0) return 'Use whole or half hours, such as 2 or 2.5.';
}

export function createGoal(input, id, now) {
  return {
    id,
    name: input.name.trim(),
    done: input.done.trim(),
    points: Number(input.points),
    hours: Number(input.hours),
    due: input.due,
    reward: input.reward.trim(),
    rewardAt: input.rewardAt,
    sessionHours: Number(input.sessionHours),
    dailyHours: Number(input.dailyHours),
    sessions: [],
    calendar: [],
    logs: [],
    lock: null,
    invite: null, // The link sent to your friend, until their setup code is in.
    finishedAt: null,
    unlockedAt: null,
    hoursAtStart: 0,
    misses: [],
    createdAt: now.toISOString(),
  };
}

// Logged work is a list such as [{ id, date: '2026-12-28', hours: 2 }].
export const loggedHours = (goal) => goal.logs.reduce((sum, { hours }) => sum + hours, 0);
export const hoursLeft = (goal) => Math.max(0, goal.hours - loggedHours(goal));

// Returns a message, or nothing if the entry is fine.
export function checkLog({ date, hours }, now) {
  if (!date) return 'Choose the day you worked.';
  if (new Date(`${date}T00:00`) > now) return "You can't log work for a day that hasn't come yet.";
  return checkHours(hours, 24);
}

// Where a goal is in its life:
// 'active'  - you're working on it
// 'waiting' - you said you finished in time, and your friend hasn't checked yet
// 'hit'     - the reward is unlocked
// 'missed'  - the due time passed before you finished
// 'late'    - you missed it, then finished it without a reward
export function stateOf(goal, now) {
  if (goal.unlockedAt) return 'hit';
  if (goal.finishedAt) return goal.reward ? 'waiting' : 'late';
  return new Date(goal.due) <= now ? 'missed' : 'active';
}

// Each of these returns the changes to save on the goal.

// The time you tap "I finished" is what counts, even if your friend checks it later.
export const finish = (now) => ({ finishedAt: now.toISOString() });

export const notDoneYet = () => ({ finishedAt: null });

// Sessions that haven't started are dropped, which frees that time for other goals.
export const unlock = (goal, withFriend, now) => ({
  unlockedAt: now.toISOString(),
  unlockedWithFriend: withFriend,
  sessions: goal.sessions.filter(({ start }) => new Date(start) <= now),
});

// After a miss, the reward is gone and you choose how to carry on:
// 'scope'    - make the goal smaller
// 'sessions' - keep the goal and book new sessions
// Either way there's a new due date.

// Checks your answers about the miss. hadReward is false if the reward was lost in an earlier miss.
export function checkMissAnswers({ why, tookReward, worthIt }, hadReward) {
  const errors = {};
  if (!why.trim()) errors.why = 'Say why you missed it.';
  if (hadReward && !tookReward) errors.tookReward = 'Choose yes or no.';
  if (hadReward && tookReward === 'yes' && !worthIt.trim()) errors.worthIt = 'Say why it is worth it.';
  return errors;
}

export function checkRestart({ choice, done, hoursNeeded, due }, goal, now) {
  const errors = {};
  const hoursError = checkHours(hoursNeeded, 1000);
  if (hoursError) errors.hoursNeeded = hoursError;

  if (choice === 'scope') {
    if (!done.trim() || done.trim() === goal.done) errors.done = 'Describe a smaller version of "done".';
    const left = hoursLeft(goal);
    if (!hoursError && left > 0 && Number(hoursNeeded) >= left) {
      errors.hoursNeeded = `A smaller goal needs less than the ${left} hours you had left.`;
    }
  }

  if (!due) errors.due = 'Choose a new due date and time.';
  else if (new Date(due) <= now) errors.due = 'The new due date must be in the future.';
  return errors;
}

// Records the miss and gives the goal a fresh start with no reward.
export function restart(goal, answers, { choice, done, hoursNeeded, due }, now) {
  const logged = loggedHours(goal);
  const miss = {
    due: goal.due,
    done: goal.done,
    hours: goal.hours,
    logged,
    why: answers.why.trim(),
    reward: goal.reward,
    tookReward: Boolean(goal.reward) && answers.tookReward === 'yes',
    worthIt: goal.reward && answers.tookReward === 'yes' ? answers.worthIt.trim() : '',
    choice,
    answeredAt: now.toISOString(),
  };
  return {
    ...goal,
    done: choice === 'scope' ? done.trim() : goal.done,
    hours: logged + Number(hoursNeeded),
    due,
    reward: null,
    rewardAt: null,
    invite: null,
    finishedAt: null,
    sessions: [],
    // Progress counts from here, so sessions from before the miss don't matter any more.
    hoursAtStart: logged,
    misses: [...goal.misses, miss],
  };
}

// The reward you took without earning it, or nothing if you didn't take one.
export const rewardTakenEarly = (goal) => goal.misses.find(({ tookReward }) => tookReward)?.reward;

// Finishing a goal that lost its reward needs no PIN, because there's nothing to unlock.
export const finishLate = (goal, now) => ({
  finishedAt: now.toISOString(),
  sessions: goal.sessions.filter(({ start }) => new Date(start) <= now),
});

// Goals your friend was part of, or that you already missed, leave a record when deleted.
export const leavesRecord = (goal) => Boolean(goal.lock) || goal.misses.length > 0;
