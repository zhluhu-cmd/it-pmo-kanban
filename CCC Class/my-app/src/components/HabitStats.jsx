import { periodLabel } from '../lib/stats.js';
import { usualTime, formatMinutes, MIN_CONSISTENCY } from '../lib/atRisk.js';

function Stat({ label, value, unit }) {
  return (
    <div className="rounded-lg border border-neutral-800 px-3 py-2.5">
      <dt className="truncate text-[11px] uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-neutral-500">{unit}</span>}
      </dd>
    </div>
  );
}

export default function HabitStats({ habit, stats }) {
  const usual = usualTime(habit);
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Current" value={stats.current} unit={periodLabel(habit, stats.current)} />
        <Stat label="Longest" value={stats.longest} unit={periodLabel(habit, stats.longest)} />
        <Stat label="30d rate" value={stats.rate === null ? '–' : `${stats.rate}%`} />
      </dl>
      <p className="text-xs text-neutral-500">
        {!usual
          ? 'Tick it off a few more times to learn your usual time.'
          : usual.consistency < MIN_CONSISTENCY
            ? 'No regular time of day yet, so no “usually done by” reminders.'
            : `Usually done around ${formatMinutes(usual.minutes)}.`}
      </p>
    </div>
  );
}
