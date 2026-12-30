// Unlocking a reward: your friend types their PIN here, or approves from their own phone.
// Used for goals and for the quarterly goal.

import { el } from '../dom.js';
import { readSettings } from '../storage.js';
import { approvalLink, readApprovalCode } from '../invite.js';
import { checkApproval, tryPin } from '../pin.js';
import { codeBox } from './code-box.js';
import { pinPad } from './lock.js';
import { shareButtons } from './share.js';

// item is the goal. readLock gives its latest lock, saveLock keeps wrong tries, and onUnlock opens the reward.
export function unlockPanel({ item, readLock, saveLock, onUnlock }) {
  const { friend, approval, remote } = item.lock;
  const here = pinPart();
  // Locks from before approval links existed can only be opened by typing the PIN.
  if (!approval) return el('div', {}, here);

  const away = el('div', {},
    el('h3', {}, `1. Ask ${friend} to approve`),
    el('p', {}, `Send your proof, such as photos, along with this link. ${friend} approves with their PIN, which you never see.`),
    askButtons(),
    el('h3', {}, '2. Paste the approval code they send back'),
    codeBox('Approval code', useCode));
  const show = (isHere) => { here.hidden = !isHere; away.hidden = isHere; };
  show(!remote);

  const choice = (label, isHere) => el('label', { class: 'check' },
    el('input', { type: 'radio', name: 'where', checked: isHere === !remote, onchange: () => show(isHere) }), label);

  return el('div', {},
    el('fieldset', { class: 'field' },
      el('legend', {}, `Where is ${friend}?`),
      choice('Here with me', true), choice('Somewhere else', false)),
    here, away);

  function askButtons() {
    const link = approvalLink(new URL('./', document.baseURI).href, item, readSettings().name);
    const text = `I finished "${item.name}". If you agree it's done, open this link and approve it with your PIN. Don't send me the PIN.`;
    return shareButtons({ label: 'Send approval link', copyLabel: 'Copy link', message: { text, url: link }, copy: link });
  }

  async function useCode(text) {
    const { proof, message } = readApprovalCode(text);
    if (message) return message;
    const lock = readLock();
    if (!await checkApproval(lock, proof)) return `This code is for another goal. Ask ${friend} to open the link you just sent.`;
    onUnlock(lock);
    return undefined;
  }

  function pinPart() {
    const pad = pinPad(`${friend}'s PIN`);
    const error = el('p', { class: 'error', role: 'alert' });
    const button = el('button', { type: 'button', onclick: tryUnlock }, 'Unlock reward');

    async function tryUnlock() {
      if (!pad.read()) {
        error.textContent = 'Enter the PIN.';
        return;
      }
      button.disabled = true;
      try {
        // Read the lock again, so wrong tries are counted correctly.
        const { opened, lock, message } = await tryPin(readLock(), pad.read(), new Date());
        if (opened) {
          onUnlock(lock);
          return;
        }
        saveLock(lock);
        error.textContent = message;
      } catch (failure) {
        error.textContent = `Couldn't check the PIN. ${failure.message}`;
      }
      pad.clear();
      button.disabled = false;
    }
    return el('div', {}, pad.element, error, button);
  }
}
