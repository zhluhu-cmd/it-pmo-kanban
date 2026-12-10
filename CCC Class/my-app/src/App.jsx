import { useHabits } from './state/HabitsContext.jsx';
import { useNow } from './hooks/useNow.js';
import { completionOn } from './lib/habits.js';
import HabitForm from './components/HabitForm.jsx';
import HabitList from './components/HabitList.jsx';

export default function App() {
  const { habits } = useHabits();
  const now = useNow();

  const doneToday = habits.filter((h) => completionOn(h, now)).length;
  const dateLabel = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-14">
      <header className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Habits</h1>
          <p className="mt-1 text-sm text-neutral-500">{dateLabel}</p>
        </div>
        {habits.length > 0 && (
          <p className="text-sm tabular-nums text-neutral-400">
            <span className="text-neutral-100">{doneToday}</span>/{habits.length} today
          </p>
        )}
      </header>

      <section aria-label="Add a habit" className="mb-6">
        <HabitForm />
      </section>

      <section aria-label="Today's habits">
        <HabitList habits={habits} now={now} />
      </section>
    </main>
  );
}
