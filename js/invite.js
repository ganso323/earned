// Lets a friend set the PIN from their own phone, with nothing but messages.
// 1. You send a link. The goal's details are inside the link itself, after the #,
//    and browsers never send that part to the website.
// 2. Your friend chooses a PIN on their phone, and gets a setup code to send back.
//    The code holds the scrambled PIN, never the PIN itself.
// 3. You paste the code into Earned, and the goal is locked.

const LINK_VERSION = 1;
const CODE = /EARNED-([0-9a-f]+)/i;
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
  try {
    const [version, ...details] = JSON.parse(decode(text));
    const [id, from, friend, name, done, due, reward, rewardAt] = details;
    const isDate = (value) => !Number.isNaN(Date.parse(value));
    if (version !== LINK_VERSION || details.length !== 8 || details.some((value) => typeof value !== 'string')) return undefined;
    if (!/^[0-9a-f]{8}$/.test(id) || !isDate(due) || !isDate(rewardAt)) return undefined;
    return { id, from, friend, name, done, due, reward, rewardAt };
  } catch {
    return undefined;
  }
}

export function setupCode(inviteId, { salt, hash }) {
  const body = inviteId + salt + hash;
  return `EARNED-${body}${checkOf(body)}`;
}

// Finds the code in a pasted message, even with other words around it.
// Returns the lock to save, or a message if the code can't be used.
export function readSetupCode(text, invite) {
  const code = text.match(CODE)?.[1].toLowerCase();
  if (!code) return { message: "That isn't a setup code. Copy your friend's whole message and paste it here." };
  const body = code.slice(0, -8);
  if (code.length !== CODE_LENGTH || checkOf(body) !== code.slice(-8)) {
    return { message: 'Part of this code is missing. Copy the whole message again.' };
  }
  if (body.slice(0, 8) !== invite.id) {
    return { message: 'This code is for another goal or an older link. Send your friend this link again.' };
  }
  return {
    lock: {
      friend: invite.friend, salt: body.slice(8, 40), hash: body.slice(40), wrongTries: 0, waitUntil: 0, remote: true,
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
