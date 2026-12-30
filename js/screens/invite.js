// Shown on a goal while you wait for your friend to set the PIN from their own phone.

import { el } from '../dom.js';
import { readSettings } from '../storage.js';
import { inviteLink, readSetupCode } from '../invite.js';
import { shareButtons } from './share.js';

// store saves changes to the goal and redraws the page.
export function inviteSection(goal, store) {
  const { friend } = goal.invite;
  const { name } = readSettings();
  const link = inviteLink(new URL('./', document.baseURI).href, goal, name);
  const text = `Will you hold me to my goal, "${goal.name}"? Open this link and choose a PIN. Don't tell me what it is.`;

  const code = el('textarea', { id: 'setup-code', rows: 3, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const error = el('p', { class: 'error', role: 'alert' });

  function useCode() {
    const { lock, message } = readSetupCode(code.value, goal.invite);
    if (lock) store({ lock, invite: null });
    else error.textContent = message;
  }

  async function paste() {
    try {
      code.value = await navigator.clipboard.readText();
      useCode();
    } catch {
      error.textContent = 'Press and hold the box above, then choose Paste.';
    }
  }

  function startAgain() {
    if (confirm(`Choose again? The link you sent ${friend} will stop working.`)) store({ invite: null });
  }

  return el('section', { class: 'result' },
    el('h2', {}, `Waiting for ${friend}'s setup code`),
    el('p', {}, "You can't mark this goal as finished until the code is in."),
    el('h3', {}, `1. Send ${friend} the link`),
    name ? null : el('p', { class: 'hint' }, 'Add your name in ', el('a', { href: '#/profile' }, 'Profile'), ` first, so ${friend} sees who it's from.`),
    shareButtons({ label: 'Send link', copyLabel: 'Copy link', message: { text, url: link }, copy: link }),
    el('h3', {}, '2. Paste the code they send back'),
    el('label', { for: 'setup-code', class: 'visually-hidden' }, 'Setup code'), code,
    error,
    el('div', { class: 'pair' },
      el('button', { type: 'button', onclick: paste }, 'Paste'),
      el('button', { type: 'button', class: 'secondary', onclick: useCode }, 'Use code')),
    el('button', { type: 'button', class: 'secondary', onclick: startAgain }, 'Choose another friend or way'));
}
