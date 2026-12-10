import { FREQUENCIES } from './constants.js';
import { addDays, fromDayKey, toDayKey, toWeekKey } from './dates.js';

/*
 * Rules
 * - Daily habit: a period is a local calendar day; it succeeds with ≥1 completion.
 * - 3×/week habit: a period is a Mon–Sun week; it succeeds with ≥3 completions.
 * - The current period is still "in progress": if it hasn't succeeded yet, the
 *   current streak counts back from the previous period instead of resetting to 0.
 * - Completion rate covers the last 30 days (today included), but never days
 *   before the habit was created, and today only counts once it's done.
 */

const RATE_WINDOW_DAYS = 30;

export function dayCounts(habit) {
  const map = new Map();
  for (const c of habit.completions) {
    const k = toDayKey(c);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

function weekCounts(habit) {
  const map = new Map();
  for (const c of habit.completions) {
    const k = toWeekKey(c);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

/** Keys of successful periods (day keys or week keys), plus a function to step back one period. */
function successfulPeriods(habit) {
  const freq = FREQUENCIES[habit.frequency];
  const counts = freq.period === 'week' ? weekCounts(habit) : dayCounts(habit);
  const ok = new Set([...counts].filter(([, n]) => n >= freq.target).map(([k]) => k));
  const stepDays = freq.period === 'week' ? 7 : 1;
  const shift = (key, n) => toDayKey(addDays(fromDayKey(key), n * stepDays));
  const keyOf = freq.period === 'week' ? toWeekKey : toDayKey;
  return { ok, shift, keyOf };
}

export function currentStreak(habit, now = new Date()) {
  const { ok, shift, keyOf } = successfulPeriods(habit);
  let key = keyOf(now);
  if (!ok.has(key)) key = shift(key, -1); // current period still in progress
  let streak = 0;
  while (ok.has(key)) {
    streak++;
    key = shift(key, -1);
  }
  return streak;
}

export function longestStreak(habit) {
  const { ok, shift } = successfulPeriods(habit);
  const keys = [...ok].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    run = prev && shift(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** Percentage 0–100 (integer), or null when there's no elapsed time to judge yet. */
export function completionRate(habit, now = new Date()) {
  const freq = FREQUENCIES[habit.frequency];
  const counts = dayCounts(habit);
  const todayKey = toDayKey(now);
  const createdKey = toDayKey(habit.createdAt);

  let eligibleDays = 0;
  let doneDays = 0;
  for (let i = 0; i < RATE_WINDOW_DAYS; i++) {
    const key = toDayKey(addDays(now, -i));
    if (key < createdKey) break;
    const done = counts.has(key);
    if (key === todayKey && !done) continue; // today is still in progress
    eligibleDays++;
    if (done) doneDays++;
  }
  if (eligibleDays === 0) return null;

  // Daily: share of days done. 3×/week: completions vs. the 3-in-7 pace, capped at 100%.
  const expected = freq.period === 'week' ? (eligibleDays * freq.target) / 7 : eligibleDays;
  return Math.min(100, Math.round((doneDays / expected) * 100));
}

export function habitStats(habit, now = new Date()) {
  return {
    current: currentStreak(habit, now),
    longest: longestStreak(habit),
    rate: completionRate(habit, now),
    total: habit.completions.length,
  };
}

/** Period noun for display: "day(s)" or "week(s)". */
export function periodLabel(habit, n) {
  const p = FREQUENCIES[habit.frequency].period;
  return n === 1 ? p : `${p}s`;
}

