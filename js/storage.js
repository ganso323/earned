// The only file that touches saved data.
// Everything is kept as one record in this browser, on this device.

const KEY = 'earned';
const VERSION = 1;

export function load(store = localStorage) {
  const text = store.getItem(KEY);
  if (text === null) return { version: VERSION };

  const data = JSON.parse(text);
  if (data?.version !== VERSION) {
    throw new Error('This saved data is from a different version of Earned.');
  }
  return data;
}

export function save(data, store = localStorage) {
  store.setItem(KEY, JSON.stringify({ ...data, version: VERSION }));
}
