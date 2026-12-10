# SPEC: My To-Do, 5 new features

Target file: `CCC Class/Todo/todo.html`. It stays one file, vanilla HTML/CSS/JS, and must work over file://. All existing conventions still apply: one-way flow (action → `saveTasks()` → `render()`), delegated events on `#board`, `escapeHtml()` on every piece of user text, no `alert`/`confirm`/`prompt`, colours only through CSS variables that have both light and dark values, keyboard access with visible focus, and a working layout at 480px.

Reference date for every test below: **today = "2026-12-10" (Thursday)**. Dec 2026 runs Sun 6 … Sat 12, Sun 13 … Sat 19. 1 Jan 2027 is a Fri, 10 Jan 2027 a Sun, 9 Dec 2027 a Thu, 5 Sep 2027 a Sun.

Build split: **Coder A** = §0, §1, §2, §3 (data model, backup/restore, repeating tasks). **Coder B** = §4, §5 (quick add, smart views, search). **Coder C** = §6 (shortcuts) plus integration and polish.

---

## 0. Structure rule for testability (Coder A does this first)

At the top of the main `<script>`, before `const state`, add a block between these two exact marker comments:

```
// ---------- PURE FUNCTIONS (no DOM) BEGIN ----------
...
// ---------- PURE FUNCTIONS (no DOM) END ----------
```

Everything in this block must be top-level `const` or `function` declarations. Nothing in it may refer to `document`, `window`, `localStorage`, `state`, `els` or `Date.now()`, with two exceptions: `todayStr()` and `newId()` may use `Date`. The test agent will cut out the text between the markers and evaluate it in Node `vm`. Move these existing items into the block: `STATUSES`, `PRIORITIES`, `STATUS_IDS`, `PRIORITY_IDS`, `DEFAULT_PRIORITY`, `escapeHtml`, `validDate`, `todayStr`, `isOverdue`, `newId`, `optionsHtml`, `byPriority`. Every new pure function listed below also goes in the block.

`isOverdue` becomes `isOverdue(t, today = todayStr())`. Existing callers keep working.

---

## 1. Data model (Coder A)

A task is `{ id, title, status, priority, due, repeat }`.

| field | values | notes |
|---|---|---|
| id | non-empty string | unique |
| title | string, trimmed, 1–200 chars | |
| status | `todo` / `doing` / `done` | |
| priority | `high` / `medium` / `low` | default `medium` |
| due | `"YYYY-MM-DD"` or `""` | must be a real calendar date |
| repeat | `""` / `daily` / `weekdays` / `weekly` / `monthly` | **new**. A `done` task always has `""` |

Constants (in the pure block):
```js
const REPEATS = [
  { id: "", label: "No repeat" }, { id: "daily", label: "Daily" },
  { id: "weekdays", label: "Weekdays" }, { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" }
];
const REPEAT_IDS = REPEATS.map(r => r.id);
const BACKUP_APP = "my-todo";
const BACKUP_VERSION = 1;
const MAX_TITLE = 200;
```

### Pure date helpers (A)
All of these work on `"YYYY-MM-DD"` strings and use `Date.UTC` internally, so timezone and DST cannot shift a day.
- `validDate(value)` → the value if it matches `^\d{4}-\d{2}-\d{2}$` **and** is a real date (round-trips through `Date.UTC`), otherwise `""`. "2026-02-30" → "", "2026-13-01" → "".
- `addDays(dateStr, n)` → string.
- `addMonths(dateStr, n)` → string. The day is clamped to the end of the target month: addMonths("2027-01-31",1) = "2027-02-28"; addMonths("2028-01-31",1) = "2028-02-29".
- `dayOfWeek(dateStr)` → 0=Sun … 6=Sat.
- `formatDue(dateStr, today)` → "Fri 11 Dec". If the year differs from today's year, the year is appended: "Fri 1 Jan 2027". Use fixed English name arrays, not `toLocaleDateString`.

### `normalizeTasks(data)` → `{ tasks, skipped }` (A, pure)
- If `data` is not an array, return `{tasks: [], skipped: 0}`.
- Each entry is kept only if it is an object, `id` is a non-empty string, and `title` is a string that is non-empty after `trim()`. Otherwise `skipped++`.
- If an `id` has already been seen, drop the entry and `skipped++` (first one wins).
- The output object has exactly these fields. Unknown fields are dropped.
  - `title`: trimmed, then `.slice(0, MAX_TITLE)`
  - `status`: valid value or `"todo"`
  - `priority`: valid value or `"medium"`
  - `due`: `validDate(t.due)`
  - `repeat`: `REPEAT_IDS.includes(t.repeat) ? t.repeat : ""`, forced to `""` when status is `done`
- `loadTasks()` becomes `try { return normalizeTasks(JSON.parse(localStorage.getItem(STORAGE_KEY))).tasks } catch { return [] }`. Old data without `repeat` loads with `repeat: ""`.

### State
```js
const state = {
  tasks: loadTasks(),
  filter: "all",      // all|todo|doing|done|today|upcoming|overdue   (B extends)
  query: "",          // search text (B)
  editingId: null,
  restore: null       // null | {kind:"confirm", ...} | {kind:"error", message}   (A)
};
let helpOpen = false; // (C)
```

