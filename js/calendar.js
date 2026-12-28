// Turns reminders into the text of an .ics file, the format calendar apps read.

export function buildCalendar(reminders, now) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Earned//Earned 1.0//EN',
    'CALSCALE:GREGORIAN',
    ...reminders.flatMap((reminder) => eventLines(reminder, now)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

function eventLines({ id, title, start, end, alertMinutes }, now) {
  return [
    'BEGIN:VEVENT',
    `UID:${id}@earned.app`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${escapeText(title)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    `TRIGGER:-PT${alertMinutes}M`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

// 2026-12-29T12:00:00.000Z becomes 20261229T120000Z.
// Times are written in universal time; the phone shows them in local time.
function utc(date) {
  return date.toISOString().replace(/\.\d+/, '').replace(/[-:]/g, '');
}

// These characters have special meanings inside .ics files.
function escapeText(text) {
  return text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
}

// The format limits lines to 75 bytes; longer ones continue after a space.
function fold(line) {
  const encoder = new TextEncoder();
  let result = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += size;
  }
  return result;
}
