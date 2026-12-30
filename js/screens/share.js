// Buttons that send something through the phone's share menu, or copy it.

import { el } from '../dom.js';

// message is { text, url }. The url is optional. copy is what the copy button copies.
export function shareButtons({ label, copyLabel, message, copy }) {
  const status = el('p', { role: 'status' });

  async function share() {
    if (!navigator.share) {
      status.textContent = `This browser has no share menu. Use "${copyLabel}" instead.`;
      return;
    }
    try {
      await navigator.share(message);
      status.textContent = '';
    } catch (error) {
      // AbortError only means you closed the share menu.
      if (error.name !== 'AbortError') status.textContent = `Couldn't open the share menu. Use "${copyLabel}" instead.`;
    }
  }

  async function copyIt() {
    try {
      await navigator.clipboard.writeText(copy);
      status.textContent = 'Copied. Paste it into a message.';
    } catch (error) {
      status.textContent = `Couldn't copy. ${error.message}`;
    }
  }

  return el('div', {},
    el('button', { type: 'button', onclick: share }, label),
    el('button', { type: 'button', class: 'secondary', onclick: copyIt }, copyLabel),
    status);
}
