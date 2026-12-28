// The form for a new goal.

import { el } from '../dom.js';
import { load, save } from '../storage.js';
import { checkGoal, createGoal } from '../goals.js';

export function newGoalScreen() {
  const status = el('p', { role: 'status', class: 'error' });

  const form = el('form', { novalidate: true, onsubmit: submit },
    field('name', 'Goal', { maxlength: 100 }),
    field('done', 'What does "done" mean?', { maxlength: 300 }, 'Something your friend can check.'),
    field('hours', 'Estimated hours', hoursInput()),
    dateField('due', 'Due', '18:00'),
    field('reward', 'Reward', { maxlength: 100 }, 'A real event, such as a night out.'),
    dateField('rewardAt', 'Reward starts', '20:00'),
    el('div', { class: 'pair' },
      field('sessionHours', 'Hours per session', { ...hoursInput(), value: 2 }),
      field('dailyHours', 'Most hours a day', { ...hoursInput(), value: 4 })),
    el('button', { type: 'submit' }, 'Create goal'),
    status);

  function readForm() {
    const values = Object.fromEntries(new FormData(form));
    const joined = (name) => {
      const [date, time] = [values[`${name}Date`], values[`${name}Time`]];
      return date && time ? `${date}T${time}` : '';
    };
    return { ...values, due: joined('due'), rewardAt: joined('rewardAt') };
  }

  function submit(event) {
    event.preventDefault();
    const now = new Date();
    const input = readForm();
    const errors = checkGoal(input, now);
    showErrors(errors);
    if (Object.keys(errors).length) return;

    try {
      const goal = createGoal(input, crypto.randomUUID(), now);
      const data = load();
      save({ ...data, goals: [...data.goals, goal] });
      // replace() means the back gesture won't return to a finished form.
      location.replace(`#/goal/${goal.id}`);
    } catch (error) {
      status.textContent = `Couldn't save your goal. ${error.message}`;
    }
  }

  function showErrors(errors) {
    status.textContent = '';
    for (const box of form.querySelectorAll('[data-field]')) {
      const message = errors[box.dataset.field] ?? '';
      box.querySelector('.error').textContent = message;
      for (const input of box.querySelectorAll('input')) {
        input.setAttribute('aria-invalid', String(Boolean(message)));
      }
    }
    form.querySelector('[aria-invalid="true"]')?.focus();
  }

  return [el('h1', {}, 'New goal'), form];
}

const hoursInput = () => ({ type: 'number', inputmode: 'decimal', min: 0.5, step: 0.5 });

function field(name, label, attributes, hint) {
  return el('div', { class: 'field', 'data-field': name },
    el('label', { for: name }, label),
    hint ? el('p', { class: 'hint', id: `${name}-hint` }, hint) : null,
    el('input', {
      id: name, name, type: 'text', autocomplete: 'off',
      'aria-describedby': `${hint ? `${name}-hint ` : ''}${name}-error`, ...attributes,
    }),
    el('p', { class: 'error', id: `${name}-error` }));
}

function dateField(name, label, time) {
  const describedBy = { 'aria-describedby': `${name}-error` };
  return el('fieldset', { class: 'field', 'data-field': name },
    el('legend', {}, label),
    el('div', { class: 'pair' },
      el('input', { type: 'date', name: `${name}Date`, 'aria-label': `${label}: date`, ...describedBy }),
      el('input', { type: 'time', name: `${name}Time`, 'aria-label': `${label}: time`, value: time, ...describedBy })),
    el('p', { class: 'error', id: `${name}-error` }));
}
