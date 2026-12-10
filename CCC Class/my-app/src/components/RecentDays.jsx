import { addDays, toDayKey } from '../lib/dates.js';
import { useHabits } from '../state/HabitsContext.jsx';

const DAYS = 7;

/** Tick or untick any of the last 7 days, e.g. when you forgot to log one. */
export default function RecentDays({ habit, now }) {
  const { toggleToday, togglePastDay } = useHabits();
  const done = new Set(habit.completions.map((c) => toDayKey(c)));
  const todayKey = toDayKey(now);

  const days = Array.from({ length: DAYS }, (_, i) => addDays(now, i - (DAYS - 1)));

  return (
    <div>
      <p id={`recent-${habit.id}`} className="mb-2 text-xs text-neutral-500">
        Last 7 days <span className="text-neutral-600">· tap a day to fix a missed tick</span>
      </p>
      <div role="group" aria-labelledby={`recent-${habit.id}`} className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const key = toDayKey(d);
          const isToday = key === todayKey;
          const isDone = done.has(key);
          const long = d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isDone}
              aria-label={`${isToday ? 'Today, ' : ''}${long}: ${isDone ? 'done' : 'not done'}`}
              onClick={() => (isToday ? toggleToday(habit.id) : togglePastDay(habit.id, key))}
              className={`flex flex-col items-center rounded-lg border py-1.5 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 motion-reduce:transition-none ${
                isDone
                  ? 'border-emerald-600 bg-emerald-600/20 text-emerald-200'
                  : 'border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300'
              }`}
            >
              <span className="text-[10px] uppercase tracking-wide">
                {isToday ? 'Today' : d.toLocaleDateString([], { weekday: 'short' })}
              </span>
              <span className="mt-0.5 font-medium tabular-nums">{d.getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
