// Weekly free time, entered once and used for every goal.

import { el } from '../dom.js';
import { load, save } from '../storage.js';
import { DAYS, checkTimes, sortTimes } from '../schedule.js';

export function availabilityScreen() {
  // A working copy. Nothing is saved until you tap Save.
  const week = structuredClone(load().availability);
  for (const { number } of DAYS) week[number] ??= [];

  const list = el('div', {});
  const status = el('p', { role: 'status' });
  let errors = {};
  let copyingFrom = null;

  function draw() {
    list.replaceChildren(...DAYS.map(daySection));
  }

  function daySection(day) {
    const times = week[day.number];
    return el('section', { 'data-day': day.number },
      el('h2', {}, day.name),
      times.length ? null : el('p', { class: 'hint' }, 'No free time'),
      ...times.map((time, index) => timeRow(day, time, index)),
      el('p', { class: 'error' }, errors[day.number] ?? ''),
      el('div', { class: 'pair' },
        el('button', { type: 'button', class: 'secondary', 'aria-label': `Add time on ${day.name}`, onclick: () => addTime(day) }, 'Add time'),
        times.length
          ? el('button', { type: 'button', class: 'secondary', 'aria-label': `Copy ${day.name} to other days`, onclick: () => startCopy(day) }, 'Copy to days')
          : null),
      copyingFrom === day.number ? copyPanel(day) : null);
  }

  function timeRow(day, time, index) {
    const input = (key, label) => el('input', {
      type: 'time', value: time[key], 'aria-label': `${day.name}: ${label}`,
      oninput: (event) => {
        time[key] = event.target.value;
        delete errors[day.number];
        event.target.closest('section').querySelector('.error').textContent = '';
        status.textContent = '';
      },
    });
    return el('div', { class: 'time-row' },
      input('start', 'from'), el('span', {}, 'to'), input('end', 'until'),
      el('button', {
        type: 'button', class: 'secondary', 'aria-label': `Remove this time on ${day.name}`,
        onclick: () => { week[day.number].splice(index, 1); changed(); },
      }, '×'));
  }

  function changed() {
    errors = {};
    status.textContent = '';
    draw();
  }

  function addTime(day) {
    week[day.number].push({ start: '', end: '' });
    changed();
    [...list.querySelectorAll(`[data-day="${day.number}"] .time-row`)].at(-1).querySelector('input').focus();
  }

  function startCopy(day) {
    copyingFrom = day.number;
    draw();
    list.querySelector('.copy-panel input').focus();
  }

  function copyPanel(day) {
    const boxes = DAYS.filter(({ number }) => number !== day.number)
      .map(({ number, name }) => ({ number, name, box: el('input', { type: 'checkbox' }) }));
    const finish = () => { copyingFrom = null; changed(); };

    return el('fieldset', { class: 'copy-panel' },
      el('legend', {}, `Copy ${day.name} to`),
      el('p', { class: 'hint' }, 'This replaces any times already on those days.'),
      ...boxes.map(({ name, box }) => el('label', { class: 'check' }, box, name)),
      el('div', { class: 'pair' },
        el('button', {
          type: 'button',
          onclick: () => {
            for (const { number, box } of boxes) {
              if (box.checked) week[number] = structuredClone(week[day.number]);
            }
            finish();
          },
        }, 'Copy'),
        el('button', { type: 'button', class: 'secondary', onclick: finish }, 'Cancel')));
  }

  function saveWeek() {
    errors = Object.fromEntries(DAYS
      .map(({ number }) => [number, checkTimes(week[number])])
      .filter(([, message]) => message));

    if (Object.keys(errors).length) {
      status.textContent = 'Not saved yet. Fix the times marked above.';
      draw();
      const firstDay = DAYS.find(({ number }) => errors[number]).number;
      list.querySelector(`[data-day="${firstDay}"]`).scrollIntoView();
      return;
    }

    for (const { number } of DAYS) week[number] = sortTimes(week[number]);
    try {
      save({ ...load(), availability: week });
      status.textContent = 'Saved.';
    } catch (error) {
      status.textContent = `Couldn't save. ${error.message}`;
    }
    draw();
  }

  draw();
  return [
    el('h1', {}, 'Free time'),
    el('p', {}, 'When can you usually work on your goals each week?'),
    list,
    el('button', { type: 'button', onclick: saveWeek }, 'Save free time'),
    status,
  ];
}