### Generalised undo (A)
Replace `lastDeleted` with `let pendingUndo = null; // function or null`.
- `showUndo(message, undoFn)`: sets the text, stores `undoFn`, shows the bar, and starts a 6000 ms timer that clears `pendingUndo` and hides the bar. Any new undoable action replaces the previous one.
- `undoLast()`: run `pendingUndo` if set, clear it, `hideUndo()`. The undo function itself does `saveTasks()`, `render()` and sets focus.
- `deleteTask` uses it. The message stays "Deleted “…”" (truncated at 40 chars as now). The undo function re-inserts the task at its old index and focuses its `.status`.
- `#undo-btn` → `undoLast`.

---

## 2. Feature 1: Backup and restore (Coder A)

### Markup
The final toolbar markup is shown here. A creates `.toolbar-actions` and puts the three action buttons in it; B adds the search box and moves `#filters`; C adds the Shortcuts button.
```html
<div class="toolbar">
  <div class="search-wrap">                                   <!-- B -->
    <label for="search" class="sr-only">Search tasks</label>
    <input id="search" type="search" placeholder="Search tasks" maxlength="200" autocomplete="off">
  </div>
  <div class="toolbar-actions">
    <button type="button" id="export-btn" class="btn-secondary">&#8681; Export to text</button>
    <button type="button" id="backup-btn" class="btn-secondary" title="Download all tasks as a backup file">Backup</button>
    <button type="button" id="restore-btn" class="btn-secondary" title="Load tasks from a backup file">Restore…</button>
    <button type="button" id="help-btn" class="btn-secondary" aria-expanded="false" aria-controls="help-panel">Shortcuts <kbd>?</kbd></button>  <!-- C -->
    <input type="file" id="restore-file" accept=".json,application/json" hidden>
  </div>
</div>
<div id="filters" role="group" aria-label="Show"></div>        <!-- B moves it here -->
<section id="restore-panel" class="panel" aria-labelledby="restore-title" hidden></section>   <!-- A -->
<section id="help-panel" ...></section>                        <!-- C -->
<div id="board">…</div>
```
Until B lands, A may leave `#filters` where it is.

### Pure functions (A)
- `buildBackup(tasks, exportedAtIso)` → `{ app: "my-todo", version: 1, exportedAt: exportedAtIso, tasks: <copy of tasks with exactly the 6 fields> }`.
- `parseBackup(text)` → `{ ok: true, tasks, skipped, exportedAt }` or `{ ok: false, error }`.
  1. If `JSON.parse` throws: error `"This file isn't valid JSON."`
  2. If the result is an array, treat it as a legacy/raw dump and use it as the tasks, with `exportedAt: ""`.
  3. If it is an object with `app === "my-todo"` and `Array.isArray(tasks)`: if `typeof version !== "number"` or `version > BACKUP_VERSION`, error `"This backup was made by a newer version of the app."` (a missing or non-number version counts the same). Otherwise use `tasks`. `exportedAt` = the first 10 chars if `validDate` passes on them, otherwise `""`.
  4. Anything else: error `"This doesn't look like a My To-Do backup file."`
  5. Run `normalizeTasks` and return its `tasks` and `skipped`. Zero tasks is still `ok`.
- `mergeTasks(local, incoming)` → `{ tasks, added, updated, unchanged, kept }`. **Merge semantics, by id, file wins:**
  - An incoming task whose id is not in local is **added**. All added tasks go at the front, in file order.
  - An incoming task whose id is in local replaces the local one **in place**. It counts as `updated` if any of title/status/priority/due/repeat differ, otherwise `unchanged`.
  - A local task whose id is not in the file stays where it is and counts as `kept`.

### Actions and UI flow (A)
- `downloadFile(filename, text, mime)` is a helper pulled out of `exportText` (Blob → anchor → click → revoke). `exportText` uses it.
- `backupTasks()`: `downloadFile("todo-backup-" + todayStr() + ".json", JSON.stringify(buildBackup(state.tasks, new Date().toISOString()), null, 2), "application/json")`.
- Clicking `#restore-btn` calls `els.restoreFile.click()`.
- On `#restore-file` `change`: take `files[0]`, and always reset `value = ""` so the same file can be picked again.
  - If `size > 5_000_000`: `state.restore = {kind:"error", message:"That file is too large to be a backup (over 5 MB)."}`.
  - Otherwise `file.text()` → `parseBackup`. On error, set the error state. On success:
    `state.restore = {kind:"confirm", fileName, tasks, skipped, exportedAt, merge: mergeTasks(state.tasks, tasks)}`.
  - Then `render()` and focus `#restore-title`.
- `renderRestore()` is called from `render()`. When `state.restore` is null the panel is `hidden` and empty. Otherwise it fills the panel with innerHTML, escaping the file name:
  - Confirm:
    ```html
    <h2 id="restore-title" class="panel-title" tabindex="-1">Restore from backup</h2>
    <p>“{fileName}” has {N} task(s){exportedAt ? " (backed up {exportedAt})" : ""}.{skipped ? " {skipped} invalid entr(y|ies) will be skipped." : ""}</p>
    <ul>
      <li><strong>Replace all:</strong> your {L} current task(s) are replaced by the {N} from the file.</li>
      <li><strong>Merge:</strong> adds {added} new, updates {updated}, {unchanged} unchanged; your other {kept} task(s) stay.</li>
    </ul>
    <div class="panel-actions">
      <button type="button" class="btn-primary" data-restore="replace">Replace all</button>
      <button type="button" class="btn-secondary" data-restore="merge">Merge</button>
      <button type="button" class="btn-secondary" data-restore="cancel">Cancel</button>
    </div>
    ```
    If N = 0, add the line "Replace all will remove all your current tasks."
  - Error (class `panel panel-error`):
    ```html
    <h2 id="restore-title" class="panel-title" tabindex="-1">Couldn't restore</h2>
    <p role="alert">{message}</p>
    <div class="panel-actions"><button type="button" class="btn-secondary" data-restore="cancel">Dismiss</button></div>
    ```
