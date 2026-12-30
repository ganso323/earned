// The Profile tab: your name, your history, backup and colors.

import { el, rowLink } from '../dom.js';
import { load, saveSettings } from '../storage.js';
import { historyOf } from '../history.js';
import { applyTheme } from '../theme.js';

const THEMES = [
  ['auto', 'Match my phone'],
  ['day', 'Always day'],
  ['night', 'Always night'],
];

export function profileScreen() {
  const data = load();
  const { totals } = historyOf(data, new Date());
  const title = el('h1', {}, titleFor(data.settings.name));
  const status = el('p', { role: 'status' });

  function store(changes) {
    try {
      saveSettings(changes);
      status.textContent = 'Saved.';
    } catch (error) {
      status.textContent = `Couldn't save. ${error.message}`;
    }
  }

  const name = el('input', {
    id: 'name', type: 'text', autocomplete: 'off', maxlength: 40, value: data.settings.name,
    onchange: () => {
      store({ name: name.value.trim() });
      title.textContent = titleFor(name.value.trim());
    },
  });

  return [
    title,
    el('p', {}, `${totals.hit} ${totals.hit === 1 ? 'goal' : 'goals'} hit, ${totals.missed} missed`),
    el('div', { class: 'card menu' },
      rowLink('#/history', 'History', 'Goals hit, goals missed and rewards taken'),
      rowLink('#/quarters', 'Quarterly goals', 'Points and big rewards, past and present'),
      rowLink('#/backup', 'Backup', 'Save, restore or erase your data')),
    el('section', {},
      el('h2', {}, 'Personalize'),
      el('label', { for: 'name' }, 'Your name'), name,
      el('fieldset', { class: 'field' },
        el('legend', {}, 'Colors'),
        ...THEMES.map(([value, label]) => el('label', { class: 'check' },
          el('input', {
            type: 'radio', name: 'theme', value, checked: value === data.settings.theme,
            onchange: () => { applyTheme(value); store({ theme: value }); },
          }), label))),
      status),
  ];
}

const titleFor = (name) => (name ? `Hi, ${name}` : 'Profile');
