import { toDayKey } from '../lib/dates.js';

export const ACTIONS = Object.freeze({
  ADD_HABIT: 'ADD_HABIT',
  DELETE_HABIT: 'DELETE_HABIT',
  TOGGLE_TODAY: 'TOGGLE_TODAY',
});

export function habitsReducer(state, action) {
  switch (action.type) {
    case ACTIONS.ADD_HABIT: {
      const { id, name, frequency, now } = action.payload;
      const habit = { id, name, frequency, createdAt: now, completions: [] };
      return { ...state, habits: [...state.habits, habit] };
    }

    case ACTIONS.DELETE_HABIT:
      return { ...state, habits: state.habits.filter((h) => h.id !== action.payload.id) };

    // Tick: record the exact timestamp. Untick: remove today's entry.
    case ACTIONS.TOGGLE_TODAY: {
      const { id, now } = action.payload;
      const today = toDayKey(now);
      return {
        ...state,
        habits: state.habits.map((h) => {
          if (h.id !== id) return h;
          const doneToday = h.completions.some((c) => toDayKey(c) === today);
          const completions = doneToday
            ? h.completions.filter((c) => toDayKey(c) !== today)
            : [...h.completions, now].sort();
          return { ...h, completions };
        }),
      };
    }

    default:
      return state;
  }
}
