// Shown on a goal while you wait for your friend to set the PIN from their own phone.

import { el } from '../dom.js';
import { readSettings } from '../storage.js';
import { inviteLink, readSetupCode } from '../invite.js';
import { codeBox } from './code-box.js';
import { shareButtons } from './share.js';

// store saves changes to the goal and redraws the page.
export function inviteSection(goal, store) {
  const { friend } = goal.invite;
  const { name } = readSettings();
  const link = inviteLink(new URL('./', document.baseURI).href, goal, name);
  const text = `Will you hold me to my goal, "${goal.name}"? Open this link and choose a PIN. Don't tell me what it is.`;

  function useCode(pasted) {
    const { lock, message } = readSetupCode(pasted, goal.invite);
    if (lock) store({ lock, invite: null });
    return message;
  }

  function startAgain() {
    if (confirm(`Choose again? The link you sent ${friend} will stop working.`)) store({ invite: null });
  }

  return el('section', { class: 'result' },
    el('h2', {}, `Waiting for ${friend}'s setup code`),
    el('p', {}, "You can't finish this goal until the code is in."),
    el('h3', {}, `1. Send ${friend} the link`),
    name ? null : el('p', { class: 'hint' }, 'Add your name in ', el('a', { href: '#/profile' }, 'Profile'), ` first, so ${friend} sees who it's from.`),
    shareButtons({ label: 'Send link', copyLabel: 'Copy link', message: { text, url: link }, copy: link }),
    el('h3', {}, '2. Paste the code they send back'),
    codeBox('Setup code', useCode),
    el('button', { type: 'button', class: 'secondary', onclick: startAgain }, 'Choose another friend or way'));
}
