// The record of goals hit, goals missed and rewards taken unearned.

import { el, formatDay } from '../dom.js';
import { load } from '../storage.js';
import { historyOf } from '../history.js';

export function historyScreen() {
  const { totals, events } = historyOf(load(), new Date());
  const total = (number, label) => el('div', {}, el('dt', {}, label), el('dd', {}, String(number)));

  return [
    el('h1', {}, 'History'),
    el('dl', { class: 'card totals' },
      total(totals.hit, 'Goals hit'),
      total(totals.missed, 'Goals missed'),
      total(totals.unearned, 'Rewards taken unearned'),
      total(totals.withoutFriend, 'Unlocked without friend'),
      total(totals.late, 'Finished late'),
      total(totals.deleted, 'Deleted before finishing')),
    events.length
      ? el('ul', { class: 'history' }, ...events.map(eventItem))
      : el('p', {}, 'Nothing here yet. Goals appear once you hit, miss or delete them.'),
  ];
}

function eventItem(event) {
  return el('li', { class: 'card' },
    el('span', { class: 'hint' }, formatDay(event.date)),
    el('strong', {}, event.name),
    ...linesFor(event).map((line) => el('span', {}, line)),
    event.points ? el('span', {}, `Earned ${event.points} points`) : null);
}

function linesFor(event) {
  if (event.type === 'hit') {
    return [event.withFriend
      ? `Hit. ${event.friend} unlocked: ${event.reward}`
      : `Hit. Unlocked without ${event.friend}: ${event.reward}`];
  }
  if (event.type === 'late') return [event.takenEarly ? 'Finished late, after taking the reward' : 'Finished late, with no reward'];
  if (event.type === 'deleted') return ['Deleted before finishing'];
  if (!event.answered) return [event.deleted ? 'Missed, then deleted without answering' : "Missed. You haven't answered the questions yet"];
  return [
    'Missed',
    event.reward ? `${event.tookReward ? 'Took the reward unearned' : 'Gave up the reward'}: ${event.reward}` : null,
    `Why you missed it: ${event.why}`,
    event.tookReward ? `Why it was worth it: ${event.worthIt}` : null,
    event.choice === 'scope' ? 'Then cut the scope' : 'Then booked new sessions',
  ].filter(Boolean);
}
