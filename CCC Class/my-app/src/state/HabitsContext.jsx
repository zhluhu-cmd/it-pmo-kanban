import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { habitsReducer, ACTIONS } from './habitsReducer.js';
import { loadState, saveState } from '../lib/storage.js';

const HabitsContext = createContext(null);

export function HabitsProvider({ children }) {
  const [state, dispatch] = useReducer(habitsReducer, undefined, loadState);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const actions = useMemo(
    () => ({
      addHabit: (name, frequency) =>
        dispatch({
          type: ACTIONS.ADD_HABIT,
          payload: {
            id: crypto.randomUUID(),
            name: name.trim(),
            frequency,
            now: new Date().toISOString(),
          },
        }),
      deleteHabit: (id) => dispatch({ type: ACTIONS.DELETE_HABIT, payload: { id } }),
      toggleToday: (id) =>
        dispatch({
          type: ACTIONS.TOGGLE_TODAY,
          payload: { id, now: new Date().toISOString() },
        }),
      togglePastDay: (id, dayKey) =>
        dispatch({ type: ACTIONS.TOGGLE_PAST_DAY, payload: { id, dayKey } }),
      replaceAll: (state) => dispatch({ type: ACTIONS.REPLACE_ALL, payload: { state } }),
    }),
    []
  );

  return (
    <HabitsContext.Provider value={{ habits: state.habits, ...actions }}>
      {children}
    </HabitsContext.Provider>
  );
}

export function useHabits() {
  const ctx = useContext(HabitsContext);
  if (!ctx) throw new Error('useHabits must be used inside <HabitsProvider>');
  return ctx;
}
