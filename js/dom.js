// A small helper for building pieces of a page.
// el('p', { class: 'hint' }, 'Hello') makes <p class="hint">Hello</p>.
// Text is always added as plain text, so nothing you type can run as code.

export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, '');
    else if (value !== false && value != null) element.setAttribute(name, value);
  }
  element.append(...children.filter((child) => child != null));
  return element;
}

// The app's text is in English, so its dates are too, whatever language the phone uses.
const LANGUAGE = 'en-US';

// '2026-12-31T18:00' becomes 'Thu, Dec 31, 6:00 PM', and a date with no time becomes 'Thu, Dec 31'.
export function formatDateTime(text) {
  if (!text.includes('T')) return formatDay(`${text}T00:00`);
  return new Date(text).toLocaleString(LANGUAGE, {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function formatHours(hours) {
  const rounded = Math.round(hours * 100) / 100;
  return `${rounded} ${rounded === 1 ? 'hour' : 'hours'}`;
}

export const formatDay = (text) => new Date(text).toLocaleDateString(LANGUAGE, {
  weekday: 'short', month: 'short', day: 'numeric',
});

export const formatTime = (text) => new Date(text).toLocaleTimeString(LANGUAGE, {
  hour: 'numeric', minute: '2-digit',
});

// The same helper for pieces of a drawing.
export function svg(tag, attributes = {}, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children.filter((child) => child != null));
  return element;
}

const ICONS = {
  map: '<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sessions: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  open: '<path d="M9 5l7 7-7 7"/>',
};

// A small line drawing. Its color matches the text around it.
export function icon(name) {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return holder.firstElementChild;
}

// A row that opens another screen.
export const rowLink = (href, title, detail) => el('a', { class: 'row-link', href },
  el('span', {}, el('strong', {}, title), detail ? el('span', { class: 'hint' }, detail) : null),
  icon('open'));
