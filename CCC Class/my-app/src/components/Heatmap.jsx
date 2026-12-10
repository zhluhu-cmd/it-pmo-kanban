import { useLayoutEffect, useMemo, useRef } from 'react';
import { buildHeatmap } from '../lib/heatmap.js';
import { formatTime } from '../lib/habits.js';

// Sequential single-hue ramp; on a dark surface, more = brighter.
const LEVEL_CLASS = {
  '-1': 'bg-neutral-900',
  0: 'bg-neutral-800',
  1: 'bg-emerald-800',
  2: 'bg-emerald-600',
  3: 'bg-emerald-500',
  4: 'bg-emerald-300',
};

const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

function cellTitle(cell) {
  const date = cell.date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  if (cell.level === -1) return `${date}: before tracking started`;
  if (cell.level === 0) return `${date}: not done`;
  if (cell.backfilled) return `${date}: done (added later)`;
  return `${date}: done at ${formatTime(cell.time)}`;
}

export default function Heatmap({ habit, now, stats }) {
  const todayKey = now.toDateString();
  // Recompute when the habit's data or the calendar day changes, not every minute.
  const grid = useMemo(() => buildHeatmap(habit, now), [habit, todayKey]);
  const scroller = useRef(null);

  // On narrow screens the grid scrolls; start at the most recent week.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const monthLabels = grid.map((week, i) => {
    const first = week[0].date;
    const prev = grid[i - 1]?.[0].date;
    return !prev || prev.getMonth() !== first.getMonth()
      ? first.toLocaleDateString([], { month: 'short' })
      : '';
  });

  const done = grid.flat().filter((c) => c.level > 0).length;
  const summary = `Activity for the last ${grid.length} weeks: done on ${done} days. Current streak ${stats.current}, longest ${stats.longest}.`;

  return (
    <figure className="space-y-2">
      <figcaption className="text-xs text-neutral-500">
        Last 6 months
      </figcaption>

      <div role="img" aria-label={summary} className="flex gap-2">
        {/* Weekday labels stay fixed; only the weeks scroll on narrow screens. */}
        <div aria-hidden="true" className="grid shrink-0 grid-rows-7 gap-[3px] pt-5 text-[10px] leading-3 text-neutral-500">
          {WEEKDAY_LABELS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div ref={scroller} className="min-w-0 overflow-x-auto pb-1">
          <div aria-hidden="true" className="mb-1 grid grid-flow-col auto-cols-[12px] gap-[3px] text-[10px] leading-4 text-neutral-500">
            {monthLabels.map((m, i) => (
              <span key={i} className="whitespace-nowrap">{m}</span>
            ))}
          </div>
          <div className="grid grid-flow-col grid-rows-7 auto-cols-[12px] gap-[3px]">
            {grid.flat().map((cell) =>
              cell.level === null ? (
                <span key={cell.key} className="h-3 w-3" />
              ) : (
                <span
                  key={cell.key}
                  title={cellTitle(cell)}
                  className={`h-3 w-3 rounded-[3px] ${LEVEL_CLASS[cell.level]} ${
                    cell.date.toDateString() === todayKey ? 'ring-1 ring-neutral-400 ring-offset-1 ring-offset-neutral-950' : ''
                  }`}
                />
              )
            )}
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="flex items-center justify-end gap-1 text-[10px] text-neutral-500">
        <span className="mr-1">Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`h-2.5 w-2.5 rounded-[3px] ${LEVEL_CLASS[l]}`} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </figure>
  );
}
