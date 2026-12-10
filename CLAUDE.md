# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file IT PMO Kanban training page (fictitious bank, internal training tool): `index.html` contains all markup, CSS and JS. There is no build, lint, or test tooling and no package manager. Run it by opening `index.html` in a browser (`open index.html` on macOS).

Quick JS syntax check: `index.html` has three `<script>` blocks (main app, meeting popup, chatbot). Extract each body to a temp file and run `node --check` on it, e.g.:

```sh
awk '/<script>/{n++;f="/tmp/s"n".js";next} /<\/script>/{f="";next} f{print > f}' index.html && for f in /tmp/s*.js; do node --check "$f"; done
```

Deployment: `.github/workflows/pages.yml` publishes `index.html` (site root), `CCC Class/Todo/todo.html` (as `/todo/`) and the built habit tracker from `CCC Class/my-app` (as `/my-app/`) to GitHub Pages on every push to `main`. Everything else in the repo (`.claude/`, `security/`, the rest of `CCC Class/`) is not deployed.

`CCC Class/my-app` is a separate React + Tailwind + Vite habit tracker with its own npm setup and localStorage persistence; the main page's no-npm / no-persistence constraints below apply only to `index.html`.

## Hard constraints (from the original brief)

- Vanilla HTML/CSS/JS only: no frameworks, bundlers, npm, CDN scripts, web fonts, or image files. System font stack; inline SVG/Unicode for icons.
- Must work via `file://` (double-click), no server.
- No persistence of any kind: no localStorage, sessionStorage, IndexedDB, cookies. Refresh resets to seed data by design (the UI says so). The meeting popup shows once per page load for the same reason.
- Only network call is FormSubmit's AJAX endpoint (`FORMSUBMIT_ENDPOINT`, top of the main script). The notification email address must appear only there. The chatbot is fully local (no API calls); its voice uses the browser's `speechSynthesis`.
- No `!important`, no `alert()`/`confirm()` (delete confirmation and validation errors are inline).
- Animations must respect `prefers-reduced-motion` (`prefersReducedMotion()`, and the `--motion` CSS variable used to scale durations).
- No real bank logo/branding; wordmark is the neutral text "IT PMO". The `UOB-ITPM-####` ID format and `[UOB IT PMO]` email subject are user-specified strings; keep them.

## Architecture

### Main app (first `<script>`)

State flows one way: `state = { tasks, filters, view }` (plus a separate `ui` object for transient things like the open Move menu, pending delete, drag id, ID counter, entrance-animation flags) → `renderBoard()` → DOM.

- `state.view` is the active tab: `VIEW_LEARN` (static guide, board and filters hidden), `VIEW_BOARD` (all columns), or a status name (single column). Cards can be dropped onto a status tab as well as onto a column.
- `renderBoard()` is the only place card/column DOM is written (via `innerHTML` of template strings from `renderCard()`). It also calls `updateTabs()` (tab counts, filtered) and `renderSummary()` (header stats/progress ring, computed from all tasks). Mutators (`addTask`, `moveTask`, `deleteTask`, filter handlers, `setView`) change state and then call `renderBoard()`; never patch card DOM directly.
- Because the board is rebuilt on every change, event handling is delegated on `#board` (clicks via `data-action`/`data-id`, plus native HTML5 drag events), and keyboard focus is restored explicitly (`ui.focusCardId`, `focusControl()`) after re-renders.
- All user-supplied text must go through `escapeHtml()` before entering an HTML string. Toasts use `textContent`.
- Add-task flow (`handleSubmit`): validate → `addTask` (optimistic) → reset form → success toast → `notifyNewTask()` in try/catch; failure only produces a warning toast. The modal stays open with the button in a "Sending…" state until the request settles, then closes.
- Overdue is derived (`isOverdue`: due date before today and status ≠ Done), never stored. Seed due dates are computed relative to today so overdue examples stay valid.
- Fixed lists (`STATUSES` with name + meaning, `PROJECTS`, `CATEGORIES`, `PRIORITIES`) drive the selects, columns and tabs; change them there.

### Add-on widgets (second and third `<script>`, both self-contained IIFEs)

- The source of truth for each widget is `.claude/hooks/meeting-popup.js` / `.claude/hooks/chatbot-widget.js`; `index.html` holds an inlined copy between the `MEETING-POPUP` / `CHATBOT-WIDGET` markers (needed for single-file `file://`). **Edit both together** and keep them identical.
