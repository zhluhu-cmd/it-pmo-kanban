import { useState } from 'react';
import { FREQUENCY, FREQUENCIES } from '../lib/constants.js';
import { useHabits } from '../state/HabitsContext.jsx';

const MAX_NAME = 60;

export default function HabitForm() {
  const { habits, addHabit } = useHabits();
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState(FREQUENCY.DAILY);
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('Give your habit a name.');
    if (habits.some((h) => h.name.toLowerCase() === trimmed.toLowerCase())) {
      return setError('You already track a habit with that name.');
    }
    addHabit(trimmed, frequency);
    setName('');
    setError('');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="habit-name">Habit name</label>
        <input
          id="habit-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          maxLength={MAX_NAME}
          placeholder="New habit, e.g. Read 20 pages"
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'habit-error' : undefined}
          className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />

        <div className="flex gap-3">
          <fieldset className="flex flex-1 rounded-lg border border-neutral-800 bg-neutral-900 p-1 sm:flex-none">
            <legend className="sr-only">Frequency</legend>
            {Object.entries(FREQUENCIES).map(([value, { label }]) => (
              <label key={value} className="flex-1 sm:flex-none">
                <input
                  type="radio"
                  name="frequency"
                  value={value}
                  checked={frequency === value}
                  onChange={() => setFrequency(value)}
                  className="peer sr-only"
                />
                <span className="block cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-center text-sm text-neutral-400 transition-colors peer-checked:bg-neutral-800 peer-checked:text-neutral-100 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40">
                  {label}
                </span>
              </label>
            ))}
          </fieldset>

          <button
            type="submit"
            className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 transition-colors hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            Add
          </button>
        </div>
      </div>

      {error && (
        <p id="habit-error" role="alert" className="text-sm text-rose-400">
          {error}
        </p>
      )}
    </form>
  );
}