- A delegated click on `#restore-panel` dispatches on `data-restore` to `applyRestore("replace" | "merge")` or `cancelRestore()`.
- `applyRestore(mode)`:
  1. Snapshot `prev = state.tasks.map(t => ({...t}))`.
  2. Set `state.tasks` = `restore.tasks` (replace) or `restore.merge.tasks` (merge).
  3. Reset the view: `state.filter="all"`, `state.query=""`, `els.search.value=""` (if present), `state.editingId=null`, `state.restore=null`.
  4. `saveTasks(); render();`
  5. `showUndo(mode==="replace" ? "Restored {N} tasks." : "Merged: {added} added, {updated} updated.", () => { state.tasks = prev; saveTasks(); render(); els.restoreBtn.focus(); })`
  6. Focus `#restore-btn`.

  Nothing changes before Replace or Merge is clicked.
- `cancelRestore()`: `state.restore = null; render(); els.restoreBtn.focus();`
- Esc while focus is inside `#restore-panel` acts as Cancel. C wires this in the global key handler.

### CSS (A). No new colour variables.
- `.panel`: `background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;`
- `.panel-error`: `border-color: var(--high-border); background: var(--high-bg);` and `.panel-error p { color: var(--danger) }`.
- `.panel-title`: `margin: 0 0 8px; font-size: 1rem;`
- `.panel-actions`: `display: flex; flex-wrap: wrap; gap: 8px;`
- `.toolbar-actions`: `display: flex; flex-wrap: wrap; gap: 8px;`

---

## 3. Feature 5: Repeating tasks (Coder A)

### Pure functions
- `stepDate(dateStr, repeat, k)` returns the k-th step from `dateStr`:
  - daily: `addDays(d, k)`
  - weekly: `addDays(d, 7k)`
  - monthly: `addMonths(d, k)`, always computed from the original date so it does not drift within one call
  - weekdays: move forward one day at a time k times, skipping Sat and Sun
- `nextDueDate(due, repeat, today)`: `base = due || today`. For k = 1, 2, …, return the first `stepDate(base, repeat, k)` that is **> today**. The next occurrence is therefore always in the future and never already overdue. If `repeat === ""` it returns `""`.
- `firstDue(repeat, today)`: `""` for no repeat; `today` for daily/weekly/monthly; for weekdays, `today` if Mon–Fri, otherwise the next Monday.
- `spawnNext(task, today, id)` → `{ id, title: task.title, status: "todo", priority: task.priority, due: nextDueDate(task.due, task.repeat, today), repeat: task.repeat }`.

Known, accepted limitation: monthly from the 31st clamps (31 Jan → 28 Feb), and the following completion continues from the 28th. No anchor day is stored.

### Actions
- `addTask(title, priority, due, repeat = "")` stores a validated `repeat`.
- `setRepeat(id, repeat)`: validate, set, save, render, `focusInTask(id, ".repeat")`. It does not change `due`.
- `setStatus(id, status)`: when the task moves from not-done to `done` **and** `task.repeat !== ""`:
  ```
  prevStatus = task.status; prevRepeat = task.repeat;
  next = spawnNext(task, todayStr(), newId());
  task.status = "done"; task.repeat = "";          // completed copy keeps no repeat
  state.tasks.unshift(next);
  save; render; focusInTask(id, ".status");
  showUndo("Completed “{short title}”. Next due " + formatDue(next.due, todayStr()) + ".", () => {
    remove task with id next.id if present; const t = findTask(id);
    if (t) { t.status = prevStatus; t.repeat = prevRepeat; }
    save; render; focusInTask(id, ".status");
  });
  ```
  **Duplicate prevention:** the completed task has `repeat: ""`, so Done → To Do → Done never spawns a second task. Only Undo puts the repeat back, and Undo removes the spawned task at the same time. The other status changes (todo ↔ doing, done → todo) never spawn.
- In any other case `setStatus` behaves as it does today.

### UI
- In `renderTask`, place `<select class="repeat" aria-label="Repeat for {title}">{optionsHtml(REPEATS, t.repeat)}</select>` straight after the `.due` input. **Do not render it for done tasks.**
- When `t.repeat` is set, put an indicator in the title span after the star: `<span class="repeat-icon" role="img" aria-label="Repeats {label lowercased}">&#8635;</span>`.
- The `#board` change handler gets a new case: `.repeat` → `setRepeat`.
- CSS: `.repeat-icon { color: var(--med); margin-right: 4px; }`. Use `--med`, not `--accent`, because `--accent` has no dark value and #2563eb on #1f2937 is only about 2.9:1. `.repeat` gets the same styling as `.priority` (neutral border/card).
- `exportText`: add a part `"Repeat: " + label` only when repeat is set.
- The backup format includes `repeat` automatically through `buildBackup`.

