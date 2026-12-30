// Works out the map: the shape of the trail, and where you and your goals are on it.
// Nothing here draws anything. That's in js/screens/map.js.

import { pointsEarned, pointsPossible } from './points.js';
import { quarterProgress } from './quarter.js';

const STEP_POINTS = 10; // Each dot on the trail is worth 10 points.
const STEP_LENGTH = 24;
const SHORTEST = 480;
const BEND = 75; // How far down the mountain each bend goes.
const WIDEST = 115;

// The trail winds down from the summit, getting wider as the mountain does.
// It's returned from the bottom up. x is measured from the middle, and y down from the summit.
export function trailShape(target) {
  const steps = Math.ceil(target / STEP_POINTS);
  const length = Math.max(SHORTEST, steps * STEP_LENGTH);
  const at = (y) => ({ x: Math.min(WIDEST, 8 + y * 0.5) * Math.sin(y * Math.PI / BEND), y });
  const line = [{ ...at(0), walked: 0 }];
  while (line.at(-1).walked < length) {
    const last = line.at(-1);
    const next = at(last.y + 0.5);
    line.push({ ...next, walked: last.walked + Math.hypot(next.x - last.x, next.y - last.y) });
  }
  return { line: line.reverse(), steps, depth: line[0].y };
}

// The place on the trail for a number of points. 0 is the start, and the target is the summit.
export function placeFor({ line }, points, target) {
  const left = line[0].walked * (1 - Math.min(points, target) / target);
  // walked shrinks along the line, so this finds the first spot that's far enough up.
  let [low, high] = [0, line.length - 1];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (line[middle].walked <= left) high = middle;
    else low = middle + 1;
  }
  return { x: line[low].x, y: line[low].y };
}

// Goals you've finished, and the ones ahead of you in order of their due dates.
// A missed goal has no stop until you restart it, so later stops move closer.
export function stopsOf(quarter, data, now) {
  const { earned, finishedGoals, waitingGoals, openGoals } = quarterProgress(quarter, data, now);
  const place = (goals, start, pointsOf) => {
    let at = start;
    return goals.filter((goal) => pointsOf(goal) > 0).map((goal) => {
      at += pointsOf(goal);
      return { id: goal.id, name: goal.name, due: goal.due, points: pointsOf(goal), at, isWaiting: Boolean(goal.finishedAt), isDeleted: Boolean(goal.deletedAt) };
    });
  };
  const byFinish = [...finishedGoals].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const byDue = [...waitingGoals, ...openGoals].sort((a, b) => a.due.localeCompare(b.due));
  return { earned, done: place(byFinish, 0, pointsEarned), ahead: place(byDue, earned, pointsPossible) };
}
