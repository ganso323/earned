// The form for a new goal, followed by the screen where your friend sets a PIN.

import { el, formatHours } from '../dom.js';
import { load, save } from '../storage.js';
import { checkGoal, createGoal } from '../goals.js';
import { planSessions } from '../schedule.js';
import { POINT_CHOICES } from '../points.js';
import { dateField, field, selectField, showErrors } from './form.js';
import { lockForm } from './lock.js';
import { addIds } from './sessions.js';

const NEXT = "Next: friend's PIN";
const POINTS_GUIDE = '10 to 20: a few hours. 30 to 50: about 10 hours. 60 to 80: several weeks. '
  + "90 to 100: a main goal of the quarter. You can't change this later.";

export function newGoalScreen() {
  const page = el('div', {});
  const status = el('p', { role: 'status', class: 'error' });
  const nextButton = el('button', { type: 'submit' }, NEXT);
  let warned = false;

  const form = el('form', { class: 'card', novalidate: true, onsubmit: submit, oninput: clearWarning },
    field('name', 'Goal', { maxlength: 100 }),
    field('done', 'What does "done" mean?', { maxlength: 300 }, 'Something your friend can check.'),
    field('hours', 'Estimated hours', hoursInput()),
    dateField('due', 'Due', '18:00'),
    field('reward', 'Reward', { maxlength: 100 }, 'A real event, such as a night out.'),
    dateField('rewardAt', 'Reward starts', '20:00'),
    selectField('points', 'Points', [['', 'Choose'], ...POINT_CHOICES.map((points) => [points, `${points} points`])], POINTS_GUIDE),
    el('div', { class: 'pair' },
      field('sessionHours', 'Hours per session', { ...hoursInput(), value: 2 }),
      field('dailyHours', 'Most hours a day', { ...hoursInput(), value: 4 })),
    status,
    nextButton);

  function readForm() {
    const values = Object.fromEntries(new FormData(form));
    const joined = (name) => {
      const [date, time] = [values[`${name}Date`], values[`${name}Time`]];
      return date && time ? `${date}T${time}` : '';
    };
    return { ...values, due: joined('due'), rewardAt: joined('rewardAt') };
  }

  const plan = (goal, data, now) => planSessions({
    goal, availability: data.availability, now,
    otherSessions: data.goals.flatMap((other) => other.sessions),
  });

  function submit(event) {
    event.preventDefault();
    const now = new Date();
    const input = readForm();
    const errors = checkGoal(input, now);
    status.textContent = '';
    showErrors(form, errors);
    if (Object.keys(errors).length) return;

    const goal = createGoal(input, crypto.randomUUID(), now);
    const { hoursShort } = plan(goal, load(), now);
    if (hoursShort && !warned) {
      warn(goal.hours, hoursShort);
      return;
    }
    showLock(goal);
  }

  // The goal is only saved once your friend has set the PIN, or you've chosen to send them a link.
  function showLock(goal) {
    page.replaceChildren(
      el('h1', {}, "Friend's PIN"),
      el('section', {}, lockForm(goal, {
        onLock: (lock) => saveGoal({ ...goal, lock }),
        onInvite: (invite) => saveGoal({ ...goal, invite }),
      })),
      el('button', { type: 'button', class: 'secondary', onclick: showForm }, 'Back to the goal'));
    scrollTo(0, 0);
  }

  function saveGoal(goal) {
    const data = load();
    const { sessions } = plan(goal, data, new Date());
    save({ ...data, goals: [...data.goals, { ...goal, sessions: addIds(sessions) }] });
    // replace() means the back gesture won't return to a finished form.
    location.replace(`#/goal/${goal.id}`);
  }

  function showForm() {
    page.replaceChildren(el('h1', {}, 'New goal'), form);
    scrollTo(0, 0);
  }

  // The first tap warns you. Tapping again continues anyway.
  function warn(hours, hoursShort) {
    warned = true;
    status.textContent = `Only ${hours - hoursShort} of ${formatHours(hours)} fit in your free time before the due date. `
      + `You're ${formatHours(hoursShort)} short. Change the goal above, or continue and add sessions yourself at other times.`;
    nextButton.textContent = 'Continue anyway';
  }

  function clearWarning() {
    warned = false;
    status.textContent = '';
    nextButton.textContent = NEXT;
  }

  showForm();
  return [page];
}

const hoursInput = () => ({ type: 'number', inputmode: 'decimal', min: 0.5, step: 0.5 });
