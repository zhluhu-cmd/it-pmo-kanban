import HabitRow from './HabitRow.jsx';

export default function HabitList({ habits, now }) {
  if (habits.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-800 px-6 py-12 text-center">
        <p className="text-sm text-neutral-400">No habits yet.</p>
        <p className="mt-1 text-xs text-neutral-600">Add one above to start tracking.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {habits.map((h) => (
        <HabitRow key={h.id} habit={h} now={now} />
      ))}
    </ul>
  );
}
