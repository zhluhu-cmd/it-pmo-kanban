# My To-Do: user guide

A personal to-do list that runs in your web browser from a single file, `todo.html`. Nothing to install, no account, no internet needed.

## Getting started

1. Double-click `todo.html`. It opens in your web browser.
2. Type a task in the box at the top and press **Enter**.
3. Bookmark the page if you like, so you can come back to it.

**Where your tasks are kept:** inside the browser you're using, on this computer. They stay when you close the page, refresh or restart.

> **Warning: back up your tasks.** Clearing your browser's history or site data deletes your tasks, and there's no way to get them back. Your tasks also won't show up in a different browser or on another computer. Moving or renaming `todo.html` can have the same effect in some browsers. Click **Backup** now and then, and keep the file somewhere safe (see [Backup, restore and export](#backup-restore-and-export)).

In a private or incognito window, tasks may not be saved after you close it.

## Adding tasks

Type the task, then press **Enter** or click **Add**. You can also:

- pick a **priority** (High, Medium, Low) from the dropdown next to the box. It stays on your choice for the next task.
- pick a **target date** with the date picker. It clears after each task.

New tasks start as **To Do**.

### Quick add: type the details

Instead of using the dropdown and date picker, you can type the date, priority and repeat into the task itself.

| Type | What it does | Example | Result (if today is Thu 10 Dec) |
|---|---|---|---|
| `!high` `!med` `!low` (or `!h` `!m` `!l`) | Sets the priority. Works anywhere in the text | `Fix !high bug` | "Fix bug", High |
| `today` | Due today | `Pay invoice today` | due Thu 10 Dec |
| `tomorrow` (or `tmr`, `tmrw`) | Due tomorrow | `Book flights tmrw` | due Fri 11 Dec |
| A weekday: `mon`, `monday`, `tue`, `thurs`, `fri`… | Due on the next one after today | `Report thu` | due Thu 17 Dec |
| `next` + weekday | Same as the weekday alone | `Call next fri` | due Fri 11 Dec |
| `next week` | Due next Monday | `Team sync next week` | due Mon 14 Dec |
| Day/month: `15/12` | Due on that date (day first) | `Pay rent 15/12` | due Tue 15 Dec |
| Day/month/year: `1/1/2027` | Due on exactly that date | `Report 1/1/2027` | due Fri 1 Jan 2027 |
| Day and month name: `15 dec`, `dec 15`, `15th dec`, `December 15` | Due on that date | `Party 15 dec` | due Tue 15 Dec |
| `daily`, `weekly`, `monthly`, `weekdays` | Repeats | `Standup daily` | repeats daily, due today |
| `every day`, `every week`, `every month`, `every weekday` | Repeats (same as above) | `Timesheet every weekday` | repeats on weekdays |
| `every` + weekday | Repeats weekly, starting on the next one | `Water plants every mon` | repeats weekly, due Mon 14 Dec |
| `on`, `by` or `due` before a date | Ignored, so it reads naturally | `Send report by friday` | "Send report", due Fri 11 Dec |

You can combine them: `Call vendor fri !high` adds "Call vendor", due Friday, High priority. `Rent monthly 1/1` adds "Rent", due 1 January, repeating monthly.

**Rules worth knowing:**

