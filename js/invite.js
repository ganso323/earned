// Lets a friend set the PIN, and later approve a goal, from their own phone with nothing but messages.
// 1. You send a link. The goal's details are inside the link itself, after the #,
//    and browsers never send that part to the website.
// 2. Your friend chooses a PIN on their phone, and gets a setup code to send back.
//    The code holds the scrambled PIN, never the PIN itself.
// 3. You paste the code into Earned, and the goal is locked.
// 4. When you finish, you send an approval link. Your friend enters the PIN on their phone,
//    and gets an approval code to send back. It opens that one goal.

const LINK_VERSION = 1;
const CODE = /EARNED(2?)-([0-9a-f]+)/i; // EARNED2 codes also allow approval codes later.
const APPROVAL = /APPROVED-([0-9a-f]+)/i;
const APPROVAL_LENGTH = 72; // Proof 64, check 8.
const CUT_OFF = 'Part of this code is missing. Copy the whole message again.';
const CODE_LENGTH = 112; // Link id 8, salt 32, scrambled PIN 64, check 8.

export function createInvite(friend) {
  const id = [...crypto.getRandomValues(new Uint8Array(4))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { id, friend: friend.trim() };
}

// The link ends in /pin because a message app may cut punctuation off the end of a link.
export function inviteLink(appAddress, goal, from) {
  const details = [LINK_VERSION, goal.invite.id, from, goal.invite.friend, goal.name, goal.done, goal.due, goal.reward, goal.rewardAt];
  return `${appAddress}#/friend/${encode(JSON.stringify(details))}/pin`;
}

// Reads the details out of a link. Returns nothing if part of the link is missing.
export function readInvite(text) {
  const details = readDetails(text, 8);
  if (!details) return undefined;
  const [id, from, friend, name, done, due, reward, rewardAt] = details;
  if (!/^[0-9a-f]{8}$/.test(id) || !isDate(due) || !isDate(rewardAt)) return undefined;
  return { id, from, friend, name, done, due, reward, rewardAt };
}

export function approvalLink(appAddress, { lock, name, done, due, finishedAt, reward }, from) {
  const details = [LINK_VERSION, lock.salt, lock.hash, from, lock.friend, name, done, due, finishedAt ?? '', reward];
  return `${appAddress}#/approve/${encode(JSON.stringify(details))}/ok`;
}

export function readApproval(text) {
  const details = readDetails(text, 9);
  if (!details) return undefined;
  const [salt, hash, from, friend, name, done, due, finished, reward] = details;
  if (!/^[0-9a-f]{32}$/.test(salt) || !/^[0-9a-f]{64}$/.test(hash) || !isDate(due)) return undefined;
  if (finished && !isDate(finished)) return undefined;
  return { salt, hash, from, friend, name, done, due, finished, reward };
}

export const approvalCode = (proof) => `APPROVED-${proof}${checkOf(proof)}`;

// Finds an approval code in a pasted message. Returns its proof, or a message if it can't be used.
export function readApprovalCode(text) {
  const code = text.match(APPROVAL)?.[1].toLowerCase();
  if (!code) return { message: "That isn't an approval code. Copy your friend's whole message and paste it here." };
  const proof = code.slice(0, -8);
  if (code.length !== APPROVAL_LENGTH || checkOf(proof) !== code.slice(-8)) return { message: CUT_OFF };
  return { proof };
}

function readDetails(text, count) {
  try {
    const [version, ...details] = JSON.parse(decode(text));
    const isFine = version === LINK_VERSION && details.length === count && details.every((value) => typeof value === 'string');
    return isFine ? details : undefined;
  } catch {
    return undefined;
  }
}

const isDate = (value) => !Number.isNaN(Date.parse(value));

export function setupCode(inviteId, { salt, hash }) {
  const body = inviteId + salt + hash;
  return `EARNED2-${body}${checkOf(body)}`;
}

// Finds the code in a pasted message, even with other words around it.
// Returns the lock to save, or a message if the code can't be used.
export function readSetupCode(text, invite) {
  const [, second, found] = text.match(CODE) ?? [];
  const code = found?.toLowerCase();
  if (!code) return { message: "That isn't a setup code. Copy your friend's whole message and paste it here." };
  const body = code.slice(0, -8);
  if (code.length !== CODE_LENGTH || checkOf(body) !== code.slice(-8)) {
    return { message: CUT_OFF };
  }
  if (body.slice(0, 8) !== invite.id) {
    return { message: 'This code is for another goal or an older link. Send your friend this link again.' };
  }
  return {
    lock: {
      friend: invite.friend, salt: body.slice(8, 40), hash: body.slice(40), wrongTries: 0, waitUntil: 0,
      approval: second === '2', remote: true,
    },
  };
}

// Changes completely if any character is wrong, so a damaged code is noticed.
function checkOf(text) {
  let sum = 0x811c9dc5;
  for (const character of text) sum = Math.imul(sum ^ character.charCodeAt(0), 0x01000193) >>> 0;
  return sum.toString(16).padStart(8, '0');
}

// Turns any text, accents and emoji included, into letters that are safe in a link, and back.
const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const decode = (text) => new TextDecoder().decode(
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0)));
