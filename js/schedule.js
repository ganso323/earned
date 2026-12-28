// Rules about free time. Step 3 adds suggested sessions here.

// Monday first. The numbers match JavaScript's own, where Sunday is 0.
export const DAYS = [
  { number: 1, name: 'Monday' },
  { number: 2, name: 'Tuesday' },
  { number: 3, name: 'Wednesday' },
  { number: 4, name: 'Thursday' },
  { number: 5, name: 'Friday' },
  { number: 6, name: 'Saturday' },
  { number: 0, name: 'Sunday' },
];

// '12:30' becomes 750, the number of minutes since the day began.
export function minutesOf(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// Ending at 00:00 means midnight at the end of that day.
export const endMinutesOf = (time) => minutesOf(time) || 24 * 60;

// Checks one day's times, such as [{ start: '12:00', end: '22:00' }].
// Returns a message, or nothing if they are fine.
export function checkTimes(times) {
  if (times.some(({ start, end }) => !start || !end)) return 'Fill in every start and end time.';
  if (times.some(({ start, end }) => endMinutesOf(end) <= minutesOf(start))) {
    return 'Each end time must be after its start. For time past midnight, use the next day.';
  }
  const sorted = sortTimes(times);
  if (sorted.some((time, i) => i > 0 && minutesOf(time.start) < endMinutesOf(sorted[i - 1].end))) {
    return 'These times overlap.';
  }
}

export const sortTimes = (times) => [...times].sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
