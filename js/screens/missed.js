// A missed goal. First you face the trade, then you decide how to carry on.

import { el, formatDateTime, formatHours } from '../dom.js';
import { load, updateGoal } from '../storage.js';
import { checkMissAnswers, checkRestart, hoursLeft, restart } from '../goals.js';
import { planSessions } from '../schedule.js';
import { addIds } from './sessions.js';

export function missedSection(goalId, refresh) {
  const goal = load().goals.find(({ id }) => id === goalId);
  const section = el('section', { class: 'result missed' });
  const questions = questionsForm(goal, showRestart);

  function showQuestions() {
    section.replaceChildren(
      el('h2', {}, 'You missed this goal'),
      el('p', {}, `Due ${formatDateTime(goal.due)}`),
      ...(goal.reward ? [el('p', {}, `You haven't earned your reward, "${goal.reward}".`)] : []),
      questions);
  }

  // Nothing is saved until the new plan is ready, so you can't answer and then stop halfway.
  function showRestart(answers) {
    // Read again, in case you logged more hours in the meantime.
    const current = load().goals.find(({ id }) => id === goalId);
    section.replaceChildren(
      el('h2', {}, 'What happens next?'),
      restartForm(current, answers, refresh),
      el('button', { type: 'button', class: 'secondary', onclick: showQuestions }, 'Back'));
    section.scrollIntoView();
  }

  showQuestions();
  return section;
}

// Also used when you miss a quarterly goal.
export function questionsForm(goal, onAnswered, buttonText = 'Next') {
  const worthIt = textBox('worthIt', 'Why is it worth it?');
  worthIt.hidden = true;

  const form = el('form', { novalidate: true, onsubmit: submit },
    textBox('why', 'Why did you miss it?'),
    goal.reward
      ? choices('tookReward', 'Are you taking the reward anyway?', [['yes', 'Yes'], ['no', 'No']],
        (value) => { worthIt.hidden = value !== 'yes'; })
      : null,
    goal.reward ? worthIt : null,
    el('button', { type: 'submit' }, buttonText));

  function submit(event) {
    event.preventDefault();
    const answers = { tookReward: '', worthIt: '', ...Object.fromEntries(new FormData(form)) };
    const errors = checkMissAnswers(answers, Boolean(goal.reward));
    showErrors(form, errors);
    if (!Object.keys(errors).length) onAnswered(answers);
  }
  return form;
}

function restartForm(goal, answers, refresh) {
  const left = hoursLeft(goal);
  const done = textBox('done', 'What does the smaller "done" mean?', goal.done);
  done.hidden = true;
  const status = el('p', { role: 'status', class: 'error' });
  const button = el('button', { type: 'submit' }, 'Book new sessions');
  let warned = false;

  const form = el('form', { novalidate: true, onsubmit: submit, oninput: clearWarning },
    choices('choice', 'Choose one', [
      ['sessions', 'Keep the goal and book new sessions'],
      ['scope', 'Cut the scope and make it smaller'],
    ], (value) => { done.hidden = value !== 'scope'; }),
    done,
    box('hoursNeeded', 'Hours still needed', el('input', {
      id: 'hoursNeeded', name: 'hoursNeeded', type: 'number', inputmode: 'decimal', min: 0.5, step: 0.5, value: left || '',
    })),
    el('fieldset', { class: 'field', 'data-field': 'due' },
      el('legend', {}, 'New due date'),
      el('div', { class: 'pair' },
        el('input', { type: 'date', name: 'dueDate', 'aria-label': 'New due date' }),
        el('input', { type: 'time', name: 'dueTime', 'aria-label': 'New due time', value: '18:00' })),
      el('p', { class: 'error' })),
    status,
    button);

  function submit(event) {
    event.preventDefault();
    const now = new Date();
    const values = Object.fromEntries(new FormData(form));
    const input = { ...values, due: values.dueDate && values.dueTime ? `${values.dueDate}T${values.dueTime}` : '' };
    const errors = values.choice ? checkRestart(input, goal, now) : { choice: 'Choose how to carry on.' };
    showErrors(form, errors);
    if (Object.keys(errors).length) return;

    try {
      const restarted = restart(goal, answers, input, now);
      const { goals, availability } = load();
      const { sessions, hoursShort } = planSessions({
        goal: restarted, availability, now,
        otherSessions: goals.filter(({ id }) => id !== goal.id).flatMap((other) => other.sessions),
      });
      if (hoursShort && !warned) {
        warned = true;
        status.textContent = `${formatHours(hoursShort)} won't fit in your free time before the new due date. `
          + 'Choose a later date, or book what fits.';
        button.textContent = 'Book what fits';
        return;
      }
      updateGoal(goal.id, { ...restarted, sessions: addIds(sessions) });
      refresh();
    } catch (error) {
      status.textContent = `Couldn't save. ${error.message}`;
    }
  }

  function clearWarning() {
    warned = false;
    status.textContent = '';
    button.textContent = 'Book new sessions';
  }
  return form;
}

const box = (name, label, input) => el('div', { class: 'field', 'data-field': name },
  el('label', { for: name }, label), input, el('p', { class: 'error' }));

const textBox = (name, label, value = '') => (
  box(name, label, el('textarea', { id: name, name, rows: 3, maxlength: 500 }, value)));

function choices(name, question, options, onPick) {
  return el('fieldset', { class: 'field', 'data-field': name },
    el('legend', {}, question),
    ...options.map(([value, label]) => el('label', { class: 'check' },
      el('input', { type: 'radio', name, value, onchange: () => onPick(value) }), label)),
    el('p', { class: 'error' }));
}

function showErrors(form, errors) {
  for (const field of form.querySelectorAll('[data-field]')) {
    field.querySelector('.error').textContent = errors[field.dataset.field] ?? '';
  }
  const first = [...form.querySelectorAll('[data-field]')].find((field) => errors[field.dataset.field]);
  first?.querySelector('input, textarea').focus();
}
