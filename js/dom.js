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

// '2026-12-31T18:00' becomes something like 'Thu, Dec 31, 6:00 PM', in the phone's own style.
export function formatDateTime(text) {
  return new Date(text).toLocaleString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function formatHours(hours) {
  const rounded = Math.round(hours * 100) / 100;
  return `${rounded} ${rounded === 1 ? 'hour' : 'hours'}`;
}

export const formatDay = (text) => new Date(text).toLocaleDateString(undefined, {
  weekday: 'short', month: 'short', day: 'numeric',
});

export const formatTime = (text) => new Date(text).toLocaleTimeString(undefined, {
  hour: 'numeric', minute: '2-digit',
});
