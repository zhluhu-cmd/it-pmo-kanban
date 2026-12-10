# Personal To-Do App — Plan

## Goal
A simple, personal to-do tracker that runs as a single HTML page in the browser.
Each item has **the task**, **its status**, **its priority**, an optional **target date** and an optional **repeat**.

## Technology
**One HTML file using plain HTML, CSS and JavaScript, with the browser's localStorage for saving.**

- Nothing to install: no frameworks, npm, build step or server.
- Open `todo.html` by double-clicking it (works over `file://`), or bookmark it.
- Tasks are saved in the browser and survive refreshes and restarts.
- Works offline. The app makes no network calls.

### Tradeoff
localStorage belongs to **one browser on one machine**. Tasks don't sync to other devices, and clearing browser data wipes them. **Backup** and **Restore** (a JSON file) are the way to keep a safe copy or move tasks to another browser or computer.

## Data model
Each task:

| Field | Type | Notes |
|---|---|---|
| `id` | string | unique, internal |
| `title` | string | the task text, required, trimmed, up to 200 characters |
| `status` | `todo` / `doing` / `done` | shown as **To Do**, **In Progress**, **Done** |
| `priority` | `low` / `medium` / `high` | shown as **Low**, **Medium**, **High**; default Medium |
| `due` | `"YYYY-MM-DD"` or `""` | the target date; must be a real calendar date; `""` means none |
| `repeat` | `""` / `daily` / `weekdays` / `weekly` / `monthly` | `""` means no repeat; a Done task always has `""` |

All tasks live in one array, saved to localStorage (key `my-todo-tasks`) as JSON after every change. Loaded data and backup files both go through `normalizeTasks()`, which drops invalid entries and duplicate ids and fills in defaults, so older saved data without `due` or `repeat` still loads.

The theme choice is saved separately (key `my-todo-theme`).

## Features
- **Add a task** by typing it and pressing Enter. Optional priority dropdown and target-date picker. New tasks start as **To Do**, priority defaults to **Medium**.
- **Quick add:** words typed in the task box set the date, priority and repeat, e.g. `Call vendor fri !high`. `!high`/`!med`/`!low` (and `!h`/`!m`/`!l`) work anywhere in the text. Date and repeat words count only at the end, so `Monday meeting notes` stays a plain title. Dates are day/month. Typed words beat the dropdown and date picker. A live preview line under the box shows what will be picked up, including the start date a repeat with no typed date will get.
- Change a task's status, priority, target date and repeat with controls on the task. Choosing a repeat for a task with no date gives it a start date (today, or the coming Monday for weekdays at the weekend). Dates must be from 1900 on.
- **Overdue:** an open task whose target date is today or earlier is shown in red and bold. High-priority tasks show a **★**; repeating tasks show a **↻**.
- Open tasks are sorted by priority: High, then Medium, then Low. In the Today, Upcoming and Overdue views they are sorted by target date (earliest first, no date last), then priority.
- Completed (Done) tasks stay in the list but move down into a separate **Completed** section, struck through.
- **Repeating tasks:** marking a repeating task Done keeps the completed copy (with no repeat) and adds a fresh To Do copy with the next date, which is always after today. Monthly dates are clamped to the end of shorter months.
- Edit a task's title (double-click it, the edit button, or **E**). Title edits are never parsed for quick-add words.
- Delete a task, with an inline **Undo** instead of a popup.
- **Filters and smart views:** All / To Do / In Progress / Done, then Today (due today or overdue), Upcoming (the next 7 days, not including today) and Overdue (strictly before today). Each has a count.
- **Search** by title. The counts follow the search.
- The browser tab title shows the number of red (overdue) tasks, e.g. `(2) My To-Do`.
- **Keyboard shortcuts:** N, /, J/K, X, E, Delete, ?, Esc, with a help panel.
- **Backup** downloads all tasks as a JSON file. **Restore…** loads one, with a choice of **Replace all** or **Merge** (by id, the file wins), and Undo afterwards.
- **Export to text** downloads a readable `.txt` list for reading or printing. It can't be restored.
- **Dark/light theme** toggle. It follows the system setting until the user chooses; the choice is saved.

Out of scope: categories or tags, sync between devices, accounts, sharing, reminders or notifications, attachments, sub-tasks.

## Code structure (all inside `todo.html`)
- **PURE FUNCTIONS block** at the top of the main script, between the `PURE FUNCTIONS (no DOM) BEGIN` / `END` marker comments. It holds the constants and every function that doesn't touch the page: date maths, `normalizeTasks`, backup parsing and merging, repeat dates, the quick-add parser, filters, counts and sorting. Nothing in it uses `document`, `window`, `localStorage` or `state`, so the test suite can cut it out and run it in Node.
- `state`: the task list, the current filter, the search query, the task being edited, and the restore panel's contents
- `render()`: redraws the filter buttons and counts, the open list and the Completed section, the restore panel and the tab title from `state`. Hidden lists are emptied so keyboard navigation only walks visible tasks.
- Action functions (`addTask`, `setStatus`, `setPriority`, `setDue`, `setRepeat`, `editTask`, `deleteTask`, `applyRestore`): change `state`, save to localStorage, then call `render()`
- **Shared undo slot:** `showUndo(message, undoFn)` stores one undo function and shows the Undo bar for 6 seconds. Delete, repeat completion and restore all use it; the newest action replaces the previous one.
- **Restore panel:** an inline panel (not a popup) that shows what is in the chosen file and what Replace all and Merge would do. Nothing changes until one of them is clicked; errors are shown in the same panel.
- One click/change/keyboard listener on the list handles every task; one document-level key listener handles the shortcuts and ignores keys typed into boxes and dropdowns
- The views, red styling and tab title depend on today's date, so the page re-renders when it regains focus on a new day
- All task text is HTML-escaped before it's displayed

## Look and accessibility
- One centred column, system fonts, no external files or images
- A colour-coded label for each status and each priority; all colours come from CSS variables with light and dark values
- Works with the keyboard alone, with visible focus outlines; task rows can be focused with J/K without adding extra Tab stops
- Works on small screens (checked at 480px)

## Testing
- **Automated:** from the `CCC Class/Todo` folder run `node tests/run-tests.js`. It needs only Node, no packages. It checks the script syntax, unit-tests the PURE FUNCTIONS block (data model, backup and restore, repeat maths, quick add, views and search) and runs some integration checks against a fake page. It exits non-zero if anything fails.
- **Manual:** work through `tests/MANUAL-TESTS.md` in a browser after opening `todo.html` by double-clicking: backup and restore, repeating tasks, quick add, views and search, keyboard shortcuts, both themes, and the 480px layout.

## Files
- `CCC Class/Todo/PLAN.md`: this plan
- `CCC Class/Todo/SPEC.md`: the detailed design spec for backup and restore, quick add, smart views and search, keyboard shortcuts and repeating tasks
- `CCC Class/Todo/todo.html`: the app
- `CCC Class/Todo/README.md`: the user guide
- `CCC Class/Todo/tests/run-tests.js`: the automated test suite
- `CCC Class/Todo/tests/MANUAL-TESTS.md`: the manual browser checklist