---

## 4. Feature 2: Natural-language quick add (Coder B)

### `parseQuickAdd(text, today)` → `{ title, due, priority, repeat }` (pure)
In the result, `""` means "not specified". `priority` is `""`/`high`/`medium`/`low`; `repeat` is `""` or one of the repeat ids.

**Position rule.** Priority tokens (`!…`) are recognised **anywhere** because they cannot be mistaken for ordinary words. Date and repeat tokens are recognised **only in a trailing run at the end** of the text. This keeps "Monday meeting notes" and "Daily standup" as plain titles, while "Call vendor fri" still parses. The live preview shows exactly what was picked up.

Algorithm:
1. `words = text.trim().split(/\s+/)`, with empty input giving `[]`. All matching is case-insensitive. Words that remain keep their original case. The title is the remaining words joined with single spaces, so runs of whitespace collapse even when no token is found.
2. **Priority pass:** remove every word matching `^!(high|h|medium|med|m|low|l)$`i. The last one wins: h/high → high, m/med/medium → medium, l/low → low.
3. **Trailing pass:** repeatedly try to match a token at the end of the remaining words, trying a 2-word match before a 1-word match. Track `dateSet` and `repeatSet`. If a match needs a slot that is already filled, or nothing matches, stop.
   - Date, 1 word: `today`; `tomorrow`|`tmr`|`tmrw`; a weekday (`mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday`); `D/M`; `D/M/YYYY`.
   - Date, 2 words: `next week`; `next <weekday>`; `<D> <month>`; `<month> <D>`. D may carry `st|nd|rd|th`. Month is a 3-letter or full name, plus `sept`.
   - Repeat, 1 word: `daily`; `weekly`; `monthly`; `weekdays`.
   - Repeat, 2 words: `every day`; `every week`; `every month`; `every weekday`. `every <weekday>` fills **both** slots (repeat weekly, due = that weekday) and is allowed only if both are empty.
   - After a date token is consumed, if the word just before it is `on`, `by` or `due`, consume that word too, once.
4. **Date meanings:**
   - today → today; tomorrow → +1.
   - A weekday, or `next <weekday>`, is the **next occurrence strictly after today** (1–7 days ahead). Today's weekday name means +7, because `today` already covers today.
   - `next week` is **Monday of next week** (1–7 days ahead; on a Monday it means +7).
   - `D/M` is **day/month** (Singapore convention). D/M without a year uses this year if that date is a real date and ≥ today, otherwise next year. If the resulting date is not real (31/4, 31 feb, 29/2 when the chosen year is not a leap year), it is **not a token** and stays in the title.
   - `D/M/YYYY` is used exactly as written, even in the past. It must be a real date.
   - Numbers have 1–2 digits for D/M and 4 digits for the year.
5. **Tidy-up:** if any token was removed, strip trailing `, ; : - –` and whitespace from the title.
6. **Empty-title rule:** if the title is empty after stripping, return `{ title: <original text, trimmed and whitespace-collapsed>, due: "", priority: "", repeat: "" }`. Nothing is parsed in that case.
7. Punctuation glued to a token stops it from matching: `fri.` is not a token. There is no escape syntax. To keep a trailing date word in the title, the user edits the title after adding, because title edits are never parsed.

### `describeQuickAdd(parsed, today)` → string (pure)
- Returns `""` if no field other than the title was parsed.
- Otherwise the parts are joined with `" · "`:
  - `Will add “{title}”`
  - `due {formatDue(due, today)}`
  - `{High|Medium|Low} priority`
  - `repeats daily` / `repeats on weekdays` / `repeats weekly` / `repeats monthly`
- Example: `Will add “Call vendor” · due Fri 11 Dec · High priority`.

### Precedence with form controls
**Typed tokens win. The form controls fill in only what was not typed.** On submit:
```js
const today = todayStr();
const p = parseQuickAdd(els.input.value, today);
if (!p.title) { els.input.focus(); return; }
const priority = p.priority || els.newPriority.value;
const due = p.due || els.newDue.value || firstDue(p.repeat, today);
addTask(p.title, priority, due, p.repeat);
```
After submit: clear the input, `#new-due` and the preview. Keep the priority select's value, as now. Focus `#new-task`.

### UI
- Placeholder: `What do you need to do? e.g. Call vendor fri !high`.
- Last child of `#add-form`: `<p id="quick-preview" class="quick-preview" aria-live="polite"></p>`. CSS: `flex-basis: 100%; margin: 0; font-size: 0.9rem; color: var(--text);`. It is never `display:none`; when empty it simply has no height.
- `#new-task` gets `aria-describedby="quick-preview"`.
- On `input` of `#new-task`, set the preview text to `describeQuickAdd(parseQuickAdd(value, todayStr()), todayStr())`. Use textContent, and write only when the string has changed.

---

## 5. Feature 3: Smart views and search (Coder B)

**Decision: one filter group and one `state.filter`.** The values are `all | todo | doing | done | today | upcoming | overdue`. Button order: All, To Do, In Progress, Done, then a divider `<span class="filter-sep" aria-hidden="true"></span>` (1px × 1.5em, `background: var(--border)`), then Today, Upcoming, Overdue. Each button keeps `aria-pressed` and gets a `.count`.

