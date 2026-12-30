// Pieces shared by the forms for a new goal and a new quarterly goal.

import { el } from '../dom.js';

// Shows the message for each field that needs fixing, and moves to the first one.
export function showErrors(form, errors) {
  for (const box of form.querySelectorAll('[data-field]')) {
    const message = errors[box.dataset.field] ?? '';
    box.querySelector('.error').textContent = message;
    for (const input of box.querySelectorAll('input, select')) {
      input.setAttribute('aria-invalid', String(Boolean(message)));
    }
  }
  form.querySelector('[aria-invalid="true"]')?.focus();
}

export function field(name, label, attributes, hint) {
  return el('div', { class: 'field', 'data-field': name },
    el('label', { for: name }, label),
    hint ? el('p', { class: 'hint', id: `${name}-hint` }, hint) : null,
    el('input', {
      id: name, name, type: 'text', autocomplete: 'off',
      'aria-describedby': `${hint ? `${name}-hint ` : ''}${name}-error`, ...attributes,
    }),
    el('p', { class: 'error', id: `${name}-error` }));
}

export function dateField(name, label, time) {
  const describedBy = { 'aria-describedby': `${name}-error` };
  return el('fieldset', { class: 'field', 'data-field': name },
    el('legend', {}, label),
    el('div', { class: 'pair' },
      el('input', { type: 'date', name: `${name}Date`, 'aria-label': `${label}: date`, ...describedBy }),
      el('input', { type: 'time', name: `${name}Time`, 'aria-label': `${label}: time`, value: time, ...describedBy })),
    el('p', { class: 'error', id: `${name}-error` }));
}

// options is a list of [value, label].
export function selectField(name, label, options, hint) {
  return el('div', { class: 'field', 'data-field': name },
    el('label', { for: name }, label),
    hint ? el('p', { class: 'hint', id: `${name}-hint` }, hint) : null,
    el('select', { id: name, name, 'aria-describedby': `${hint ? `${name}-hint ` : ''}${name}-error` },
      ...options.map(([value, text]) => el('option', { value }, text))),
    el('p', { class: 'error', id: `${name}-error` }));
}
