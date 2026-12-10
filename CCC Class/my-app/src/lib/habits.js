import { toDayKey, toWeekKey } from './dates.js';

/** The completion timestamp for `now`'s local day, or null. */
export function completionOn(habit, now = new Date()) {
  const key = toDayKey(now);
  return habit.completions.find((c) => toDayKey(c) === key) ?? null;
}

/** Number of completions in the Mon–Sun week containing `now`. */
export function countInWeek(habit, now = new Date()) {
  const key = toWeekKey(now);
  return habit.completions.filter((c) => toWeekKey(c) === key).length;
}

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