### Definitions (pure, in the block)
- `isPastDue(t, today)`: `t.status !== "done" && t.due !== "" && t.due < today`.
- `matchesFilter(t, filter, today)`:
  - all: true
  - todo / doing / done: status equals the filter
  - today: `isOverdue(t, today)`, meaning not done and due ≤ today, which covers due today or overdue
  - upcoming: not done and `today < due <= addDays(today, 7)`
  - overdue: `isPastDue(t, today)`, strictly before today

  Why: the app's `isOverdue` already includes today, which would make Today and Overdue the same set. The **Overdue view** is therefore strictly past dates, a subset of Today. The red styling keeps the `isOverdue` meaning.
- `matchesQuery(t, query)`: `query.trim() === ""` or `t.title.toLowerCase().includes(query.trim().toLowerCase())`.
- `filterCounts(tasks, query, today)` → `{all, todo, doing, done, today, upcoming, overdue}`. **Counts take the search query into account**, so they show matches per view.
- `byDueThenPriority(a, b)`: compare due as strings, empty due last, then `byPriority`.
- `pageTitle(n)`: `n > 0 ? "(" + n + ") My To-Do" : "My To-Do"`.

### render() changes
- `visible = state.tasks.filter(t => matchesFilter(t, f, today) && matchesQuery(t, state.query))`.
- `open` = the non-done entries of `visible`. Sort with `byDueThenPriority` for today/upcoming/overdue, otherwise with `byPriority`. `done` = the done entries of `visible`.
- `showOpen = f !== "done"`; `showDone = f === "done" || (f === "all" && done.length > 0)`.
- **Clear the innerHTML of the list in any hidden section.** This fixes stale DOM, which J/K would otherwise walk.
- Open section heading: "Today", "Upcoming" or "Overdue" in those views, otherwise "Open".
- Empty messages, checked in this order and escaped:
  1. tasks.length === 0 → "No tasks yet. Add one above."
  2. query is non-empty → `No tasks match “{query}”.`
  3. all → "Nothing open. Nice work!"
  4. todo/doing → "No tasks with this status."
  5. today → "Nothing due today or overdue."
  6. upcoming → "Nothing due in the next 7 days."
  7. overdue → "Nothing overdue."
  8. done list → "No completed tasks yet."
- `document.title = pageTitle(state.tasks.filter(t => isOverdue(t, today)).length)`. This ignores search and filter and equals the number of red tasks.

### Search
- `#search` `input` event: `state.query = value; render();`. Do not steal focus; the search input is outside `#board`, so it is unaffected.
- Esc in `#search`: if it has a value, clear it, set `state.query = ""`, `render()`, and `preventDefault`.
- The query is not persisted.

### Interaction with add
In `addTask`, after creating the task and before `render()`: `if (!matchesFilter(task, state.filter, today) || !matchesQuery(task, state.query)) { state.filter = "all"; state.query = ""; els.search.value = ""; }`. This replaces the old `state.filter !== "all" && …` line.

### CSS
- `#search`: same look as `#new-task` with padding `6px 10px`, `width: 100%`. `.search-wrap { flex: 1 1 200px; }`.
- At ≤480px, `.search-wrap` gets `flex-basis: 100%`.
- No new colours.

---

## 6. Feature 4: Keyboard shortcuts (Coder C)

### Task focusability
**Every `<li class="task">` gets `tabindex="-1"`.** That means no extra Tab stops, since the controls inside are already tabbable, but J/K can focus a task programmatically.
- CSS: `.task:focus { outline: 3px solid var(--focus); outline-offset: 2px; }`.
- The "current task" is `document.activeElement.closest(".task")`, which can be the li itself or a button inside it.
- Helpers (DOM side):
  - `visibleTaskEls()` → `[...els.board.querySelectorAll(".task")]` in DOM order. The open list comes first, then done. This relies on B clearing hidden lists.
  - `focusTask(id)` focuses that li.
  - `focusTaskAt(index)` focuses the li at `min(index, len-1)`, or `#new-task` if there are none.

### Global handler: `document.addEventListener("keydown", onShortcut)`
Return early, with no `preventDefault`, if any of these hold:
- `e.defaultPrevented`
- `e.ctrlKey || e.metaKey || e.altKey`
- `e.target` matches `input, select, textarea, [contenteditable]`

Shift is allowed. After those checks:
1. `Escape`:
   - help open → `closeHelp()`
   - else focus inside `#restore-panel` → `cancelRestore()`
2. `?` → `toggleHelp()`. Check this before `/`, because Shift+/ produces `?`.
3. While `helpOpen`, ignore every other key.
4. `n`/`N` → `els.input.focus()`, `preventDefault`.
5. `/` → `els.search.focus()`, `preventDefault`.
6. `j`/`J`: move to the next task. With no current task, go to the first. No wrapping. `preventDefault`.
   `k`/`K`: move to the previous task. With no current task, go to the last. No wrapping.
7. Steps 7 and 8 need a current task; ignore them when `e.repeat` is set.
   `x`/`X`: `setStatus(id, task.status === "done" ? "todo" : "done")`. Done goes to To Do; the previous status is not tracked. This runs the repeat spawning and undo logic. Afterwards, focus that task's li if it is still visible, otherwise `focusTaskAt(oldIndex)`.
   `e`/`E` → `startEdit(id)`.
