# Manual tests: My To-Do

Browser-only checks from SPEC.md §8. Run the automated suite first (`node tests/run-tests.js`).
Open `todo.html` by double-clicking it (file://). Use DevTools to clear localStorage between sections if needed.

## Setup
- [ ] Double-click `todo.html` (file://, no server). The page loads, the console shows no errors, and the tasks persist after a refresh.

## Backup and restore
- [ ] **Backup** downloads `todo-backup-YYYY-MM-DD.json` containing `app`, `version: 1`, `exportedAt` and `tasks`.
- [ ] **Restore…** with a non-JSON file shows the inline "Couldn't restore" panel (red, `role="alert"`). The task list is unchanged. **Dismiss** closes it.
- [ ] Restore with a valid backup shows the "Restore from backup" panel with file name, task count, backup date, and Replace/Merge counts. Focus is on the heading.
- [ ] **Cancel** closes the panel. Nothing changes. Focus returns to Restore….
- [ ] **Replace all** replaces the list and shows the "Restored N tasks." undo bar. **Undo** brings back the previous list.
- [ ] **Merge** adds new tasks at the top and updates matching ids in place. It shows "Merged: X added, Y updated." **Undo** restores the previous list.
- [ ] Picking the same file twice in a row opens the panel both times.
- [ ] With a filter (for example Done) and a search active, after Replace or Merge the filter is back on All and the search box is empty.
- [ ] A backup with 0 tasks shows "Replace all will remove all your current tasks."
- [ ] Esc with focus inside the restore panel acts as Cancel.

## Repeating tasks
- [ ] Setting a **Weekly** task to Done adds a new To Do task with the next date and ↻. The done copy has no repeat select and no ↻.
- [ ] The undo bar reads "Completed “…”. Next due Ddd D Mon."
- [ ] Done → To Do → Done on the completed copy does **not** create a second task.
- [ ] **Undo** after completion removes the spawned task and restores the original status and repeat.
- [ ] Done → In Progress (or To Do ↔ In Progress) does not spawn.
- [ ] **Export to text** shows "Repeat: Weekly" for a weekly task, and no Repeat part for done tasks.
- [ ] Changing the repeat select keeps focus on that select and does not change the due date.

## Quick add
- [ ] Typing `Call vendor fri !high` shows a live preview: "Will add “Call vendor” · due Fri … · High priority".
- [ ] Submitting adds the task with the parsed due date and priority. The input, date field and preview are cleared. The priority select keeps its value. Focus returns to the input.
- [ ] `Standup daily` with an empty date field gets today's date and ↻. With a date picked in the date field, that date is used. A typed date beats the date field.
- [ ] Editing an existing title to `Lunch fri` keeps it literally (no parsing on edit).

## Views and search
- [ ] Filter buttons appear in this order: All, To Do, In Progress, Done | Today, Upcoming, Overdue. Each has a count, and the active one is `aria-pressed="true"`.
- [ ] Each empty-state message appears in its view: "No tasks yet. Add one above.", "Nothing open. Nice work!", "No tasks with this status.", "Nothing due today or overdue.", "Nothing due in the next 7 days.", "Nothing overdue.", "No completed tasks yet."
- [ ] A search with no hits shows "No tasks match “…”" (escaped). The counts update to match the search.
- [ ] Adding a task while in the Done view, or while a search would hide it, switches to All and clears the search.
- [ ] Esc in the search box clears it.
- [ ] The tab title shows "(N) My To-Do", where N is the number of red (overdue or due-today) tasks.

## Keyboard shortcuts (§8 C)
- [ ] **N** focuses the new-task input. **/** focuses search and does not type "/".
- [ ] **J** from nowhere focuses the first task, **J** again the second, and **K** goes back. **K** from nowhere focuses the last task. Neither wraps.
- [ ] In the Today view with a search active, J/K visit only the visible tasks.
- [ ] **X** on a todo marks it done, and focus follows it into Completed. **X** on a done task returns it to To Do.
- [ ] **X** on a repeating task spawns the next one and shows the undo bar. **X** in the Today view moves focus to the next task.
- [ ] **E** opens the edit input. Esc cancels it, and focus returns to the edit button.
- [ ] **Delete** or **Backspace** deletes the task, shows the Undo bar, and focuses the neighbouring task. Undo works.
- [ ] **?** opens help with focus on its heading. **?** or **Esc** closes it, and focus returns to the previous element.
- [ ] While help is open, J/N/X do nothing. The Shortcuts button toggles help and updates `aria-expanded`.
- [ ] No shortcut fires while typing in the add box, search, date input, edit input or a select, or with Ctrl, Cmd or Alt held. Cmd+N still opens a new window.
- [ ] With focus inside the restore panel, Esc cancels it.
- [ ] Tab order has no extra stops for task rows. A J/K-focused task li shows the focus outline.
- [ ] Leaving the tab open past midnight and returning (or faking it by changing the system date, then switching tabs) updates the views and the title count.

## Themes
- [ ] **Light theme:** the focus outline is visible on tasks and buttons. ↻ uses `--med`. Panels, the error panel, kbd and the filter divider are readable.
- [ ] **Dark theme:** the same checks pass. The ↻ icon and the error text have good contrast, and no element stays light-coloured.

## 480px width
- [ ] The toolbar wraps. The search box is full width. The filter buttons wrap.
- [ ] Task rows wrap, including the repeat select. There is no horizontal scrollbar.
- [ ] The restore and help panels fit without overflow.
