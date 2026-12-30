// What your friend sees when they open the link you sent. Nothing is saved on their phone.

import { el, formatDateTime } from '../dom.js';
import { readInvite, setupCode } from '../invite.js';
import { choosePin } from './lock.js';
import { shareButtons } from './share.js';

const LEAST_DIGITS = 6; // Longer than in person, because the scrambled PIN travels in a message.

export function friendScreen(text = '') {
  const invite = readInvite(text);
  if (!invite) {
    return [
      el('h1', {}, "This link isn't complete"),
      el('p', {}, 'Part of it is missing. Ask your friend to send it again.'),
    ];
  }

  const { from, name, done, due, reward, rewardAt } = invite;
  const detail = (term, value) => [el('dt', {}, term), el('dd', {}, value)];
  const step = el('section', {});

  step.append(
    el('h2', {}, 'Choose a PIN'),
    el('p', {}, "Save it somewhere safe. It can't be recovered, and you'll need it when the goal is done."),
    el('p', { class: 'hint' }, `Use ${LEAST_DIGITS} to 8 digits.`),
    choosePin({ readFriend: () => invite.friend, least: LEAST_DIGITS, onLock: showCode }));

  function showCode(lock) {
    const code = setupCode(invite.id, lock);
    const message = `Setup code for "${name}". Copy this whole message and paste it into Earned.\n\n${code}`;
    step.replaceChildren(
      el('h2', {}, 'Send the setup code back'),
      el('p', {}, "Send it now, before you close this page. It doesn't show your PIN."),
      shareButtons({ label: 'Send setup code', copyLabel: 'Copy setup code', message: { text: message }, copy: message }),
      el('p', { class: 'code' }, code),
      el('p', { class: 'warning' }, "Keep your PIN secret until you've seen that the goal is done. Then message it to them."));
    step.scrollIntoView();
  }

  return [
    el('h1', {}, from ? `${from} needs your help` : 'Your friend needs your help'),
    el('p', {}, "They've tied a reward to a goal, and you decide when it's earned. They can't unlock it without your PIN."),
    el('dl', { class: 'card' },
      ...detail('Goal', name),
      ...detail('Done means', done),
      ...detail('Due', formatDateTime(due)),
      ...detail('Reward', `${reward}, ${formatDateTime(rewardAt)}`)),
    step,
  ];
}
