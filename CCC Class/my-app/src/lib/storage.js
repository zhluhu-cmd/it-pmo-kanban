import { STORAGE_KEY, SCHEMA_VERSION, FREQUENCIES } from './constants.js';

/*
 * Persisted shape (localStorage[STORAGE_KEY]):
 * {
 *   version: 1,
 *   habits: Habit[]
 * }
 *
 * Habit:
 * {
 *   id: string,              // crypto.randomUUID()
 *   name: string,
 *   frequency: 'daily' | 'three_per_week',
 *   createdAt: string,       // ISO timestamp
 *   completions: string[],   // ISO timestamps, exact moment ticked, sorted ascending,
 *                            // at most one per local calendar day
 * }
 *
 * Everything else (done today?, streaks, rates, heatmap, at-risk) is derived
 * from `completions` at render time and never stored.
 */

const emptyState = () => ({ version: SCHEMA_VERSION, habits: [] });

function isValidHabit(h) {
  return (
    h &&
    typeof h.id === 'string' &&
    typeof h.name === 'string' &&
    h.frequency in FREQUENCIES &&
    typeof h.createdAt === 'string' &&
    Array.isArray(h.completions) &&
    h.completions.every((c) => typeof c === 'string' && !Number.isNaN(Date.parse(c)))
  );
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    if (parsed?.version !== SCHEMA_VERSION || !Array.isArray(parsed.habits)) {
      return emptyState();
    }
    return { version: SCHEMA_VERSION, habits: parsed.habits.filter(isValidHabit) };
  } catch {
    // Corrupt JSON or storage blocked (e.g. private mode): start fresh.
    return emptyState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or storage unavailable: keep working in memory.
  }
}
