import { useId, useState } from 'react';
import { FREQUENCIES } from '../lib/constants.js';
import { completionOn, countInWeek, formatTime } from '../lib/habits.js';
import { habitStats } from '../lib/stats.js';
import { atRisk, formatMinutes } from '../lib/atRisk.js';
import { useHabits } from '../state/HabitsContext.jsx';
import HabitStats from './HabitStats.jsx';
import Heatmap from './Heatmap.jsx';
import RecentDays from './RecentDays.jsx';

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
      <path d="M5 10.5l3.2 3L15 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function HabitRow({ habit, now }) {
  const { toggleToday, deleteHabit } = useHabits();
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const stats = habitStats(habit, now);

  const freq = FREQUENCIES[habit.frequency];
  const doneAt = completionOn(habit, now);
  const done = Boolean(doneAt);
  const risk = atRisk(habit, now);

  let detail;
  if (freq.period === 'week') {
    const count = countInWeek(habit, now);
    detail = `${Math.min(count, freq.target)}/${freq.target} this week${count >= freq.target ? ' ✓' : ''}`;
  } else {
    detail = done ? `Done at ${formatTime(doneAt)}` : risk ? null : 'Not done yet today';
  }

  return (
    <li className="group rounded-xl border border-neutral-800 bg-neutral-900/60">
      <div className="flex items-center gap-3 px-4 py-3 sm:gap-4">
        <button
          type="button"
          onClick={() => toggleToday(habit.id)}
          aria-pressed={done}
          aria-label={`${done ? 'Untick' : 'Tick off'} ${habit.name} for today`}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 motion-reduce:transition-none ${
            done
              ? 'border-emerald-500 bg-emerald-500 text-neutral-950'
              : 'border-neutral-700 text-transparent hover:border-neutral-500 hover:text-neutral-600'
          }`}
        >
          <CheckIcon />
          {risk && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-neutral-900"
            />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${done ? 'text-neutral-400 line-through decoration-neutral-600' : ''}`}>
            {habit.name}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            <span>{freq.label}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            {detail && <span>{detail}</span>}
            {detail && risk && <span className="mx-1.5" aria-hidden="true">·</span>}
            {risk && (
              <span className="text-amber-300/90">
                Usually done by {formatMinutes(risk.usualMinutes)}
              </span>
            )}
            {stats.current > 0 && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-emerald-400/90">
                  {stats.current}-{freq.period} streak
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={`${open ? 'Hide' : 'Show'} stats for ${habit.name}`}
          className="shrink-0 rounded-md p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500/50"
        >
          <svg viewBox="0 0 20 20" fill="none" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true">
            <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {confirming ? (
          <div className="flex shrink-0 items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => deleteHabit(habit.id)}
              className="rounded-md px-2 py-1 text-rose-400 hover:bg-rose-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/50"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              autoFocus
              className="rounded-md px-2 py-1 text-neutral-400 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500/50"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${habit.name}`}
            className="shrink-0 rounded-md p-1.5 text-neutral-600 transition-opacity hover:bg-neutral-800 hover:text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500/50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {open && (
        <div id={detailsId} className="space-y-4 border-t border-neutral-800 px-4 py-4">
          <HabitStats habit={habit} stats={stats} />
          <RecentDays habit={habit} now={now} />
          <Heatmap habit={habit} now={now} stats={stats} />
        </div>
      )}
    </li>
  );
}
