import { FREQUENCIES } from './constants.js';
import { addDays, startOfWeek, toDayKey, toWeekKey } from './dates.js';
import { dayCounts } from './stats.js';

export const HEATMAP_WEEKS = 26; // ~6 months

/*
 * Intensity ("momentum"): completion is yes/no per day, so the shade shows how
 * strong the run was at that point.
 * - Daily habit: length of the consecutive-day run ending on that day
 *   (1 → level 1, 2–3 → 2, 4–6 → 3, 7+ → 4).
 * - 3×/week habit: which completion of the week it was (1st → 1, 2nd → 2,
 *   3rd → 3, beyond target → 4).
 * Level 0 = missed, -1 = before the habit existed, null = future.
 */
function dailyLevel(run) {
  if (run >= 7) return 4;
  if (run >= 4) return 3;
  if (run >= 2) return 2;
  return 1;
}

/** Returns weeks[] (oldest → newest), each an array of 7 cells (Mon → Sun). */
export function buildHeatmap(habit, now = new Date(), weeks = HEATMAP_WEEKS) {
  const freq = FREQUENCIES[habit.frequency];
  const counts = dayCounts(habit);
  const firstTime = new Map(); // dayKey → earliest ISO timestamp that day
  for (const c of habit.completions) {
    const k = toDayKey(c);
    if (!firstTime.has(k) || c < firstTime.get(k)) firstTime.set(k, c);
  }

  const backfilled = new Set(habit.backfilled ?? []);
  const todayKey = toDayKey(now);
  const createdKey = toDayKey(habit.createdAt);
  const start = addDays(startOfWeek(now), -(weeks - 1) * 7);

  // Seed run/week counters from the day before the grid starts so the first column is accurate.
  let run = 0;
  for (let d = addDays(start, -1); counts.has(toDayKey(d)); d = addDays(d, -1)) run++;
  const weekSeen = new Map();

  const grid = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, w * 7 + i);
      const key = toDayKey(date);
      const done = counts.has(key);
      run = done ? run + 1 : 0;

      let level;
      if (key > todayKey) level = null;
      else if (done) {
        if (freq.period === 'week') {
          const wk = toWeekKey(date);
          const nth = (weekSeen.get(wk) ?? 0) + 1;
          weekSeen.set(wk, nth);
          level = nth > freq.target ? 4 : Math.min(nth, 3);
        } else {
          level = dailyLevel(run);
        }
      } else level = key < createdKey ? -1 : 0;

      col.push({ key, date, level, time: firstTime.get(key) ?? null, backfilled: backfilled.has(key) });
    }
    grid.push(col);
  }
  return grid;
}
