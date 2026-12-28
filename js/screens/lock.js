// The screen your friend fills in to set their PIN.

import { el } from '../dom.js';
import { checkNewPin, createLock } from '../pin.js';

// A box that hides what's typed. It isn't a real password box, because the phone would
// offer to save the PIN, and then you could look it up.
export const pinInput = (id) => el('input', {
  id, class: 'pin', type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 8,
});

// onLock receives the finished lock and saves it.
export function lockForm(goal, onLock) {
  const friend = el('input', { id: 'friend', type: 'text', autocomplete: 'off', maxlength: 50 });
  const pin = pinInput('new-pin');
  const repeat = pinInput('repeat-pin');
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { type: 'submit' }, 'Set PIN');

  async function submit(event) {
    event.preventDefault();
    const message = checkNewPin({ friend: friend.value, pin: pin.value, repeat: repeat.value });
    error.textContent = message ?? '';
    if (message) return;
    button.disabled = true;
    try {
      onLock(await createLock(friend.value, pin.value));
    } catch (failure) {
      error.textContent = `Couldn't set the PIN. ${failure.message}`;
      button.disabled = false;
    }
  }

  return el('form', { novalidate: true, onsubmit: submit },
    el('p', {}, 'Hand your phone to your friend. They choose a PIN and keep it secret from you.'),
    el('dl', {},
      el('dt', {}, 'Goal'), el('dd', {}, goal.name),
      el('dt', {}, 'Done means'), el('dd', {}, goal.done),
      el('dt', {}, 'Reward'), el('dd', {}, goal.reward)),
    el('div', { class: 'field' }, el('label', { for: 'friend' }, "Friend's name"), friend),
    el('div', { class: 'field' },
      el('label', { for: 'new-pin' }, 'PIN'), el('p', { class: 'hint' }, "4 to 8 digits. Remember it, because it can't be recovered."), pin),
    el('div', { class: 'field' }, el('label', { for: 'repeat-pin' }, 'PIN again'), repeat),
    error,
    button);
}