8. `Delete` / `Backspace`: `preventDefault`, remember the index, call `deleteTask(id)` (the existing Undo bar appears), then `focusTaskAt(oldIndex)`. That overrides deleteTask's default focus on `#new-task`. Clicking the delete button keeps its current behaviour.

### Help panel
Non-modal inline dialog, placed after `#restore-panel`:
```html
<section id="help-panel" class="panel" role="dialog" aria-modal="false" aria-labelledby="help-title" hidden>
  <h2 id="help-title" class="panel-title" tabindex="-1">Keyboard shortcuts</h2>
  <dl class="shortcuts">
    <dt><kbd>N</kbd></dt><dd>New task</dd>
    <dt><kbd>/</kbd></dt><dd>Search</dd>
    <dt><kbd>J</kbd> / <kbd>K</kbd></dt><dd>Next / previous task</dd>
    <dt><kbd>X</kbd></dt><dd>Mark done / not done</dd>
    <dt><kbd>E</kbd></dt><dd>Edit task</dd>
    <dt><kbd>Delete</kbd></dt><dd>Delete task (can undo)</dd>
    <dt><kbd>?</kbd></dt><dd>Show / hide this help</dd>
    <dt><kbd>Esc</kbd></dt><dd>Close help, cancel edit, clear search</dd>
  </dl>
  <p>Shortcuts are off while typing in a box.</p>
  <button type="button" id="help-close" class="btn-secondary">Close</button>
</section>
```
- `openHelp()`: remember `document.activeElement` as `helpReturn`, unhide, set `helpOpen = true`, set `#help-btn` `aria-expanded="true"`, focus `#help-title`.
- `closeHelp()`: hide, set `helpOpen = false`, set aria-expanded to false, then focus `helpReturn` if it is still connected, otherwise `#help-btn`.
- `toggleHelp()` switches between the two. `#help-btn` click and `#help-close` click call them.
- CSS:
  - `kbd { font: inherit; font-size: 0.85em; padding: 1px 6px; border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 4px; background: var(--todo-bg); color: var(--text); }`
  - `.shortcuts { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0 0 8px; }`, with `dd { margin: 0 }`.

### Integration and polish (C)
- Refresh at the date change: on `visibilitychange` (visible) and window `focus`, if `todayStr()` differs from the date of the last render, call `render()`. This keeps views, red styling and the title count correct when the tab stays open past midnight.
- Contrast fix: change the light `--muted` from #6b7280 to `#5b6370`, so it clears 4.5:1 comfortably on `--bg`. The dark value stays.
- Check at 480px: the toolbar wraps, the search box is full width, the filter buttons wrap, and the task row wraps with the repeat select included.
- Run the syntax check (`node --check` on the extracted script).

---

## 7. Cross-feature interactions (decided)

- **Quick add + repeat:** "Water plants every mon" gives repeat weekly, due 2026-12-14. "Standup daily" with an empty date input gives due = `firstDue` = today. The date input beats `firstDue`, and a typed date beats the date input.
- **Quick add + views:** a new task that the current filter or search would hide resets the filter to All and clears the search.
- **Search + view + J/K:** J/K walk only the rendered tasks (filtered and searched), in visual order: open, sorted, then done.
- **X/Delete on a task that leaves the view:** focus moves to the task now at the same index, or `#new-task` if the list is empty.
- **Restore:** resets filter to all, clears search and editing, closes the restore panel, and replaces any pending undo with the restore undo.
- **Undo:** one slot shared by delete, repeat completion and restore. The newest action wins.
- **Help panel open:** only `?` and Esc work. Clicking still works.
- **Esc priority:** the edit input cancels the edit (existing board handler; the global handler ignores inputs); the search input clears the search; otherwise Esc closes help, and if help is closed it cancels a restore panel that has focus.
- **Editing a title never runs the parser.**
- Export text and backup both include `repeat`. A done task always exports `repeat: ""`.

---

## 8. Test checklist

Every case uses `today = "2026-12-10"` unless stated otherwise. `{t,d,p,r}` means `{title, due, priority, repeat}`; fields left out are `""`.

### A. Data model, normalizeTasks, validDate
- `validDate("2026-02-30")` → ""; `validDate("2026-12-10")` → "2026-12-10"; `validDate("2026-1-5")` → ""; `validDate(null)` → "".
- `normalizeTasks("x")` → `{tasks:[], skipped:0}`.
- `normalizeTasks([{id:"a",title:" Hi ",status:"bogus",priority:"x",due:"2026-13-01",repeat:"yearly",extra:1}])` → `[{id:"a",title:"Hi",status:"todo",priority:"medium",due:"",repeat:""}]`, skipped 0.
- `[{id:"a",title:"x",status:"done",repeat:"daily"}]` → repeat "".
- `[{id:"",title:"x"},{id:"b",title:"   "},{id:"c"},null,{id:"d",title:"ok"},{id:"d",title:"dup"}]` → only `d` ("ok") survives, skipped 5.
- A title of 250 chars is truncated to 200.
- Old data without `repeat` → `repeat: ""`.

