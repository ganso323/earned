// What your friend sees when you ask them to approve. Their PIN stays on their phone.

import { el, formatDateTime } from '../dom.js';
import { approvalCode, readApproval } from '../invite.js';
import { tryPin } from '../pin.js';
import { pinPad } from './lock.js';
import { shareButtons } from './share.js';

export function approveScreen(text = '') {
  const request = readApproval(text);
  if (!request) {
    return [
      el('h1', {}, "This link isn't complete"),
      el('p', {}, 'Part of it is missing. Ask your friend to send it again.'),
    ];
  }

  const { from, friend, name, done, due, finished, reward, salt, hash } = request;
  let lock = { friend, salt, hash, approval: true, wrongTries: 0, waitUntil: 0 };
  const detail = (term, value) => [el('dt', {}, term), el('dd', {}, value)];
  const pad = pinPad('Your PIN');
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { type: 'button', onclick: approve }, 'Approve');
  const step = el('section', {},
    el('h2', {}, 'Approve with your PIN'),
    el('p', {}, "Use the PIN you chose for this goal. They won't see it."),
    pad.element, error, button,
    el('p', { class: 'hint add-hint' }, "Not done yet? Don't approve it. Message them what's missing."));

  async function approve() {
    button.disabled = true;
    try {
      const result = await tryPin(lock, pad.read(), new Date());
      lock = result.lock;
      if (result.opened) {
        showCode(approvalCode(result.proof));
        return;
      }
      error.textContent = result.message;
    } catch (failure) {
      error.textContent = `Couldn't check the PIN. ${failure.message}`;
    }
    pad.clear();
    button.disabled = false;
  }

  function showCode(code) {
    const message = `Approved: "${name}". Copy this whole message and paste it into Earned.\n\n${code}`;
    step.replaceChildren(
      el('h2', {}, 'Send the approval code'),
      el('p', {}, "This code unlocks this reward only. It doesn't show your PIN, so you can keep using the same one."),
      shareButtons({ label: 'Send approval code', copyLabel: 'Copy approval code', message: { text: message }, copy: message }),
      el('p', { class: 'code' }, code));
    step.scrollIntoView();
  }

  return [
    el('h1', {}, from ? `Did ${from} do it?` : 'Did your friend do it?'),
    el('p', {}, 'Check their proof first. Your approval unlocks the reward.'),
    el('dl', { class: 'card' },
      ...detail('Goal', name),
      ...detail('Done means', done),
      ...detail('Due', formatDateTime(due)),
      ...(finished ? detail('They say they finished', formatDateTime(finished)) : []),
      ...detail('Reward', reward)),
    step,
  ];
}
