import { toDayKey, fromDayKey } from '../lib/dates.js';

export const ACTIONS = Object.freeze({
  ADD_HABIT: 'ADD_HABIT',
  DELETE_HABIT: 'DELETE_HABIT',
  TOGGLE_TODAY: 'TOGGLE_TODAY',
  TOGGLE_PAST_DAY: 'TOGGLE_PAST_DAY',
  REPLACE_ALL: 'REPLACE_ALL',
});

function updateHabit(state, id, fn) {
  return { ...state, habits: state.habits.map((h) => (h.id === id ? fn(h) : h)) };
}

function removeDay(h, dayKey) {
  return {
    ...h,
    completions: h.completions.filter((c) => toDayKey(c) !== dayKey),
    backfilled: h.backfilled.filter((d) => d !== dayKey),
  };
}

export function habitsReducer(state, action) {
  switch (action.type) {
    case ACTIONS.ADD_HABIT: {
      const { id, name, frequency, now } = action.payload;
      const habit = { id, name, frequency, createdAt: now, completions: [], backfilled: [] };
      return { ...state, habits: [...state.habits, habit] };
    }

    case ACTIONS.DELETE_HABIT:
      return { ...state, habits: state.habits.filter((h) => h.id !== action.payload.id) };

    // Tick: record the exact timestamp. Untick: remove today's entry.
    case ACTIONS.TOGGLE_TODAY: {
      const { id, now } = action.payload;
      const today = toDayKey(now);
      return updateHabit(state, id, (h) =>
        h.completions.some((c) => toDayKey(c) === today)
          ? removeDay(h, today)
          : { ...h, completions: [...h.completions, now].sort() }
      );
    }

    // Fix a missed (or wrongly ticked) earlier day. Backfilled ticks get a local-noon
    // placeholder time and are listed in `backfilled` so at-risk ignores their time.
    case ACTIONS.TOGGLE_PAST_DAY: {
      const { id, dayKey } = action.payload;
      return updateHabit(state, id, (h) => {
        if (h.completions.some((c) => toDayKey(c) === dayKey)) return removeDay(h, dayKey);
        const noon = fromDayKey(dayKey);
        noon.setHours(12);
        const createdAt =
          dayKey < toDayKey(h.createdAt) ? fromDayKey(dayKey).toISOString() : h.createdAt;
        return {
          ...h,
          createdAt,
          completions: [...h.completions, noon.toISOString()].sort(),
          backfilled: [...h.backfilled, dayKey],
        };
      });
    }

    case ACTIONS.REPLACE_ALL:
      return action.payload.state;

    default:
      return state;
  }
}
