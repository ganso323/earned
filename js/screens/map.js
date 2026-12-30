// The Map tab: a trail up the mountain, with your big reward at the summit.

import { el, formatDateTime, icon, svg } from '../dom.js';
import { load } from '../storage.js';
import { openQuarter, quarterProgress, quarterState } from '../quarter.js';
import { placeFor, stopsOf, trailShape } from '../trail.js';
import { statusLine } from './quarter.js';
import { scene } from './scene.js';

const WIDTH = 360;
const MIDDLE = WIDTH / 2;
const SUMMIT = 198; // Leaves room for the title in the sky.
const GROUND = 64;
const STARS = [[22, 128, 1.4], [58, 164, 1.2], [108, 122, 1.5], [92, 190, 1.2], [262, 120, 1.3], [340, 26, 1.6], [350, 74, 1.3], [326, 112, 1.5], [246, 176, 1.2]]; // Clear of the title.

export function mapScreen() {
  const data = load();
  const now = new Date();
  const quarter = openQuarter(data, now);
  if (!quarter) {
    return [
      scene(),
      el('h1', {}, 'Map'),
      el('p', {}, 'Set a quarterly goal to see your trail. Your big reward waits at the summit, and every 10 points is a step closer.'),
      el('a', { class: 'button', href: '#/quarter' }, 'Set a quarterly goal'),
    ];
  }

  const state = quarterState(quarter, data, now);
  const progress = quarterProgress(quarter, data, now);
  const stops = stopsOf(quarter, data, now);
  const { drawing, hiker } = draw(quarter, stops);
  // On a long trail, start where you are.
  requestAnimationFrame(() => {
    if (drawing.getBoundingClientRect().height > innerHeight) hiker.scrollIntoView({ block: 'center' });
  });

  return [
    el('div', { class: 'map' },
      drawing,
      el('div', { class: 'map-title' },
        el('h1', {}, quarter.reward),
        el('p', {}, `${progress.earned} of ${quarter.target} points`),
        el('p', {}, statusLine(state, progress, quarter)))),
    ...panels(quarter, state, stops),
  ];
}

function panels(quarter, state, { ahead }) {
  const details = el('a', { class: 'button secondary', href: `#/quarter/${quarter.id}` }, 'Quarterly goal details');
  if (state === 'reached') return [el('a', { class: 'button', href: `#/quarter/${quarter.id}` }, 'Unlock your big reward')];
  if (state === 'missed') return [el('a', { class: 'button', href: `#/quarter/${quarter.id}` }, 'Decide what happens next')];
  if (!ahead.length) {
    return [
      el('section', {}, el('h2', {}, 'No stops ahead'), el('p', {}, 'Add a goal due this quarter to put it on the trail.'),
        el('a', { class: 'button', href: '#/new' }, 'New goal')),
      details,
    ];
  }
  const total = ahead.at(-1).at;
  return [
    el('section', {},
      el('h2', {}, 'Next stop'),
      stopRow(ahead[0], 0),
      ...(ahead.length > 1 ? [el('h3', {}, 'After that'), ...ahead.slice(1).map((stop, i) => stopRow(stop, i + 1))] : []),
      el('p', { class: 'hint add-hint' }, total >= quarter.target
        ? 'Finishing these takes you to the summit.'
        : `Finishing these takes you to ${total} points. You need ${quarter.target - total} more for the summit.`)),
    details,
  ];
}

const stopRow = ({ id, name, points, due, isWaiting }, index) => el('a', { class: 'row-link', href: `#/goal/${id}` },
  el('span', { class: 'stop-number', 'aria-hidden': 'true' }, String(index + 1)),
  el('span', {}, el('strong', {}, name),
    el('span', { class: 'hint' }, `${points} points. ${isWaiting ? 'Waiting for your friend to check' : `Due ${formatDateTime(due)}`}`)),
  icon('open'));

