import { STORAGE_KEY, SCHEMA_VERSION, FREQUENCIES } from './constants.js';

/*
 * Persisted shape (localStorage[STORAGE_KEY], and the backup file format):
 * {
 *   version: 2,
 *   habits: Habit[]
 * }
 *
 * Habit:
 * {
 *   id: string,              // crypto.randomUUID()
 *   name: string,
 *   frequency: 'daily' | 'three_per_week',
 *   createdAt: string,       // ISO timestamp
 *   completions: string[],   // ISO timestamps, sorted ascending, at most one per local day.
 *                            // Live ticks store the exact moment ticked.
 *   backfilled: string[],    // 'YYYY-MM-DD' days that were ticked later (their timestamp
 *                            // is local noon, a placeholder, so at-risk ignores them)
 * }
 *
 * Everything else (done today?, streaks, rates, heatmap, at-risk) is derived
 * at render time and never stored.
 *
 * History: v1 had no `backfilled`; it is migrated by adding an empty list.
 */

const emptyState = () => ({ version: SCHEMA_VERSION, habits: [] });
const isDateString = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));

function normalizeHabit(h) {
  if (
    !h ||
    typeof h.id !== 'string' ||
    typeof h.name !== 'string' ||
    !h.name.trim() ||
    !(h.frequency in FREQUENCIES) ||
    !isDateString(h.createdAt) ||
    !Array.isArray(h.completions) ||
    !h.completions.every(isDateString)
  ) {
    return null;
  }
  const backfilled = Array.isArray(h.backfilled)
    ? h.backfilled.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    : [];
  return {
    id: h.id,
    name: h.name.trim().slice(0, 60),
    frequency: h.frequency,
    createdAt: h.createdAt,
    completions: [...h.completions].sort(),
    backfilled,
  };
}

/**
 * Validate and migrate any saved or imported object.
 * Returns a current-version state, or null if it isn't habit data.
 */
export function parseState(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.habits)) return null;
  if (data.version !== 1 && data.version !== SCHEMA_VERSION) return null;
  const habits = data.habits.map(normalizeHabit).filter(Boolean);
  return { version: SCHEMA_VERSION, habits };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    return parseState(JSON.parse(raw)) ?? emptyState();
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
