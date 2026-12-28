// The keypad for PINs, and the screen where your friend sets theirs.

import { el } from '../dom.js';
import { checkNewPin, createLock } from '../pin.js';

const MOST_DIGITS = 8;

// The app has its own keypad because an iPhone offers to save anything typed into a hidden
// text box. Then you could look the PIN up.
export function pinPad(label) {
  let pin = '';
  const dots = el('p', { class: 'pin-dots', 'aria-hidden': 'true' });
  const spoken = el('p', { class: 'visually-hidden', role: 'status' });

  function set(value) {
    pin = value.slice(0, MOST_DIGITS);
    dots.textContent = '●'.repeat(pin.length);
    spoken.textContent = `${pin.length} digits entered`;
  }

  const key = (text, onclick, name) => el('button', { type: 'button', class: 'secondary', 'aria-label': name, onclick }, text);
  const digit = (number) => key(number, () => set(pin + number));
  const heading = el('p', { class: 'pin-label' }, label);

  const element = el('div', {
    class: 'pin-pad', role: 'group', 'aria-label': 'PIN keypad',
    // Lets a computer keyboard work too, once a key on the pad is selected.
    onkeydown: (event) => {
      if (/^\d$/.test(event.key)) set(pin + event.key);
      if (event.key === 'Backspace') set(pin.slice(0, -1));
    },
  },
    heading, dots, spoken,
    el('div', { class: 'pin-keys' },
      ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit),
      key('Clear', () => set('')), digit('0'), key('⌫', () => set(pin.slice(0, -1)), 'Delete last digit')));

  return {
    element,
    read: () => pin,
    clear: () => set(''),
    setLabel: (text) => { heading.textContent = text; },
  };
}

// onLock receives the finished lock and saves it.
export function lockForm(goal, onLock) {
  const friend = el('input', { id: 'friend', type: 'text', autocomplete: 'off', maxlength: 50 });
  const pad = pinPad('Choose a PIN');
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { type: 'button', onclick: next }, 'Next');
  let firstPin = null;

  // The PIN is entered twice. If the two don't match, your friend starts again.
  async function next() {
    const pin = pad.read();
    const message = checkNewPin({ friend: friend.value, pin: firstPin ?? pin, repeat: pin });
    error.textContent = message ?? '';
    pad.clear();
    if (message || firstPin === null) {
      firstPin = message ? null : pin;
      pad.setLabel(firstPin ? 'Enter the same PIN again' : 'Choose a PIN');
      button.textContent = firstPin ? 'Set PIN' : 'Next';
      return;
    }

    button.disabled = true;
    try {
      onLock(await createLock(friend.value, pin));
    } catch (failure) {
      error.textContent = `Couldn't set the PIN. ${failure.message}`;
      button.disabled = false;
    }
  }

  return el('div', {},
    el('p', {}, 'Hand your phone to your friend. They choose a PIN and keep it secret from you.'),
    el('dl', {},
      el('dt', {}, 'Goal'), el('dd', {}, goal.name),
      el('dt', {}, 'Done means'), el('dd', {}, goal.done),
      el('dt', {}, 'Reward'), el('dd', {}, goal.reward)),
    el('div', { class: 'field' }, el('label', { for: 'friend' }, "Friend's name"), friend),
    el('p', { class: 'hint pin-hint' }, "Use 4 to 8 digits. Remember it, because it can't be recovered."),
    pad.element,
    error,
    button);
}
