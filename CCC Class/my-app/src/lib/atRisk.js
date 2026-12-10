import { FREQUENCIES } from './constants.js';
import { minutesOfDay, toDayKey } from './dates.js';
import { completionOn, countInWeek } from './habits.js';

/*
 * "At risk" = the habit isn't done today, and it's now later than the time you
 * usually do it plus a buffer.
 *
 * Usual time: the circular mean of the time of day of your most recent
 * completions. Times are treated as points on a 24-hour clock face, so 23:30 and
 * 00:30 average to 00:00 instead of 12:00.
 *
 * Guards against noisy or nagging alerts:
 * - Needs at least MIN_SAMPLES completions.
 * - Needs a consistent time: if the times are spread around the clock
 *   (mean resultant length < MIN_CONSISTENCY), there is no "usual" time.
 * - If usual time + buffer falls after midnight, it can't be "late" today.
 * - 3×/week habits are only flagged when skipping today would make the weekly
 *   target impossible (the remaining ticks needed ≥ days left, today included).
 */

export const AT_RISK_BUFFER_MIN = 60;
const MIN_SAMPLES = 3;
const MAX_SAMPLES = 20;
export const MIN_CONSISTENCY = 0.5;
const DAY_MIN = 1440;

/** { minutes, consistency, samples } or null if there's not enough data. */
export function usualTime(habit) {
  // Backfilled days only have a placeholder time, so they don't count.
  const backfilled = new Set(habit.backfilled ?? []);
  const recent = habit.completions.filter((c) => !backfilled.has(toDayKey(c))).slice(-MAX_SAMPLES);
  if (recent.length < MIN_SAMPLES) return null;

  let sin = 0;
  let cos = 0;
  for (const c of recent) {
    const angle = (minutesOfDay(c) / DAY_MIN) * 2 * Math.PI;
    sin += Math.sin(angle);
    cos += Math.cos(angle);
  }
  const consistency = Math.hypot(sin, cos) / recent.length; // 1 = same minute every time
  const angle = Math.atan2(sin, cos);
  const minutes = Math.round(((angle / (2 * Math.PI)) * DAY_MIN + DAY_MIN) % DAY_MIN) % DAY_MIN;
  return { minutes, consistency, samples: recent.length };
}

function mustDoToday(habit, now) {
  const freq = FREQUENCIES[habit.frequency];
  if (freq.period === 'day') return true;
  const needed = freq.target - countInWeek(habit, now);
  const daysLeft = 7 - ((now.getDay() + 6) % 7); // Mon → 7 … Sun → 1
  return needed > 0 && needed >= daysLeft;
}

/** { usualMinutes } when the habit is at risk right now, else null. */
export function atRisk(habit, now = new Date()) {
  if (completionOn(habit, now)) return null;
  const usual = usualTime(habit);
  if (!usual || usual.consistency < MIN_CONSISTENCY) return null;

  const deadline = usual.minutes + AT_RISK_BUFFER_MIN;
  if (deadline >= DAY_MIN) return null;
  if (minutesOfDay(now) < deadline) return null;
  if (!mustDoToday(habit, now)) return null;

  return { usualMinutes: usual.minutes };
}

/** Minutes since midnight → localized time string, e.g. "7:40 AM". */
export function formatMinutes(min) {
  const d = new Date();
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