- **Dates and repeats only count at the end of the text.** `Monday meeting notes` stays a plain title; `Meeting notes monday` is due Monday. `Daily standup` is a plain title; `Standup daily` repeats.
- **`!high`, `!med` and `!low` work anywhere** in the text.
- **Dates are day/month.** `15/12` is 15 December, not an error. `12/15` isn't a date, so it stays in the title.
- A date without a year means the next time that date comes round: today or later this year, otherwise next year. On 10 Dec, `9 dec` means 9 Dec next year.
- **A weekday means the next one after today.** Typing `fri` on a Friday means next week's Friday (use `today` for today). `next fri` means the same as `fri`.
- **`next week` means next Monday.** On a Monday it means the Monday a week later.
- **What you type beats the dropdown and date picker.** If you type `!low` while the dropdown says High, the task is Low. If you type `fri` and also pick a date, Friday wins.
- A repeating task with no date typed or picked starts today (for weekdays, today or the coming Monday if it's the weekend). The preview shows that date, e.g. *Will add "Timesheet" · due Thu 10 Dec · repeats on weekdays*. The preview only reads the typed text: if you pick a date in the date picker instead, the picked date is used.
- Dates must be from the year 1900 on; `1/1/1899` stays in the title.
- Punctuation stuck to a word stops it counting: `Call fri.` stays as written. A comma before it is fine: `Call vendor, fri` works.
- If nothing would be left as the title, nothing is picked up: a task of just `tomorrow` is called "tomorrow".
- Dates that don't exist, like `31/4` or `31 feb`, stay in the title.
- **Check the preview line.** As you type, a line under the box shows what will be picked up, for example *Will add "Call vendor" · due Fri 11 Dec · High priority*. If there's no preview line, the whole text will be the title.
- To keep a date word at the end of a title (for example "Lunch on Friday" as a title, with no date), add the task and then edit the title. Editing a title never picks up dates or priorities.

## Working with tasks

Each task has these controls, from left to right:

| Control | What it does |
|---|---|
| Title | Double-click to edit it |
| Target date | Pick or clear the date. Optional; from the year 1900 on |
| Repeat | No repeat, Daily, Weekdays, Weekly or Monthly. Not shown on Done tasks |
| Priority | High, Medium or Low |
| Status | To Do, In Progress or Done |
| ✎ | Edit the title |
| ✕ | Delete the task |

- **Order:** open tasks are listed High first, then Medium, then Low. Done tasks move down into the **Completed** section and are struck through. Change the status back and the task moves back up.
- **★** in front of a title means High priority.
- **↻** means the task repeats.
- **Overdue:** an open task whose target date is **today or earlier** turns red and bold. Done tasks are never red.
- **Editing:** press **Enter** or click away to save, or **Esc** to cancel. If you clear the title completely, the old title is kept.
- **Deleting:** click ✕ and the task goes at once. An **Undo** bar appears at the bottom for about 6 seconds. Click **Undo** to bring the task back.

The Undo bar only remembers the last action. Deleting something else, completing a repeating task or restoring a backup replaces it.

## Repeating tasks

Set a repeat with the task's Repeat dropdown, or type it with quick add (`Standup daily`, `Rent every month`).

When you mark a repeating task **Done**:

- the task you finished moves to Completed, with no repeat;
- a new copy appears in To Do, with the same title and priority and the **next date**;
- the Undo bar says, for example, *Completed "Standup". Next due Fri 11 Dec.* Clicking **Undo** removes the new copy and puts the original back as it was.

**How the next date is worked out:** the app steps forward from the task's target date (or from today, if it had none) by the repeat — a day, a weekday (skipping Saturday and Sunday), a week or a month — until it reaches a date **after today**. The new copy is never already overdue. If you were behind, the missed dates are skipped: a weekly task that was due 3 weeks ago comes back on its next weekly date after today.

**Month ends:** a monthly task due on the 31st moves to the last day of shorter months (31 Jan → 28 Feb, or 29 Feb in a leap year). After that it carries on from the new day, so it stays on the 28th rather than going back to the 31st. Change the date by hand if that matters.

Good to know:

- Changing a completed task back to To Do does not bring the repeat back, and marking it Done again does not create another copy. Use **Undo** straight away if you completed it by mistake.
- Choosing a repeat from the dropdown on a task with no date gives it a start date, just like quick add: today (for weekdays, today or the coming Monday if it's the weekend). A task that already has a date keeps it.
- Only marking a task **Done** creates the next copy. Moving between To Do and In Progress doesn't.

## Views and search

The buttons under the toolbar choose which tasks you see. Each shows how many tasks it has.

| Button | Shows |
|---|---|
| All | Everything: open tasks, then the Completed section |
| To Do / In Progress / Done | Tasks with that status |
| **Today** | Open tasks due today **and** overdue ones (everything shown in red) |
| **Upcoming** | Open tasks due in the next 7 days, from tomorrow on |
| **Overdue** | Open tasks due **before** today. Tasks due today are not included |

Today, Upcoming and Overdue never include Done tasks or tasks without a date, and they list the earliest date first.

**Search:** type in the **Search tasks** box to show only tasks whose title contains that text (capitals don't matter). Search works together with the buttons, and **the counts change to match the search**. Press **Esc** in the search box to clear it.

If you add a task that the current view or search would hide, the app switches to **All** and clears the search so you can see it.

**Tab title:** the browser tab shows the number of red tasks (due today or overdue), for example **(2) My To-Do**. This ignores the search and the view. If the page is left open overnight, it updates when you come back to it.

## Keyboard shortcuts

Press **?** or click **Shortcuts** to see this list in the app.

| Key | What it does |
|---|---|
| **N** | New task (jump to the task box) |
| **/** | Search |
| **J** / **K** | Next / previous task |
| **X** | Mark done / not done |
| **E** | Edit task |
| **Delete** | Delete task (can undo) |
| **?** | Show / hide this help |
| **Esc** | Close help, cancel edit, clear search |

- **X**, **E** and **Delete** act on the selected task: move to it with **J** / **K** first. **Backspace** also deletes.
- **X** on a Done task sets it back to To Do (not to In Progress).
- **J** / **K** only move through the tasks you can see, in the current view and search.
- **Esc** also closes the restore panel when you're working in it.
- Shortcuts are off while you're typing in a box or using a dropdown or date picker, and when Ctrl, Cmd or Alt is held down.

## Backup, restore and export

### Backup

Click **Backup** to download all your tasks as a file named like `todo-backup-2026-12-10.json`. Keep it somewhere safe, such as a network drive or OneDrive. Back up regularly, and always before clearing browser data or changing computer.

### Restore

1. Click **Restore…** and choose a backup file.
2. A panel shows what's in the file and what each option would do. Nothing has changed yet.
3. Choose one:

| Option | What happens |
|---|---|
| **Replace all** | Your current tasks are removed and replaced by the ones in the file. |
| **Merge** | Tasks from the file that you don't have are added at the top. Tasks you have that are also in the file are replaced by the file's version. Tasks that are only on this computer are kept. |
| **Cancel** | Nothing changes. |

After Replace all or Merge, an **Undo** bar appears for about 6 seconds. Click it to go back to exactly what you had before.

Merge matches tasks by a hidden ID, not by title. So it is best for combining a backup with the copy it came from; two tasks with the same title created separately are treated as different tasks.

If the file can't be used, the panel says why and your tasks are left alone. Any broken entries in an otherwise good file are skipped, and the panel says how many.

### Export to text

**Export to text** downloads a plain text file (`todo-2026-12-10.txt`) listing your open tasks and then your completed ones, with priority, status, target date, overdue and repeat. It's for reading, printing or pasting into an email. **It can't be restored**; use **Backup** for that.

## Themes

Click the **Dark** / **Light** button at the top right to switch between dark and light.

Until you click it, the app follows your computer's setting. Once you click it, your choice is remembered in this browser. There's no button to go back to following the computer's setting; clearing the browser's site data for the page does that (back up your tasks first).

## Troubleshooting and FAQ

**A shortcut does nothing.**
The cursor is probably in a box (the task box, search, a date or an edit box) or on a dropdown. Shortcuts are off while you type. Click an empty part of the page, or press **Tab** until you leave the box, then try again. If the help panel is open, only **?** and **Esc** work.

**I typed a date but it ended up in the title.**
Dates only count at the end of the text, must be day/month, and can't have punctuation stuck to them. Check the preview line before pressing Enter. To fix a task, edit its title and set the date with the date picker.

**My task got the wrong date.**
Remember `15/12` is 15 December, and a weekday means the next one *after* today. Use `today` for today. You can always change the date on the task.

**Restore says "This backup was made by a newer version of the app."**
The file came from a newer copy of `todo.html` than the one you have. Get the latest `todo.html` and restore again.

**Restore says the file isn't valid or doesn't look like a backup.**
Choose a file made with the **Backup** button (`.json`). A text export (`.txt`) can't be restored. Files over 5 MB are refused.

**My tasks have disappeared.**
Check you're using the same browser, on the same computer, and opening the same `todo.html` file as before. Also check the view buttons and the search box: switch to **All** and clear the search. If browser data was cleared, restore your latest backup.

**Why is a task due today shown as overdue in red, but not under Overdue?**
Red means "needs attention now": due today or earlier. The **Overdue** button only shows tasks that are past their date. Use **Today** to see everything in red.

**I completed a repeating task by mistake.**
Click **Undo** straight away. If the Undo bar has gone, delete the new copy and set the original back to To Do, then choose its repeat again.

## For developers

See `PLAN.md` for how the app is built and `SPEC.md` for the detailed design of the newer features. Run the automated tests from this folder with:

```sh
node tests/run-tests.js
```

The manual browser checklist is in `tests/MANUAL-TESTS.md`.
