// A box for pasting a code your friend sent. Used for setup codes and approval codes.

import { el } from '../dom.js';

// useCode receives the text, and returns a message if the code can't be used.
export function codeBox(label, useCode) {
  const box = el('textarea', { id: 'code', rows: 3, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const error = el('p', { class: 'error', role: 'alert' });

  async function check() {
    try {
      error.textContent = await useCode(box.value) ?? '';
    } catch (failure) {
      error.textContent = `Couldn't use this code. ${failure.message}`;
    }
  }

  async function paste() {
    try {
      box.value = await navigator.clipboard.readText();
    } catch {
      error.textContent = 'Press and hold the box above, then choose Paste. Then tap "Use code".';
      return;
    }
    await check();
  }

  return el('div', {},
    el('label', { for: 'code', class: 'visually-hidden' }, label), box,
    error,
    el('div', { class: 'pair' },
      el('button', { type: 'button', onclick: paste }, 'Paste'),
      el('button', { type: 'button', class: 'secondary', onclick: check }, 'Use code')));
}
