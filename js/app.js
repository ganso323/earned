// Starts the app and switches screens.
// The part of the address after # says which screen to show, so the back gesture works.

import { el, icon } from './dom.js';
import { readSettings } from './storage.js';
import { applyTheme } from './theme.js';
import { goalsScreen } from './screens/goals.js';
import { newGoalScreen } from './screens/new-goal.js';
import { goalDetailScreen } from './screens/goal-detail.js';
import { sessionsScreen } from './screens/all-sessions.js';
import { availabilityScreen } from './screens/availability.js';
import { profileScreen } from './screens/profile.js';
import { historyScreen } from './screens/history.js';
import { backupScreen } from './screens/backup.js';
import { friendScreen } from './screens/friend.js';
import { approveScreen } from './screens/approve.js';
import { mapScreen } from './screens/map.js';
import { quarterScreen, quartersScreen } from './screens/quarter.js';

const tabs = [
  { name: 'goals', label: 'Goals' },
  { name: 'map', label: 'Map' },
  { name: 'sessions', label: 'Sessions' },
  { name: 'profile', label: 'Profile' },
];

// Screens without their own tab belong to one, and get a link back to it.
const screens = {
  goals: { draw: goalsScreen },
  new: { draw: newGoalScreen, tab: 'goals' },
  goal: { draw: goalDetailScreen, tab: 'goals' },
  map: { draw: mapScreen },
  quarter: { draw: quarterScreen, tab: 'goals' },
  quarters: { draw: quartersScreen, tab: 'profile' },
  sessions: { draw: sessionsScreen },
  availability: { draw: availabilityScreen, tab: 'sessions' },
  profile: { draw: profileScreen },
  history: { draw: historyScreen, tab: 'profile' },
  backup: { draw: backupScreen, tab: 'profile' },
  // For your friend, so these have no tabs.
  friend: { draw: friendScreen, alone: true },
  approve: { draw: approveScreen, alone: true },
};

function show() {
  const [address, id] = location.hash.replace(/^#\//, '').split('/');
  const name = Object.hasOwn(screens, address) ? address : 'goals';
  const { draw, tab, alone = false } = screens[name];
  // On Goals and Map, the sky continues behind the phone's clock.
  document.documentElement.classList.toggle('sky-top', ['goals', 'map'].includes(name));
  applyTheme(readSettings().theme);

  let content;
  try {
    content = draw(id, show);
  } catch (error) {
    content = [
      el('h1', {}, "Couldn't open this screen"),
      el('p', {}, `Your saved data has not been changed. ${error.message}`),
      el('a', { class: 'button', href: '#/backup' }, 'Restore a backup'),
    ];
  }
  if (tab) content = [backLink(tabs.find((item) => item.name === tab)), ...content];
  document.getElementById('screen').replaceChildren(...content);

  document.getElementById('tabs').hidden = alone;
  document.getElementById('tabs').replaceChildren(...tabs.map((item) => (
    el('a', { href: `#/${item.name}`, 'aria-current': item.name === (tab ?? name) ? 'page' : null },
      icon(item.name), item.label))));
  scrollTo(0, 0);
}

const backLink = ({ name, label }) => el('a', { class: 'back', href: `#/${name}` }, icon('back'), label);

addEventListener('hashchange', show);
show();