### A. Backup and restore
- `buildBackup([task], "2026-12-10T01:02:03.000Z")` → `{app:"my-todo",version:1,exportedAt:"2026-12-10T01:02:03.000Z",tasks:[task]}`. Feeding it through `JSON.stringify` and then `parseBackup` round-trips to the same tasks, with `exportedAt` "2026-12-10" and skipped 0.
- `parseBackup("not json")` → `{ok:false,error:"This file isn't valid JSON."}`
- `parseBackup('{"foo":1}')` and `'{"app":"other","version":1,"tasks":[]}'` → the "doesn't look like a My To-Do backup file." error.
- `'{"app":"my-todo","version":2,"tasks":[]}'` → the newer-version error.
- `'{"app":"my-todo","version":1,"tasks":[]}'` → ok, tasks [].
- `'[{"id":"a","title":"x"}]'` (bare array) → ok, 1 task, exportedAt "".
- `mergeTasks(local=[A1,B1,D], incoming=[B2,C,D])`, where B2 differs from B1 and D is identical → tasks `[C, A1, B2, D]`, added 1, updated 1, unchanged 1, kept 1.
- Manual: Restore with an invalid file shows the inline error and leaves the tasks untouched. Cancel changes nothing. Replace all and Merge both work, and Undo restores the previous list. Picking the same file twice works. Filter and search are reset after restore.

### A. Repeat maths
- `addMonths("2027-01-31",1)` → "2027-02-28"; `addMonths("2028-01-31",1)` → "2028-02-29"; `addDays("2026-12-31",1)` → "2027-01-01"; `dayOfWeek("2026-12-10")` → 4.
- `nextDueDate("2026-12-10","daily",T)` → "2026-12-11"; `("2026-12-05","daily")` → "2026-12-11"; `("","daily")` → "2026-12-11"; `("2026-12-20","daily")` → "2026-12-21".
- `("2026-12-10","weekly")` → "2026-12-17"; `("2026-12-07","weekly")` → "2026-12-14"; `("2026-11-01","weekly")` → "2026-12-13"; `("","weekly")` → "2026-12-17".
- `("2026-12-10","monthly")` → "2027-01-10"; `("2027-01-31","monthly")` → "2027-02-28"; `("2028-01-31","monthly")` → "2028-02-29"; `("2026-10-31","monthly")` → "2026-12-31"; `("2026-12-31","monthly")` → "2027-01-31"; `("","monthly")` → "2027-01-10".
- `("2026-12-10","weekdays")` → "2026-12-11"; `("2026-12-11","weekdays")` → "2026-12-14"; `("2026-12-12","weekdays")` → "2026-12-14"; `("","weekdays")` → "2026-12-11". With today "2026-12-11": `("","weekdays")` → "2026-12-14".
- `nextDueDate("2026-12-10","",T)` → "".
- `firstDue("",T)` → ""; `firstDue("daily",T)` → T; `firstDue("weekdays","2026-12-12")` → "2026-12-14"; `firstDue("weekdays","2026-12-14")` → "2026-12-14".
- `spawnNext({id:"a",title:"Rent",status:"doing",priority:"high",due:"2026-12-10",repeat:"monthly"},T,"z")` → `{id:"z",title:"Rent",status:"todo",priority:"high",due:"2027-01-10",repeat:"monthly"}`.
- `formatDue("2026-12-11",T)` → "Fri 11 Dec"; `formatDue("2027-01-01",T)` → "Fri 1 Jan 2027"; `formatDue("2027-01-10",T)` → "Sun 10 Jan 2027".
- Manual:
  - Setting a weekly task to Done creates a new To Do task with the next date and ↻. The done copy has no repeat select and no ↻.
  - Done → To Do → Done does not create a second task.
  - Undo removes the spawned task and restores the original status and repeat.
  - Done → In Progress does not spawn.
  - Export text shows "Repeat: Weekly".

