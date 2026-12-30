// The rules for the quarterly goal: earn enough points in three months, and a big reward unlocks.
// It's all or nothing, and points don't carry over.

import { pointsEarned, pointsPossible } from './points.js';
import { localText } from './schedule.js';

const DAY = 24 * 60 * 60 * 1000;
const MOST_POINTS = 5000;

// The quarter a date falls in, such as { name: 'January to March 2027', start: '2027-01-01', end: '2027-03-31' }.
export function periodOf(date) {
  const year = date.getFullYear();
  const first = Math.floor(date.getMonth() / 3) * 3;
  const month = (number) => new Date(year, number, 1).toLocaleDateString('en-US', { month: 'long' });
  return {
    name: `${month(first)} to ${month(first + 2)} ${year}`,
    start: localText(new Date(year, first, 1)).slice(0, 10),
    end: localText(new Date(year, first + 3, 0)).slice(0, 10),
  };
}

// This quarter and the next one, leaving out any that already have a goal.
export function periodsToChoose(quarters, now) {
  const next = new Date(now.getFullYear(), now.getMonth() - now.getMonth() % 3 + 3, 1);
  return [periodOf(now), periodOf(next)]
    .filter(({ start }) => !quarters.some((quarter) => quarter.start === start && !quarter.deletedAt));
}

export function checkQuarter({ target, reward, rewardAt }, period) {
  const errors = {};
  const points = Number(target);
  if (!(points >= 10) || points % 10 !== 0) errors.target = 'Enter points in tens, such as 300.';
  else if (points > MOST_POINTS) errors.target = `Enter ${MOST_POINTS} points or fewer.`;
  if (!reward.trim()) errors.reward = 'Say what the big reward is.';
  if (!rewardAt) errors.rewardAt = 'Choose the date of the reward.';
  else if (rewardAt < period.end) errors.rewardAt = 'The reward must be on or after the last day of the quarter.';
  return errors;
}

export function createQuarter({ target, reward, rewardAt }, period, id, now) {
  return {
    id, ...period,
    target: Number(target),
    reward: reward.trim(),
    rewardAt,
    lock: null,
    invite: null,
    unlockedAt: null,
    unlockedWithFriend: null,
    miss: null,
    deletedAt: null,
    createdAt: now.toISOString(),
  };
}

// Points count in the quarter you finished the goal, even if your friend checks it later.
export function quarterProgress(quarter, { goals, deletedGoals }, now) {
  const isInside = (goal) => {
    const day = goal.finishedAt && localText(new Date(goal.finishedAt)).slice(0, 10);
    return day && day >= quarter.start && day <= quarter.end;
  };
  const sum = (list, points) => list.reduce((total, goal) => total + points(goal), 0);
  const finished = [...goals, ...deletedGoals].filter(isInside);
  const earned = sum(finished, pointsEarned);
  const waiting = goals.filter((goal) => isInside(goal) && goal.reward && !goal.unlockedAt);
  const open = goals.filter((goal) => !goal.finishedAt && new Date(goal.due) > now
    && goal.due.slice(0, 10) >= quarter.start && goal.due.slice(0, 10) <= quarter.end);
  const [year, month, day] = quarter.end.split('-').map(Number);
  const over = new Date(year, month - 1, day + 1); // Midnight at the end of the last day.

  return {
    earned,
    toGo: Math.max(0, quarter.target - earned),
    waiting: sum(waiting, pointsPossible),
    open: sum(open, pointsPossible),
    finishedGoals: finished,
    waitingGoals: waiting,
    openGoals: open,
    daysLeft: Math.max(0, Math.ceil((over - now) / DAY)),
    isOver: now >= over,
    counted: finished.map((goal) => ({ name: goal.name, points: pointsEarned(goal) })).filter(({ points }) => points > 0),
  };
}

// Where a quarterly goal is in its life:
// 'upcoming' - the quarter hasn't started
// 'active'   - you're earning points
// 'reached'  - you have enough points, and your friend can unlock the reward
// 'checking' - the quarter is over, but goals your friend hasn't checked yet could still get you there
// 'missed'   - the quarter is over without enough points, and you haven't answered the questions
// 'hit', 'lost' and 'deleted' - it's finished
export function quarterState(quarter, data, now) {
  if (quarter.deletedAt) return 'deleted';
  if (quarter.unlockedAt) return 'hit';
  if (quarter.miss) return 'lost';
  const { earned, waiting, isOver } = quarterProgress(quarter, data, now);
  if (earned >= quarter.target) return 'reached';
  if (isOver) return earned + waiting >= quarter.target ? 'checking' : 'missed';
  return localText(now).slice(0, 10) < quarter.start ? 'upcoming' : 'active';
}

// The quarterly goal to show on the Goals screen: the earliest one that isn't finished.
export const openQuarter = (data, now) => data.quarters
  .filter((quarter) => !['hit', 'lost', 'deleted'].includes(quarterState(quarter, data, now)))
  .sort((a, b) => a.start.localeCompare(b.start))[0];

// Describes a quarterly goal the way other goals are, so your friend can lock and approve it.
export const asGoal = (quarter) => ({
  ...quarter,
  name: `${quarter.name} points goal`,
  done: `Earn ${quarter.target} points by the end of the quarter`,
  due: quarter.end,
});