function draw(quarter, { earned, done, ahead }) {
  const { target } = quarter;
  const shape = trailShape(target);
  const height = SUMMIT + shape.depth + GROUND;
  const spot = (points) => {
    const { x, y } = placeFor(shape, points, target);
    return { x: Math.round((MIDDLE + x) * 10) / 10, y: Math.round((SUMMIT + y) * 10) / 10 };
  };
  const line = shape.line.filter((_, i) => i % 4 === 0 || i === shape.line.length - 1)
    .map(({ x, y }) => `${(MIDDLE + x).toFixed(1)},${(SUMMIT + y).toFixed(1)}`).join(' ');

  const dots = Array.from({ length: shape.steps + 1 }, (_, i) => {
    const points = Math.min(i * 10, target);
    const { x, y } = spot(points);
    return svg('circle', { cx: x, cy: y, r: 3.5, fill: points <= earned ? 'var(--walked)' : 'var(--step)' });
  });
  // At the summit, stand beside the flag instead of in front of it.
  const top = spot(target);
  const hiker = hikerAt(earned >= target ? { x: top.x - 32, y: top.y + 34 } : spot(earned));

  const drawing = svg('svg', {
    viewBox: `0 0 ${WIDTH} ${Math.round(height)}`, role: 'img',
    'aria-label': `Trail map. You're at ${earned} of ${target} points, with ${done.length} goals finished and ${ahead.length} ahead.`,
  },
    ...background(height),
    svg('polyline', { points: line, fill: 'none', stroke: 'var(--path)', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    ...dots,
    flagAt(top),
    ...done.filter(({ at }) => at <= target).map(({ at }) => finishedAt(spot(at))),
    ...ahead.map(({ at }, i) => (at < target ? stopAt(spot(at), i + 1) : null)),
    hiker);
  return { drawing, hiker };
}

function background(height) {
  const reach = (height - SUMMIT) * 0.9 + 20;
  const base = height - GROUND;
  const tree = (x, y, size) => svg('path', { d: `M${x} ${y} l${size} ${-size * 2.4} l${size} ${size * 2.4}z`, fill: 'var(--tree)' });
  return [
    svg('rect', { width: WIDTH, height, fill: 'var(--sky)' }),
    svg('g', { class: 'night-only', fill: 'var(--orb)' }, ...STARS.map(([cx, cy, r]) => svg('circle', { cx, cy, r }))),
    svg('circle', { cx: 312, cy: 168, r: 17, fill: 'var(--orb)' }),
    svg('circle', { class: 'night-only', cx: 319, cy: 163, r: 15, fill: 'var(--sky)' }),
    svg('path', { d: `M0 300 L62 226 L150 330 L290 236 L${WIDTH} 292 V${height} H0Z`, fill: 'var(--far)' }),
    svg('path', { d: `M${MIDDLE} ${SUMMIT - 8} L${MIDDLE + reach} ${height} H${MIDDLE - reach}Z`, fill: 'var(--mountain)' }),
    svg('path', { d: `M${MIDDLE} ${SUMMIT - 8} l48 53 l-15 -4 l-13 12 l-19 -11 l-17 12 l-15 -11 l-17 2z`, fill: 'var(--snow)' }),
    svg('path', { d: `M0 ${base + 22} Q90 ${base - 2} 190 ${base + 24} T${WIDTH} ${base + 14} V${height} H0Z`, fill: 'var(--hill)' }),
    svg('path', { d: `M0 ${base + 46} Q100 ${base + 26} 210 ${base + 46} T${WIDTH} ${base + 38} V${height} H0Z`, fill: 'var(--front)' }),
    tree(14, base + 42, 8), tree(34, base + 40, 6), tree(318, base + 42, 8), tree(338, base + 42, 6),
  ];
}

const flagAt = ({ x, y }) => svg('g', {},
  svg('path', { d: `M${x} ${y} V${y - 38}`, stroke: 'var(--text)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
  svg('path', { d: `M${x + 1} ${y - 38} l26 8 l-26 8z`, fill: 'var(--flag)' }));

const finishedAt = ({ x, y }) => svg('g', { class: 'done-mark' },
  svg('circle', { cx: x, cy: y, r: 10, fill: 'var(--walked)' }),
  svg('path', { d: `M${x - 4.5} ${y} l3.2 3.4 l6 -6.6`, fill: 'none', stroke: 'var(--on-walked)', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

const stopAt = ({ x, y }, number) => svg('g', { class: 'stop-mark' },
  svg('circle', { cx: x, cy: y, r: 11, fill: 'var(--card)', stroke: 'var(--walked)', 'stroke-width': 2.5 }),
  svg('text', { x, y: y + 4.2, 'text-anchor': 'middle', fill: 'var(--text)' }, String(number)));

// A walker in a marker that points at your place on the trail.
const hikerAt = ({ x, y }) => svg('g', { class: 'hiker', transform: `translate(${x} ${y - 12})` },
  svg('path', { d: 'M0 0 L-8 -11 A17 17 0 1 1 8 -11Z', fill: 'var(--card)', stroke: 'var(--walked)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
  svg('circle', { cx: 1, cy: -35, r: 3.2, fill: 'var(--text)' }),
  svg('path', {
    d: 'M0 -30 L-1 -22 L-5 -15 M-1 -22 L4 -15 M0 -28 L6 -24 M7 -28 V-15', fill: 'none', stroke: 'var(--text)', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  }),
  svg('path', { d: 'M-3 -30 h-3 v7 h3z', fill: 'var(--walked)' }));
