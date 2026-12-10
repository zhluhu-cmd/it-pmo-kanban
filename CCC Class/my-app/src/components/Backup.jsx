import { useRef, useState } from 'react';
import { parseState } from '../lib/storage.js';
import { toDayKey } from '../lib/dates.js';
import { SCHEMA_VERSION } from '../lib/constants.js';
import { useHabits } from '../state/HabitsContext.jsx';

const plural = (n) => `${n} habit${n === 1 ? '' : 's'}`;

/** Export all data to a JSON file, or restore from one (with an inline confirm). */
export default function Backup() {
  const { habits, replaceAll } = useHabits();
  const fileInput = useRef(null);
  const [pending, setPending] = useState(null); // parsed state awaiting confirmation
  const [message, setMessage] = useState(null); // { tone: 'ok' | 'error', text }

  function exportData() {
    const json = JSON.stringify({ version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), habits }, null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `habits-backup-${toDayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ tone: 'ok', text: `Exported ${plural(habits.length)}.` });
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setPending(null);
    try {
      const parsed = parseState(JSON.parse(await file.text()));
      if (!parsed) throw new Error('not habit data');
      setPending(parsed);
      setMessage(null);
    } catch {
      setMessage({ tone: 'error', text: 'That file isn’t a habit backup.' });
    }
  }

  function confirmImport() {
    replaceAll(pending);
    setMessage({ tone: 'ok', text: `Restored ${plural(pending.habits.length)}.` });
    setPending(null);
  }

  const linkBtn =
    'rounded-md px-2 py-1 hover:bg-neutral-900 hover:text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500/50';

  return (
    <div className="space-y-2 text-xs text-neutral-500">
      <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1">
        <span>Saved in this browser only.</span>
        <button type="button" onClick={exportData} disabled={habits.length === 0} className={`${linkBtn} disabled:opacity-40 disabled:hover:bg-transparent`}>
          Export backup
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={() => fileInput.current?.click()} className={linkBtn}>
          Restore from file
        </button>
        <input ref={fileInput} type="file" accept="application/json,.json" onChange={handleFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
      </div>

      {pending && (
        <div role="alert" className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-2 rounded-lg border border-neutral-800 px-3 py-2 text-neutral-300">
          <span>
            Replace {habits.length ? `your ${plural(habits.length)}` : 'current data'} with {plural(pending.habits.length)} from the backup?
          </span>
          <button type="button" onClick={confirmImport} autoFocus className="rounded-md bg-neutral-100 px-2.5 py-1 font-medium text-neutral-900 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60">
            Replace
          </button>
          <button type="button" onClick={() => setPending(null)} className={linkBtn}>
            Cancel
          </button>
        </div>
      )}

      <p aria-live="polite" className={`text-center ${message?.tone === 'error' ? 'text-rose-400' : 'text-neutral-400'}`}>
        {message?.text}
      </p>
    </div>
  );
}
