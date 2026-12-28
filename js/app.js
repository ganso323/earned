// Starts the app and switches screens.
// The part of the address after # says which screen to show, so the back gesture works.

import { el } from './dom.js';
import { goalsScreen } from './screens/goals.js';
import { newGoalScreen } from './screens/new-goal.js';
import { goalDetailScreen } from './screens/goal-detail.js';
import { availabilityScreen } from './screens/availability.js';
import { historyScreen } from './screens/history.js';
import { backupScreen } from './screens/backup.js';

const screens = {
  goals: goalsScreen,
  new: newGoalScreen,
  goal: goalDetailScreen,
  availability: availabilityScreen,
  history: historyScreen,
  backup: backupScreen,
};

function show() {
  const [name, id] = location.hash.replace(/^#\//, '').split('/');
  const screen = screens[name] ?? goalsScreen;
  let content;
  try {
    content = screen(id, show);
  } catch (error) {
    content = [
      el('h1', {}, "Couldn't open this screen"),
      el('p', {}, `Your saved data has not been changed. ${error.message}`),
      el('a', { class: 'button', href: '#/backup' }, 'Restore a backup'),
    ];
  }
  document.getElementById('screen').replaceChildren(...content);

  for (const link of document.querySelectorAll('nav a')) {
    const hasOwnLink = ['availability', 'history', 'backup'].includes(name);
    const isCurrent = link.hash === (hasOwnLink ? `#/${name}` : '#/goals');
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}

addEventListener('hashchange', show);
show();