### B. parseQuickAdd (T = "2026-12-10")
1. "Call vendor fri !high" → {t:"Call vendor", d:"2026-12-11", p:"high"}
2. "Call vendor" → {t:"Call vendor"}
3. "  Call   vendor  " → {t:"Call vendor"}
4. "" → {t:""}
5. "Monday meeting notes" → {t:"Monday meeting notes"}
6. "Meeting notes monday" → {t:"Meeting notes", d:"2026-12-14"}
7. "Report thu" → d "2026-12-17"; "Report THURSDAY" → "2026-12-17"; "Report sat" → "2026-12-12"; "Report wed" → "2026-12-16"
8. "Pay today" → "2026-12-10"; "Pay tomorrow" → "2026-12-11"; "Pay tmr" → "2026-12-11"
9. "Plan next week" and "Plan Next Week" → {t:"Plan", d:"2026-12-14"}
10. "Call next fri" → {t:"Call", d:"2026-12-11"}
11. "Party 15 dec", "Party dec 15", "Party 15/12", "Party December 15", "Party 15th dec" → {t:"Party", d:"2026-12-15"}
12. "Party 10/12" → "2026-12-10"; "Party 9 dec" → "2027-12-09"; "New year 1/1" → {t:"New year", d:"2027-01-01"}; "Report sept 5" → "2027-09-05"
13. "Taxes 31 feb" → {t:"Taxes 31 feb"}; "Leap 29/2" → {t:"Leap 29/2"}; "Thing 31/4" → {t:"Thing 31/4"}; "Thing 12/15" → {t:"Thing 12/15"}; "Thing 32/1" → {t:"Thing 32/1"}
14. "Leap 29/2/2028" → {t:"Leap", d:"2028-02-29"}; "Old 15/12/2025" → {t:"Old", d:"2025-12-15"}
15. "Fix bug !h" → p high; "Fix bug !med" → medium; "Fix bug !LOW" → low; "Fix bug !m" → medium; "Fix bug !l" → low
16. "Fix !high bug" → {t:"Fix bug", p:"high"}; "a !low !high" → {t:"a", p:"high"}
17. "!high" → {t:"!high"}; "tomorrow" → {t:"tomorrow"}; "every mon" → {t:"every mon"}; "by fri" → {t:"by fri"}
18. "Standup daily" and "Standup every day" → {t:"Standup", r:"daily"}; "Review weekly" and "Gym every week" → r weekly; "Rent monthly" and "Rent every month" → r monthly; "Timesheet weekdays" and "Timesheet every weekday" → r weekdays
19. "Water plants every mon" → {t:"Water plants", d:"2026-12-14", r:"weekly"}; "Team sync every thursday" → {d:"2026-12-17", r:"weekly"}
20. "Rent monthly 1/1 !high" and "Rent 1/1 monthly" (the latter with p "") → {t:"Rent", d:"2027-01-01", r:"monthly"}, plus p high for the first
21. "Meet fri mon" → {t:"Meet fri", d:"2026-12-14"}; "x weekly daily" → {t:"x weekly", r:"daily"}; "x every mon fri" → {t:"x every mon", d:"2026-12-11"}
22. "Call vendor by fri" → {t:"Call vendor", d:"2026-12-11"}; "Ship on 15/12" → {t:"Ship", d:"2026-12-15"}; "Report due tomorrow" → {t:"Report", d:"2026-12-11"}; "Rent due 1/1 monthly" → {t:"Rent", d:"2027-01-01", r:"monthly"}; "Turn on tv" → {t:"Turn on tv"}
23. "Call vendor, fri" → {t:"Call vendor", d:"2026-12-11"}; "Call fri." → {t:"Call fri."}; "Fridays off" → {t:"Fridays off"}
24. "Daily standup" → {t:"Daily standup"}; "Every day counts" → {t:"Every day counts"}; "Next week plan" → {t:"Next week plan"}; "Lunch next" → {t:"Lunch next"}
25. "Email !h boss tomorrow" → {t:"Email boss", d:"2026-12-11", p:"high"}

### B. describeQuickAdd
- `parseQuickAdd("Call vendor fri !high")` → "Will add “Call vendor” · due Fri 11 Dec · High priority".
- `"Call vendor"` → "".
- `"Timesheet weekdays"` → "Will add “Timesheet” · repeats on weekdays".
- `"New year 1/1"` → "Will add “New year” · due Fri 1 Jan 2027".

### B. Views, search and title
Fixture (T = 2026-12-10):
- a: todo, due 12-09, "Call vendor"
- b: doing, due 12-10
- c: todo, due 12-11
- d: todo, due 12-17
- e: todo, due 12-18
- f: done, due 12-01
- g: todo, no due

Expected:
- matchesFilter:
  - today = {a, b}
  - overdue = {a}
  - upcoming = {c, d}
  - todo = {a, c, d, e, g}
  - doing = {b}
  - done = {f}
  - all = 7
- `filterCounts(fixture,"",T)` → {all:7, todo:5, doing:1, done:1, today:2, upcoming:2, overdue:1}.
- `filterCounts(fixture,"VEND",T)` → all 1, todo 1, today 1, overdue 1, everything else 0.
- `matchesQuery({title:"Call Vendor"}, " vend ")` → true; `matchesQuery(x, "")` → true.
- `pageTitle(2)` → "(2) My To-Do"; `pageTitle(0)` → "My To-Do". With the fixture, the document title is "(2) My To-Do".
- byDueThenPriority: 12-09 sorts before 12-10, no-due goes last, and equal dates fall back to priority order.
- Manual:
  - Every empty-state message appears in its view.
  - A search with no hits shows "No tasks match “…”".
  - Adding a task while in Done view, or while a search hides it, switches to All and clears the search.
  - Esc in search clears it.
  - Layout works at 480px.

### C. Shortcuts (manual / DOM)
- N focuses the new-task input. `/` focuses search and does not type "/".
- J from nowhere focuses the first task, J again the second, and K goes back. K from nowhere focuses the last task. Neither wraps. In "Today" view with a search active, J/K visit only the visible tasks.
- X on a todo marks it done (focus follows it into Completed). X on a done task returns it to To Do. X on a repeating task spawns the next one and shows the undo bar. X in Today view moves focus to the next task.
- E opens the edit input. Esc cancels it and focus returns to the edit button.
- Delete or Backspace deletes the task, shows the Undo bar and focuses the neighbouring task. Undo works.
- `?` opens help with focus on its heading. `?` or Esc closes it and focus returns to the previous element. While help is open, J/N/X do nothing. The Shortcuts button toggles help and updates `aria-expanded`.
- None of the keys fire while typing in the add box, search, date input, edit input or a select, or with Ctrl, Cmd or Alt held (Cmd+N still opens a new window).
- With focus inside the restore panel, Esc cancels it.
- A focused task li shows the focus outline in both themes.
- Leaving the tab open past midnight and returning updates the views and the title count.
