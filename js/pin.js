// Sets and checks the friend's PIN.
// The PIN itself is never saved, only a scrambled version that can't simply be read back.
// It's scrambled twice. The result of the first scramble is the "proof": only someone with the PIN
// can make it, so your friend can send it as an approval code without showing you the PIN.
// It's a promise between friends, not strong security: someone technical could get around it.

const ROUNDS = 200000; // Scrambling many times makes guessing slow.
const MOST_TRIES = 5;
const WAIT = 60 * 1000;

// Returns a message, or nothing if the friend's details are fine.
export function checkNewPin({ friend, pin, repeat }, least = 4) {
  if (!friend.trim()) return "Enter your friend's name.";
  if (!/^\d{4,8}$/.test(pin) || pin.length < least) return `Use ${least} to 8 digits.`;
  if (pin !== repeat) return "The two PINs don't match. Type them again.";
}

export async function createLock(friend, pin) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await scrambleAgain(await scramble(pin, salt));
  return { friend: friend.trim(), salt, hash, approval: true, wrongTries: 0, waitUntil: 0 };
}

// Checks the proof from an approval code. Locks made before approval codes existed can't use one.
export const checkApproval = async (lock, proof) => (
  Boolean(lock.approval) && await scrambleAgain(proof) === lock.hash);

// Checks a PIN. Returns whether it opened, the updated lock to save, and a message if it didn't.
export async function tryPin(lock, pin, now) {
  const secondsLeft = Math.ceil((lock.waitUntil - now.getTime()) / 1000);
  if (secondsLeft > 0) {
    return { opened: false, lock, message: `Too many wrong tries. Try again in ${secondsLeft} seconds.` };
  }
  const proof = await scramble(pin, lock.salt);
  if ((lock.approval ? await scrambleAgain(proof) : proof) === lock.hash) {
    return { opened: true, proof, lock: { ...lock, wrongTries: 0, waitUntil: 0 } };
  }

  const wrongTries = lock.wrongTries + 1;
  if (wrongTries >= MOST_TRIES) {
    return {
      opened: false,
      lock: { ...lock, wrongTries: 0, waitUntil: now.getTime() + WAIT },
      message: 'Wrong PIN. That was 5 wrong tries, so wait 1 minute.',
    };
  }
  const triesLeft = MOST_TRIES - wrongTries;
  return {
    opened: false,
    lock: { ...lock, wrongTries },
    message: `Wrong PIN. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left before a 1-minute wait.`,
  };
}

// The salt is random, so two goals with the same PIN are scrambled differently.
async function scramble(pin, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: ROUNDS }, key, 256);
  return toHex(new Uint8Array(bits));
}

const scrambleAgain = async (proof) => (
  toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)))));

const toHex = (bytes) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
