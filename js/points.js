// The rules for points. You choose 10 to 100 for each goal when you create it.

import { rewardTakenEarly } from './goals.js';

export const POINT_CHOICES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

// What a goal can still earn. Missing it once halves the points, and taking the reward unearned loses them.
export function pointsPossible(goal) {
  if (!goal.points || rewardTakenEarly(goal)) return 0;
  return goal.reward ? goal.points : goal.points / 2;
}

// What a goal has earned:
// on time, unlocked with your friend     - all of its points
// on time, unlocked without your friend  - half
// finished late, with the reward given up - half
// anything else                          - none
export function pointsEarned(goal) {
  if (goal.unlockedAt) return goal.unlockedWithFriend ? pointsPossible(goal) : pointsPossible(goal) / 2;
  return goal.finishedAt && !goal.reward ? pointsPossible(goal) : 0;
}
