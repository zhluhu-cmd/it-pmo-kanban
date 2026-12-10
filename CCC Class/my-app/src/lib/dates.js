// All "day" logic uses the user's local calendar, not UTC, so a habit ticked
// at 11pm counts for that evening's date.

const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day as 'YYYY-MM-DD'. Accepts a Date or ISO string. */
export function toDayKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse 'YYYY-MM-DD' into a local-midnight Date. */
export function fromDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Monday 00:00 local of the week containing `date`. */
export function startOfWeek(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(d, -offset);
}

/** Week identifier: the day key of that week's Monday. */
export function toWeekKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  return toDayKey(startOfWeek(d));
}

/** Minutes since local midnight (0–1439) for a timestamp. */
export function minutesOfDay(input) {
  const d = input instanceof Date ? input : new Date(input);
  return d.getHours() * 60 + d.getMinutes();
}
