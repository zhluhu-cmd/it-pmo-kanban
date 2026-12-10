---
description: Security-scan, push to GitHub, set up Pages + CI/CD, and update the repo About section
argument-hint: <github-repo-url or owner/repo>
allowed-tools: Bash, Read, Edit, Write, Grep, Glob
---

Publish this project to GitHub. Repo info from the user: `$ARGUMENTS`
(If empty, use the existing `origin` remote; if there is none, ask the user for the repo URL or `owner/repo`.)

Follow the project constraints in CLAUDE.md (single-file `index.html`, no build tooling, no persistence, notification email only at `FORMSUBMIT_ENDPOINT`). Work through the steps in order, and stop to ask the user before any step that is destructive or outward-facing beyond what is listed here (e.g. force-push, making a private repo public, overwriting an existing workflow).

## 1. Security scan (do this FIRST, before anything leaves the machine)

Scan everything that will be pushed (`git ls-files` plus untracked, non-ignored files, and git history via `git log -p`):
- Secrets: API keys, tokens, passwords, private keys, `.env`, credentials files, `.claude/settings.local.json`.
- Personal data: email addresses, names, phone numbers, internal hostnames/IPs. The notification email must appear only in `FORMSUBMIT_ENDPOINT` in `index.html`; flag it anywhere else (README, commit messages, workflow files, docs).
- Network calls in `index.html`: the only allowed outbound request is the FormSubmit AJAX endpoint. Grep for `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `<script src=`, `<link href=http`, `@import`, `url(http`, and external images/fonts/CDNs. Confirm the payload sent contains only the intended new-task fields, nothing else (no user agent, localStorage, cookies, etc.).
- Confirm no real bank logo/branding and no persistence APIs (`localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`).
- Review the GitHub Actions workflow for over-broad `permissions`, unpinned third-party actions (prefer official `actions/*`), and secrets echoed to logs.

Report findings. If anything sensitive is found, STOP and ask the user before continuing. Do not push until the scan is clean.

## 2. Push the code

- Verify `gh auth status`. If the remote differs from the provided repo info, ask before changing `origin`.
- If the repo doesn't exist, offer to create it with `gh repo create` (confirm visibility with the user first).
- Commit any pending changes (only when the user has agreed), then `git push -u origin main`. Never force-push.

## 3. CI/CD via GitHub Actions

Ensure `.github/workflows/` contains:
- `pages.yml`: deploy `index.html` to GitHub Pages on push to `main` (create or update; keep least-privilege `permissions`).
- A CI check workflow (`ci.yml`) that runs on pull requests and pushes: extract the `<script>` body from `index.html` and run `node --check`, and grep-fail on forbidden things (`!important`, `alert(`, `confirm(`, `localStorage`, `sessionStorage`, `indexedDB`, external `http(s)://` script/link sources other than the FormSubmit endpoint).

Show the diff, commit and push any changes.

## 4. GitHub Pages

- Enable Pages with source "GitHub Actions": `gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow` (if it already exists, use `-X PUT`).
- Trigger/watch the deploy: `gh workflow run pages.yml` (if needed) and `gh run watch`. If the first run fails because Pages wasn't enabled yet, re-run it.
- Get the live URL: `gh api repos/{owner}/{repo}/pages --jq .html_url`. Check it returns HTTP 200 with `curl -sI`.

## 5. Repo About section

Create or update with `gh repo edit`:
- Description: one line, e.g. "Single-file IT PMO Kanban board demo (vanilla HTML/CSS/JS), an internal training tool."
- Homepage: the live GitHub Pages URL from step 4.
- Topics: e.g. `kanban`, `pmo`, `vanilla-js`, `github-pages`, `single-file`.

## 6. Repo README

Create or update `README.md` (what it is, live demo link, how to run locally via `open index.html`, note that data resets on refresh, no build step). Do not include the notification email address. Commit and push.

## 7. Final report

Summarize: scan result (what was checked and found), repo URL, Pages URL and HTTP status, workflow run status, About section contents, and anything skipped or needing user follow-up. State plainly if any step failed.
