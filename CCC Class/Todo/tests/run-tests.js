#!/usr/bin/env node
// Zero-dependency test harness for todo.html, written from SPEC.md (not from the implementation).
// Run from CCC Class/Todo:   node tests/run-tests.js
"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert");
const path = require("node:path");

const HTML_PATH = path.join(__dirname, "..", "todo.html");
const BEGIN = "// ---------- PURE FUNCTIONS (no DOM) BEGIN ----------";
const END = "// ---------- PURE FUNCTIONS (no DOM) END ----------";
const T = "2026-12-10"; // Thursday

// ---------------------------------------------------------------- runner
const results = [];
class Skip extends Error {}
function skip(reason) { throw new Skip(reason); }
const tests = [];
function test(cat, name, fn) { tests.push({ cat, name, fn }); }

// Convert values from the vm realm into plain host-realm values so deepStrictEqual
// does not trip over cross-realm prototypes.
function plain(x) {
  if (x === undefined) return undefined;
  return JSON.parse(JSON.stringify(x));
}
function eq(actual, expected, msg) { assert.deepStrictEqual(plain(actual), expected, msg); }

// ---------------------------------------------------------------- load file
let html = "";
let loadError = null;
try { html = fs.readFileSync(HTML_PATH, "utf8"); } catch (e) { loadError = e; }

function extractScripts(src) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let m;
  while ((m = re.exec(src))) {
    if (/\bsrc\s*=/.test(m[1])) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(m[1]);
    if (type && !/^(text\/javascript|application\/javascript|module)$/i.test(type[1])) continue;
    out.push(m[2]);
  }
  return out;
}
const scripts = html ? extractScripts(html) : [];
const mainScript = scripts.find(s => s.includes(BEGIN)) ||
  scripts.slice().sort((a, b) => b.length - a.length)[0] || "";

function extractPure(src) {
  const i = src.indexOf(BEGIN);
  const j = src.indexOf(END);
  if (i < 0 || j < 0 || j < i) return null;
  return src.slice(i + BEGIN.length, j);
}
const pureText = html ? extractPure(html) : null;

// ---------------------------------------------------------------- Syntax
test("Syntax", "todo.html is readable", () => { if (loadError) throw loadError; });
test("Syntax", "at least one <script> block found", () => assert.ok(scripts.length > 0, "no <script> blocks"));
scripts.forEach((s, i) => {
  test("Syntax", `script #${i + 1} compiles (${s.length} chars)`, () => { new vm.Script(s, { filename: `script${i + 1}.js` }); });
});

// ---------------------------------------------------------------- Pure block
const API_NAMES = [
  "STATUSES", "PRIORITIES", "STATUS_IDS", "PRIORITY_IDS", "DEFAULT_PRIORITY",
  "REPEATS", "REPEAT_IDS", "BACKUP_APP", "BACKUP_VERSION", "MAX_TITLE",
  "escapeHtml", "validDate", "todayStr", "isOverdue", "newId", "optionsHtml", "byPriority",
  "addDays", "addMonths", "dayOfWeek", "formatDue",
  "normalizeTasks", "buildBackup", "parseBackup", "mergeTasks",
  "stepDate", "nextDueDate", "firstDue", "spawnNext",
  "parseQuickAdd", "describeQuickAdd",
  "isPastDue", "matchesFilter", "matchesQuery", "filterCounts", "byDueThenPriority", "pageTitle"
];
let api = {};
let pureError = null;
if (pureText === null) {
  pureError = new Error("PURE FUNCTIONS markers not found in todo.html");
} else {
  try {
    const exportLine = "\n;globalThis.__api = {" +
      API_NAMES.map(n => `${n}: (typeof ${n} !== "undefined" ? ${n} : undefined)`).join(",") + "};";
    const ctx = vm.createContext({});
    vm.runInContext(pureText + exportLine, ctx, { filename: "pure-block.js", timeout: 5000 });
    api = ctx.__api || {};
  } catch (e) { pureError = e; }
}
function fn(name) {
  if (pureError) throw new Error("pure block failed to load: " + pureError.message);
  const f = api[name];
  if (typeof f !== "function") throw new Error(`${name} is not defined as a function in the pure block`);
  return f;
}
function val(name) {
  if (pureError) throw new Error("pure block failed to load: " + pureError.message);
  if (api[name] === undefined) throw new Error(`${name} is not defined in the pure block`);
  return api[name];
}

test("Purity", "pure block markers present", () => assert.ok(pureText !== null, "markers missing"));
test("Purity", "pure block evaluates in a bare vm context", () => { if (pureError) throw pureError; });
for (const bad of ["document.", "window.", "localStorage", "state.", "els."]) {
  test("Purity", `pure block does not contain "${bad}"`, () => {
    if (pureText === null) throw new Error("markers missing");
    assert.ok(!pureText.includes(bad), `found "${bad}" in pure block`);
  });
}
// Remove the body of a named function (declaration or const arrow/function) so the
// §0 exceptions (todayStr, newId may use Date) can be excluded from the Date.now() check.
function stripFunction(src, name) {
  const re = new RegExp(`(function\\s+${name}\\s*\\(|(const|let|var)\\s+${name}\\s*=)`);
  const m = re.exec(src);
  if (!m) return src;
  const open = src.indexOf("{", m.index);
  const nl = src.indexOf("\n", m.index);
  if (open < 0 || (m[2] && nl >= 0 && nl < open)) { // one-line arrow without braces
    return src.slice(0, m.index) + src.slice(nl < 0 ? src.length : nl);
  }
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(0, m.index) + src.slice(i + 1);
  }
  return src;
}
test("Purity", 'pure block does not call "Date.now()" outside todayStr/newId (spec §0)', () => {
  if (pureText === null) throw new Error("markers missing");
  const rest = stripFunction(stripFunction(pureText, "todayStr"), "newId");
  assert.ok(!/Date\.now\s*\(/.test(rest), "found Date.now() in pure block outside todayStr/newId");
});

// ---------------------------------------------------------------- A. Constants
test("Unit A: data model", "REPEATS / REPEAT_IDS / BACKUP_* / MAX_TITLE constants", () => {
  eq(val("REPEATS"), [
    { id: "", label: "No repeat" }, { id: "daily", label: "Daily" },
    { id: "weekdays", label: "Weekdays" }, { id: "weekly", label: "Weekly" },
    { id: "monthly", label: "Monthly" }
  ]);
  eq(val("REPEAT_IDS"), ["", "daily", "weekdays", "weekly", "monthly"]);
  assert.strictEqual(val("BACKUP_APP"), "my-todo");
  assert.strictEqual(val("BACKUP_VERSION"), 1);
  assert.strictEqual(val("MAX_TITLE"), 200);
});

// ---------------------------------------------------------------- A. validDate / normalizeTasks
const task = (id, title, status = "todo", priority = "medium", due = "", repeat = "") =>
  ({ id, title, status, priority, due, repeat });

test("Unit A: data model", 'validDate("2026-02-30") -> ""', () => assert.strictEqual(fn("validDate")("2026-02-30"), ""));
test("Unit A: data model", 'validDate("2026-12-10") -> "2026-12-10"', () => assert.strictEqual(fn("validDate")("2026-12-10"), "2026-12-10"));
test("Unit A: data model", 'validDate("2026-1-5") -> ""', () => assert.strictEqual(fn("validDate")("2026-1-5"), ""));
test("Unit A: data model", 'validDate(null) -> ""', () => assert.strictEqual(fn("validDate")(null), ""));
test("Unit A: data model", 'validDate("2026-13-01") -> "" (§1)', () => assert.strictEqual(fn("validDate")("2026-13-01"), ""));
test("Unit A: data model", 'normalizeTasks("x") -> {tasks:[], skipped:0}', () => eq(fn("normalizeTasks")("x"), { tasks: [], skipped: 0 }));
test("Unit A: data model", "normalizeTasks cleans every field and drops unknown fields", () => {
  eq(fn("normalizeTasks")([{ id: "a", title: " Hi ", status: "bogus", priority: "x", due: "2026-13-01", repeat: "yearly", extra: 1 }]),
    { tasks: [task("a", "Hi", "todo", "medium", "", "")], skipped: 0 });
});
test("Unit A: data model", "normalizeTasks forces repeat \"\" on done tasks", () => {
  eq(fn("normalizeTasks")([{ id: "a", title: "x", status: "done", repeat: "daily" }]),
    { tasks: [task("a", "x", "done", "medium", "", "")], skipped: 0 });
});
test("Unit A: data model", "normalizeTasks skips invalid ids/titles/null and duplicate ids (first wins)", () => {
  eq(fn("normalizeTasks")([{ id: "", title: "x" }, { id: "b", title: "   " }, { id: "c" }, null, { id: "d", title: "ok" }, { id: "d", title: "dup" }]),
    { tasks: [task("d", "ok")], skipped: 5 });
});
test("Unit A: data model", "normalizeTasks truncates a 250-char title to 200", () => {
  const r = plain(fn("normalizeTasks")([{ id: "a", title: "y".repeat(250) }]));
  assert.strictEqual(r.tasks[0].title, "y".repeat(200));
  assert.strictEqual(r.skipped, 0);
});
test("Unit A: data model", "normalizeTasks: old data without repeat loads with repeat \"\"", () => {
  eq(fn("normalizeTasks")([{ id: "a", title: "Old", status: "doing", priority: "high", due: "2026-12-01" }]),
    { tasks: [task("a", "Old", "doing", "high", "2026-12-01", "")], skipped: 0 });
});

// ---------------------------------------------------------------- A. Backup and restore
const NEWER = "This backup was made by a newer version of the app.";
const NOT_BACKUP = "This doesn't look like a My To-Do backup file.";
const BAD_JSON = "This file isn't valid JSON.";
const bk = task("a", "Backup me", "doing", "high", "2026-12-11", "weekly");

test("Unit A: backup/restore", "buildBackup shape", () => {
  eq(fn("buildBackup")([bk], "2026-12-10T01:02:03.000Z"),
    { app: "my-todo", version: 1, exportedAt: "2026-12-10T01:02:03.000Z", tasks: [bk] });
});
test("Unit A: backup/restore", "buildBackup copies exactly the 6 fields", () => {
  eq(fn("buildBackup")([{ ...bk, extra: 1 }], "x").tasks, [bk]);
});
test("Unit A: backup/restore", "buildBackup -> JSON.stringify -> parseBackup round-trips", () => {
  const text = JSON.stringify(fn("buildBackup")([bk], "2026-12-10T01:02:03.000Z"));
  eq(fn("parseBackup")(text), { ok: true, tasks: [bk], skipped: 0, exportedAt: "2026-12-10" });
});
test("Unit A: backup/restore", 'parseBackup("not json") -> invalid JSON error', () => {
  eq(fn("parseBackup")("not json"), { ok: false, error: BAD_JSON });
});
test("Unit A: backup/restore", "parseBackup('{\"foo\":1}') -> not-a-backup error", () => {
  eq(fn("parseBackup")('{"foo":1}'), { ok: false, error: NOT_BACKUP });
});
test("Unit A: backup/restore", "parseBackup(app:\"other\") -> not-a-backup error", () => {
  eq(fn("parseBackup")('{"app":"other","version":1,"tasks":[]}'), { ok: false, error: NOT_BACKUP });
});
test("Unit A: backup/restore", "parseBackup(version 2) -> newer-version error", () => {
  eq(fn("parseBackup")('{"app":"my-todo","version":2,"tasks":[]}'), { ok: false, error: NEWER });
});
test("Unit A: backup/restore", "parseBackup(missing version) -> newer-version error (§2 rule 3)", () => {
  eq(fn("parseBackup")('{"app":"my-todo","tasks":[]}'), { ok: false, error: NEWER });
});
test("Unit A: backup/restore", "parseBackup(version 1, tasks []) -> ok, tasks []", () => {
  const r = plain(fn("parseBackup")('{"app":"my-todo","version":1,"tasks":[]}'));
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.tasks, []);
  assert.strictEqual(r.skipped, 0);
});
test("Unit A: backup/restore", "parseBackup(bare array) -> ok, 1 task, exportedAt \"\"", () => {
  eq(fn("parseBackup")('[{"id":"a","title":"x"}]'), { ok: true, tasks: [task("a", "x")], skipped: 0, exportedAt: "" });
});
test("Unit A: backup/restore", "mergeTasks: file wins, added at front, in-place updates, kept", () => {
  const A1 = task("A", "Alpha"), B1 = task("B", "Bravo"), B2 = task("B", "Bravo", "done", "high"),
    C = task("C", "Charlie"), D = task("D", "Delta", "doing", "low", "2026-12-12", "daily");
  eq(fn("mergeTasks")([A1, B1, D], [B2, C, { ...D }]),
    { tasks: [C, A1, B2, D], added: 1, updated: 1, unchanged: 1, kept: 1 });
});

// ---------------------------------------------------------------- A. Repeat maths
const simple = (name, args, expected) =>
  test("Unit A: repeat maths", `${name}(${args.map(a => JSON.stringify(a)).join(", ")}) -> ${JSON.stringify(expected)}`,
    () => assert.strictEqual(fn(name)(...args), expected));
simple("addMonths", ["2027-01-31", 1], "2027-02-28");
simple("addMonths", ["2028-01-31", 1], "2028-02-29");
simple("addDays", ["2026-12-31", 1], "2027-01-01");
simple("dayOfWeek", ["2026-12-10"], 4);
[
  ["2026-12-10", "daily", "2026-12-11"], ["2026-12-05", "daily", "2026-12-11"], ["", "daily", "2026-12-11"], ["2026-12-20", "daily", "2026-12-21"],
  ["2026-12-10", "weekly", "2026-12-17"], ["2026-12-07", "weekly", "2026-12-14"], ["2026-11-01", "weekly", "2026-12-13"], ["", "weekly", "2026-12-17"],
  ["2026-12-10", "monthly", "2027-01-10"], ["2027-01-31", "monthly", "2027-02-28"], ["2028-01-31", "monthly", "2028-02-29"],
  ["2026-10-31", "monthly", "2026-12-31"], ["2026-12-31", "monthly", "2027-01-31"], ["", "monthly", "2027-01-10"],
  ["2026-12-10", "weekdays", "2026-12-11"], ["2026-12-11", "weekdays", "2026-12-14"], ["2026-12-12", "weekdays", "2026-12-14"], ["", "weekdays", "2026-12-11"],
  ["2026-12-10", "", ""]
].forEach(([due, rep, exp]) => simple("nextDueDate", [due, rep, T], exp));
simple("nextDueDate", ["", "weekdays", "2026-12-11"], "2026-12-14");
simple("firstDue", ["", T], "");
simple("firstDue", ["daily", T], T);
simple("firstDue", ["weekdays", "2026-12-12"], "2026-12-14");
simple("firstDue", ["weekdays", "2026-12-14"], "2026-12-14");
test("Unit A: repeat maths", "spawnNext(monthly Rent) -> next todo copy due 2027-01-10", () => {
  eq(fn("spawnNext")({ id: "a", title: "Rent", status: "doing", priority: "high", due: "2026-12-10", repeat: "monthly" }, T, "z"),
    { id: "z", title: "Rent", status: "todo", priority: "high", due: "2027-01-10", repeat: "monthly" });
});
simple("formatDue", ["2026-12-11", T], "Fri 11 Dec");
simple("formatDue", ["2027-01-01", T], "Fri 1 Jan 2027");
simple("formatDue", ["2027-01-10", T], "Sun 10 Jan 2027");

// ---------------------------------------------------------------- B. parseQuickAdd
const q = (title, due = "", priority = "", repeat = "") => ({ title, due, priority, repeat });
const QA = [
  [1, "Call vendor fri !high", q("Call vendor", "2026-12-11", "high")],
  [2, "Call vendor", q("Call vendor")],
  [3, "  Call   vendor  ", q("Call vendor")],
  [4, "", q("")],
  [5, "Monday meeting notes", q("Monday meeting notes")],
  [6, "Meeting notes monday", q("Meeting notes", "2026-12-14")],
  [7, "Report thu", q("Report", "2026-12-17")],
  [7, "Report THURSDAY", q("Report", "2026-12-17")],
  [7, "Report sat", q("Report", "2026-12-12")],
  [7, "Report wed", q("Report", "2026-12-16")],
  [8, "Pay today", q("Pay", "2026-12-10")],
  [8, "Pay tomorrow", q("Pay", "2026-12-11")],
  [8, "Pay tmr", q("Pay", "2026-12-11")],
  [9, "Plan next week", q("Plan", "2026-12-14")],
  [9, "Plan Next Week", q("Plan", "2026-12-14")],
  [10, "Call next fri", q("Call", "2026-12-11")],
  [11, "Party 15 dec", q("Party", "2026-12-15")],
  [11, "Party dec 15", q("Party", "2026-12-15")],
  [11, "Party 15/12", q("Party", "2026-12-15")],
  [11, "Party December 15", q("Party", "2026-12-15")],
  [11, "Party 15th dec", q("Party", "2026-12-15")],
  [12, "Party 10/12", q("Party", "2026-12-10")],
  [12, "Party 9 dec", q("Party", "2027-12-09")],
  [12, "New year 1/1", q("New year", "2027-01-01")],
  [12, "Report sept 5", q("Report", "2027-09-05")],
  [13, "Taxes 31 feb", q("Taxes 31 feb")],
  [13, "Leap 29/2", q("Leap 29/2")],
  [13, "Thing 31/4", q("Thing 31/4")],
  [13, "Thing 12/15", q("Thing 12/15")],
  [13, "Thing 32/1", q("Thing 32/1")],
  [14, "Leap 29/2/2028", q("Leap", "2028-02-29")],
  [14, "Old 15/12/2025", q("Old", "2025-12-15")],
  [15, "Fix bug !h", q("Fix bug", "", "high")],
  [15, "Fix bug !med", q("Fix bug", "", "medium")],
  [15, "Fix bug !LOW", q("Fix bug", "", "low")],
  [15, "Fix bug !m", q("Fix bug", "", "medium")],
  [15, "Fix bug !l", q("Fix bug", "", "low")],
  [16, "Fix !high bug", q("Fix bug", "", "high")],
  [16, "a !low !high", q("a", "", "high")],
  [17, "!high", q("!high")],
  [17, "tomorrow", q("tomorrow")],
  [17, "every mon", q("every mon")],
  [17, "by fri", q("by fri")],
  [18, "Standup daily", q("Standup", "", "", "daily")],
  [18, "Standup every day", q("Standup", "", "", "daily")],
  [18, "Review weekly", q("Review", "", "", "weekly")],
  [18, "Gym every week", q("Gym", "", "", "weekly")],
  [18, "Rent monthly", q("Rent", "", "", "monthly")],
  [18, "Rent every month", q("Rent", "", "", "monthly")],
  [18, "Timesheet weekdays", q("Timesheet", "", "", "weekdays")],
  [18, "Timesheet every weekday", q("Timesheet", "", "", "weekdays")],
  [19, "Water plants every mon", q("Water plants", "2026-12-14", "", "weekly")],
  [19, "Team sync every thursday", q("Team sync", "2026-12-17", "", "weekly")],
  [20, "Rent monthly 1/1 !high", q("Rent", "2027-01-01", "high", "monthly")],
  [20, "Rent 1/1 monthly", q("Rent", "2027-01-01", "", "monthly")],
  [21, "Meet fri mon", q("Meet fri", "2026-12-14")],
  [21, "x weekly daily", q("x weekly", "", "", "daily")],
  [21, "x every mon fri", q("x every mon", "2026-12-11")],
  [22, "Call vendor by fri", q("Call vendor", "2026-12-11")],
  [22, "Ship on 15/12", q("Ship", "2026-12-15")],
  [22, "Report due tomorrow", q("Report", "2026-12-11")],
  [22, "Rent due 1/1 monthly", q("Rent", "2027-01-01", "", "monthly")],
  [22, "Turn on tv", q("Turn on tv")],
  [23, "Call vendor, fri", q("Call vendor", "2026-12-11")],
  [23, "Call fri.", q("Call fri.")],
  [23, "Fridays off", q("Fridays off")],
  [24, "Daily standup", q("Daily standup")],
  [24, "Every day counts", q("Every day counts")],
  [24, "Next week plan", q("Next week plan")],
  [24, "Lunch next", q("Lunch next")],
  [25, "Email !h boss tomorrow", q("Email boss", "2026-12-11", "high")]
];
for (const [n, input, expected] of QA) {
  test("Unit B: parseQuickAdd", `#${n} ${JSON.stringify(input)}`, () => eq(fn("parseQuickAdd")(input, T), expected));
}

// ---------------------------------------------------------------- B. describeQuickAdd
[
  ["Call vendor fri !high", "Will add “Call vendor” · due Fri 11 Dec · High priority"],
  ["Call vendor", ""],
  // Review fix #6 (intentional change): a parsed repeat with no date now previews the firstDue date it will get.
  ["Timesheet weekdays", "Will add “Timesheet” · due Thu 10 Dec · repeats on weekdays"],
  ["New year 1/1", "Will add “New year” · due Fri 1 Jan 2027"]
].forEach(([input, exp]) => {
  test("Unit B: describeQuickAdd", `${JSON.stringify(input)} -> ${JSON.stringify(exp)}`,
    () => assert.strictEqual(fn("describeQuickAdd")(fn("parseQuickAdd")(input, T), T), exp));
});

// ---------------------------------------------------------------- B. Views, search, title
const FIX = [
  task("a", "Call vendor", "todo", "medium", "2026-12-09"),
  task("b", "Write report", "doing", "medium", "2026-12-10"),
  task("c", "Book room", "todo", "medium", "2026-12-11"),
  task("d", "Plan sprint", "todo", "medium", "2026-12-17"),
  task("e", "Team lunch", "todo", "medium", "2026-12-18"),
  task("f", "Old chore", "done", "medium", "2026-12-01"),
  task("g", "Someday idea", "todo", "medium", "")
];
const VIEW_EXPECT = {
  today: ["a", "b"], overdue: ["a"], upcoming: ["c", "d"], todo: ["a", "c", "d", "e", "g"],
  doing: ["b"], done: ["f"], all: ["a", "b", "c", "d", "e", "f", "g"]
};
for (const [f, ids] of Object.entries(VIEW_EXPECT)) {
  test("Unit B: views/search", `matchesFilter "${f}" -> {${ids.join(",")}}`, () => {
    const m = fn("matchesFilter");
    assert.deepStrictEqual(FIX.filter(t => m(t, f, T)).map(t => t.id), ids);
  });
}
test("Unit B: views/search", "isPastDue on fixture -> {a}", () => {
  const p = fn("isPastDue");
  assert.deepStrictEqual(FIX.filter(t => p(t, T)).map(t => t.id), ["a"]);
});
test("Unit B: views/search", 'filterCounts(fixture, "", T)', () => {
  eq(fn("filterCounts")(FIX, "", T), { all: 7, todo: 5, doing: 1, done: 1, today: 2, upcoming: 2, overdue: 1 });
});
test("Unit B: views/search", 'filterCounts(fixture, "VEND", T)', () => {
  eq(fn("filterCounts")(FIX, "VEND", T), { all: 1, todo: 1, doing: 0, done: 0, today: 1, upcoming: 0, overdue: 1 });
});
test("Unit B: views/search", 'matchesQuery({title:"Call Vendor"}, " vend ") -> true', () =>
  assert.strictEqual(fn("matchesQuery")({ title: "Call Vendor" }, " vend "), true));
test("Unit B: views/search", 'matchesQuery(x, "") -> true', () =>
  assert.strictEqual(fn("matchesQuery")({ title: "Anything" }, ""), true));
test("Unit B: views/search", 'matchesQuery non-match -> false', () =>
  assert.strictEqual(fn("matchesQuery")({ title: "Call Vendor" }, "zzz"), false));
test("Unit B: views/search", 'pageTitle(2) -> "(2) My To-Do"', () => assert.strictEqual(fn("pageTitle")(2), "(2) My To-Do"));
test("Unit B: views/search", 'pageTitle(0) -> "My To-Do"', () => assert.strictEqual(fn("pageTitle")(0), "My To-Do"));
test("Unit B: views/search", 'fixture title: pageTitle(count of isOverdue) -> "(2) My To-Do"', () => {
  const o = fn("isOverdue");
  assert.strictEqual(fn("pageTitle")(FIX.filter(t => o(t, T)).length), "(2) My To-Do");
});
test("Unit B: views/search", "byDueThenPriority: 12-09 sorts before 12-10", () => {
  const c = fn("byDueThenPriority");
  assert.ok(c(task("x", "x", "todo", "low", "2026-12-09"), task("y", "y", "todo", "high", "2026-12-10")) < 0);
  assert.ok(c(task("y", "y", "todo", "high", "2026-12-10"), task("x", "x", "todo", "low", "2026-12-09")) > 0);
});
test("Unit B: views/search", "byDueThenPriority: no-due goes last", () => {
  const c = fn("byDueThenPriority");
  assert.ok(c(task("x", "x", "todo", "high", ""), task("y", "y", "todo", "low", "2027-12-31")) > 0);
  assert.ok(c(task("y", "y", "todo", "low", "2027-12-31"), task("x", "x", "todo", "high", "")) < 0);
  const sorted = [task("g", "g", "todo", "high", ""), task("b", "b"), task("a", "a", "todo", "medium", "2026-12-09")]
    .map((t, i) => (i === 1 ? { ...t, due: "2026-12-10" } : t)).sort(c).map(t => t.id);
  assert.deepStrictEqual(sorted, ["a", "b", "g"]);
});
test("Unit B: views/search", "byDueThenPriority: equal dates fall back to byPriority", () => {
  const c = fn("byDueThenPriority"), bp = fn("byPriority");
  for (const due of ["2026-12-10", ""]) {
    const hi = task("h", "h", "todo", "high", due), lo = task("l", "l", "todo", "low", due);
    assert.ok(bp(hi, lo) !== 0, "byPriority should distinguish high and low");
    assert.strictEqual(Math.sign(c(hi, lo)), Math.sign(bp(hi, lo)), `due=${JSON.stringify(due)}`);
    assert.strictEqual(Math.sign(c(lo, hi)), Math.sign(bp(lo, hi)), `due=${JSON.stringify(due)}`);
  }
});

// ---------------------------------------------------------------- Integration (fake DOM)
const INT = "Integration (fake DOM)";
const MALICIOUS = "<img src=x onerror=alert(1)>";
// Old-format saved data (no repeat field) plus one weekly task.
const INT_FIXTURE = [
  { id: "i1", title: "Urgent fix", status: "todo", priority: "high", due: "2026-12-05" },
  { id: "i2", title: "Weekly review", status: "todo", priority: "medium", due: "2026-12-14", repeat: "weekly" },
  { id: "i3", title: "Finished report", status: "done", priority: "low", due: "2026-12-01" },
  { id: "i4", title: MALICIOUS, status: "todo", priority: "low", due: "" },
  { id: "i5", title: "Due today thing", status: "doing", priority: "medium", due: "2026-12-10" }
];
const INT_OVERDUE = 2; // i1 (past) and i5 (today) per isOverdue: not done and due <= today

function makeEnv(storage) {
  const registry = [];
  const downloads = [];
  const blobs = [];
  const docHandlers = {};
  const winHandlers = {};

  function makeClassList(el) {
    const set = new Set();
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      toggle: (c, force) => { const on = force === undefined ? !set.has(c) : !!force; on ? set.add(c) : set.delete(c); return on; },
      contains: c => set.has(c),
      replace: (a, b) => { if (set.has(a)) { set.delete(a); set.add(b); } },
      get value() { return [...set].join(" "); },
      _set: set, _el: el
    };
  }
  function makeEl(tag = "div", id = "") {
    const attrs = {};
    const el = {
      tagName: String(tag).toUpperCase(), nodeName: String(tag).toUpperCase(), id,
      innerHTML: "", textContent: "", innerText: "", value: "", hidden: false, disabled: false, checked: false,
      href: "", download: "", type: "", title: "", placeholder: "", files: [], isConnected: true,
      style: {}, dataset: {}, children: [], childNodes: [], parentNode: null, parentElement: null,
      offsetWidth: 0, offsetHeight: 0, scrollTop: 0,
      handlers: {}, clicks: 0, focused: 0,
      addEventListener(type, h) { (this.handlers[type] = this.handlers[type] || []).push(h); },
      removeEventListener(type, h) { this.handlers[type] = (this.handlers[type] || []).filter(x => x !== h); },
      dispatchEvent() { return true; },
      querySelector(sel) { return selectOne(sel); },
      querySelectorAll() { return []; },
      getElementsByClassName() { return []; },
      getElementsByTagName() { return []; },
      closest() { return null; },
      matches() { return false; },
      contains() { return false; },
      focus() { this.focused++; env.document.activeElement = this; },
      blur() {}, select() {}, scrollIntoView() {}, setSelectionRange() {},
      click() { this.clicks++; if (this.tagName === "A") downloads.push({ download: this.download, href: this.href }); (this.handlers.click || []).forEach(h => h(fakeEvent(this))); },
      setAttribute(k, v) { attrs[k] = String(v); if (k === "id") this.id = String(v); },
      getAttribute(k) { return k in attrs ? attrs[k] : null; },
      removeAttribute(k) { delete attrs[k]; },
      hasAttribute(k) { return k in attrs; },
      toggleAttribute(k, force) { const on = force === undefined ? !(k in attrs) : !!force; on ? (attrs[k] = "") : delete attrs[k]; return on; },
      appendChild(c) { this.children.push(c); return c; },
      append(...c) { this.children.push(...c); },
      prepend(...c) { this.children.unshift(...c); },
      insertBefore(c) { this.children.push(c); return c; },
      removeChild(c) { return c; },
      remove() {}, replaceChildren() { this.children = []; this.innerHTML = ""; },
      insertAdjacentHTML(_p, h) { this.innerHTML += h; },
      getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
      _attrs: attrs
    };
    el.classList = makeClassList(el);
    Object.defineProperty(el, "className", {
      get() { return el.classList.value; },
      set(v) { el.classList._set.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => el.classList._set.add(c)); }
    });
    registry.push(el);
    return el;
  }
  const byId = new Map();
  function getById(id) {
    if (!byId.has(id)) byId.set(id, makeEl("div", id));
    return byId.get(id);
  }
  function selectOne(sel) {
    const m = /^#([\w-]+)$/.exec(String(sel).trim());
    return m ? getById(m[1]) : makeEl("div");
  }
  function fakeEvent(target, extra = {}) {
    return { type: "click", target, currentTarget: target, defaultPrevented: false, key: "", repeat: false,
      preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {}, ...extra };
  }

  const body = makeEl("body");
  const documentElement = makeEl("html");
  const document = {
    title: "My To-Do", body, documentElement, head: makeEl("head"), activeElement: body, visibilityState: "visible", hidden: false,
    readyState: "complete",
    getElementById: getById,
    querySelector: selectOne,
    querySelectorAll: () => [],
    getElementsByClassName: () => [],
    createElement: tag => makeEl(tag),
    createTextNode: t => ({ textContent: t }),
    createDocumentFragment: () => makeEl("fragment"),
    addEventListener(type, h) { (docHandlers[type] = docHandlers[type] || []).push(h); },
    removeEventListener() {}
  };
  const localStorage = {
    _data: { ...storage },
    getItem(k) { return Object.prototype.hasOwnProperty.call(this._data, k) ? this._data[k] : null; },
    setItem(k, v) { this._data[k] = String(v); },
    removeItem(k) { delete this._data[k]; },
    clear() { this._data = {}; },
    key(i) { return Object.keys(this._data)[i] || null; },
    get length() { return Object.keys(this._data).length; }
  };
  class Blob {
    constructor(parts = [], opts = {}) { this._text = parts.map(String).join(""); this.type = opts.type || ""; this.size = this._text.length; blobs.push(this); }
    text() { return Promise.resolve(this._text); }
  }
  let urlN = 0;
  const URL = { createObjectURL: b => { b._url = "blob:fake/" + (++urlN); return b._url; }, revokeObjectURL() {} };
  const mq = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

  const env = {
    document, localStorage, Blob, URL, console,
    matchMedia: mq,
    navigator: { userAgent: "node-fake", language: "en-SG", clipboard: { writeText: () => Promise.resolve() } },
    location: { href: "file:///todo.html", protocol: "file:", hash: "", search: "" },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, queueMicrotask: f => Promise.resolve().then(f),
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    CSS: { escape: s => String(s).replace(/["\\]/g, "\\$&") },
    addEventListener(type, h) { (winHandlers[type] = winHandlers[type] || []).push(h); },
    removeEventListener() {},
    HTMLElement: function HTMLElement() {}, Element: function Element() {}, Node: function Node() {},
    Event: function Event(type) { this.type = type; },
    _registry: registry, _downloads: downloads, _blobs: blobs, _byId: byId, _docHandlers: docHandlers, fakeEvent
  };
  env.window = env;
  env.self = env;
  env.globalThis = env;
  return env;
}

// Fix "now" at local noon on the reference date so todayStr() returns T.
const FIXED_NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();
const FAKE_DATE_SRC = `(() => { const R = Date; const N = ${FIXED_NOW};
  class D extends R { constructor(...a) { if (a.length === 0) super(N); else super(...a); } static now() { return N; } }
  globalThis.Date = D; })();`;

function bootApp(storage) {
  const env = makeEnv(storage);
  const ctx = vm.createContext(env);
  vm.runInContext(FAKE_DATE_SRC, ctx);
  let error = null;
  try { vm.runInContext(mainScript, ctx, { filename: "main-script.js", timeout: 5000 }); }
  catch (e) { error = e; }
  const peek = expr => { try { return vm.runInContext(expr, ctx); } catch (e) { return undefined; } };
  return { env, ctx, error, peek };
}
function allHtml(env) { return env._registry.map(e => (typeof e.innerHTML === "string" ? e.innerHTML : "")).join("\n"); }
function liSegments(htmlText) {
  return htmlText.split(/(?=<li\b)/i).filter(s => /^<li\b/i.test(s)).map(s => {
    const end = s.search(/<\/li>/i);
    return end >= 0 ? s.slice(0, end) : s;
  });
}
function segFor(htmlText, needle) {
  return liSegments(htmlText).find(s => s.includes(needle));
}

let app = null;
let appSkip = null;
function getApp() {
  if (app || appSkip) { if (appSkip) skip(appSkip); return app; }
  if (!mainScript) { appSkip = "no main script found"; skip(appSkip); }
  try { new vm.Script(mainScript); } catch (e) { appSkip = "main script does not compile: " + e.message; skip(appSkip); }
  // Pass 1: discover STORAGE_KEY with empty storage.
  const probe = bootApp({});
  const key = probe.peek('typeof STORAGE_KEY !== "undefined" ? STORAGE_KEY : undefined');
  if (typeof key !== "string") {
    appSkip = "could not discover STORAGE_KEY" + (probe.error ? " (script threw in fake DOM: " + probe.error.message + ")" : "");
    skip(appSkip);
  }
  // Pass 2: seed with fixture.
  const a = bootApp({ [key]: JSON.stringify(INT_FIXTURE) });
  if (a.error) { appSkip = "main script threw in fake DOM: " + (a.error && a.error.message); skip(appSkip); }
  // Make sure a render happened with the seeded state.
  const r = a.peek("typeof render");
  if (r === "function") { try { vm.runInContext("render()", a.ctx); } catch (e) { appSkip = "render() threw in fake DOM: " + e.message; skip(appSkip); } }
  a.key = key;
  app = a;
  return app;
}
function renderedHtml() {
  const a = getApp();
  const h = allHtml(a.env);
  if (!/<li\b/i.test(h)) throw new Error("render produced no <li> elements via innerHTML");
  return h;
}

test(INT, "main script loads in the fake DOM with seeded old-format data", () => { getApp(); });
test(INT, "old saved data without `repeat` loads (all tasks kept, repeat \"\")", () => {
  const a = getApp();
  const tasks = plain(a.peek('typeof state !== "undefined" ? state.tasks : undefined'));
  if (!Array.isArray(tasks)) skip("state.tasks not reachable from the vm context");
  assert.deepStrictEqual(tasks.map(t => t.id).sort(), INT_FIXTURE.map(t => t.id).sort());
  for (const t of tasks) {
    const src = INT_FIXTURE.find(f => f.id === t.id);
    assert.strictEqual(t.repeat, src.repeat || "", `repeat of ${t.id}`);
    assert.deepStrictEqual(Object.keys(t).sort(), ["due", "id", "priority", "repeat", "status", "title"], `fields of ${t.id}`);
  }
});
test(INT, "render: high-priority task shows a star", () => {
  const seg = segFor(renderedHtml(), "Urgent fix");
  assert.ok(seg, "no li for 'Urgent fix'");
  assert.ok(/★|&#9733;|&#x2605;|&starf;|&bigstar;/i.test(seg), "no ★ in high-priority task");
});
test(INT, "render: overdue task li has class `overdue`", () => {
  const seg = segFor(renderedHtml(), "Urgent fix");
  assert.ok(seg, "no li for 'Urgent fix'");
  assert.ok(/class\s*=\s*"[^"]*\boverdue\b/.test(seg), "missing overdue class");
});
test(INT, "render: repeating task has `repeat-icon`", () => {
  const seg = segFor(renderedHtml(), "Weekly review");
  assert.ok(seg, "no li for 'Weekly review'");
  assert.ok(/class\s*=\s*"[^"]*\brepeat-icon\b/.test(seg), "missing repeat-icon");
  assert.ok(/aria-label\s*=\s*"Repeats weekly"/.test(seg), 'missing aria-label="Repeats weekly"');
});
test(INT, "render: non-repeating open task has no `repeat-icon` but has a `.repeat` select", () => {
  const seg = segFor(renderedHtml(), "Urgent fix");
  assert.ok(seg, "no li for 'Urgent fix'");
  assert.ok(!/\brepeat-icon\b/.test(seg), "unexpected repeat-icon");
  assert.ok(/<select\b[^>]*class\s*=\s*"[^"]*\brepeat\b/.test(seg), "missing <select class=\"repeat\">");
});
test(INT, "render: done task has no `.repeat` select", () => {
  const seg = segFor(renderedHtml(), "Finished report");
  assert.ok(seg, "no li for 'Finished report' (done tasks should show in the All view)");
  assert.ok(!/<select\b[^>]*class\s*=\s*"[^"]*\brepeat\b/.test(seg), "done task renders a .repeat select");
});
test(INT, 'render: every li.task has tabindex="-1"', () => {
  const tags = (renderedHtml().match(/<li\b[^>]*>/gi) || []).filter(t => /class\s*=\s*"[^"]*\btask\b/.test(t));
  assert.ok(tags.length >= INT_FIXTURE.length, `expected >= ${INT_FIXTURE.length} li.task, found ${tags.length}`);
  for (const t of tags) assert.ok(/tabindex\s*=\s*"-1"/.test(t), "li without tabindex=-1: " + t);
});
test(INT, "render: malicious title is escaped", () => {
  const h = renderedHtml();
  assert.ok(!h.includes("<img"), "raw <img found in render output");
  assert.ok(h.includes("&lt;img src=x onerror=alert(1)&gt;"), "escaped title not found in render output");
});
test(INT, `document.title shows the overdue count "(${INT_OVERDUE}) My To-Do"`, () => {
  const a = getApp();
  assert.strictEqual(a.env.document.title, `(${INT_OVERDUE}) My To-Do`);
});

function trigger(a, btnId, fnName) {
  const el = a.env._byId.get(btnId);
  const before = a.env._blobs.length;
  const hs = el ? [...(el.handlers.click || [])] : [];
  if (el && typeof el.onclick === "function") hs.push(el.onclick);
  if (hs.length) hs.forEach(h => h.call(el, a.env.fakeEvent(el)));
  else if (a.peek(`typeof ${fnName}`) === "function") vm.runInContext(`${fnName}()`, a.ctx);
  else throw new Error(`no click handler on #${btnId} and no ${fnName}() function`);
  const blob = a.env._blobs.slice(before).pop();
  if (!blob) throw new Error(`#${btnId} did not create a Blob`);
  return { blob, download: a.env._downloads[a.env._downloads.length - 1] };
}
test(INT, "backup download is valid JSON matching buildBackup's shape", () => {
  const a = getApp();
  const { blob, download } = trigger(a, "backup-btn", "backupTasks");
  const data = JSON.parse(blob._text);
  assert.strictEqual(data.app, "my-todo");
  assert.strictEqual(data.version, 1);
  assert.ok(typeof data.exportedAt === "string" && !isNaN(Date.parse(data.exportedAt)), "exportedAt is not an ISO date");
  assert.deepStrictEqual(Object.keys(data).sort(), ["app", "exportedAt", "tasks", "version"]);
  const tasks = plain(a.peek("state.tasks"));
  assert.deepStrictEqual(data.tasks, tasks);
  const bb = a.peek('typeof buildBackup === "function" ? buildBackup : undefined');
  if (bb) assert.deepStrictEqual(data, plain(bb(a.peek("state.tasks"), data.exportedAt)));
  if (download) assert.strictEqual(download.download, "todo-backup-2026-12-10.json");
});
test(INT, 'export text contains "Repeat: Weekly" for the weekly task', () => {
  const a = getApp();
  const { blob } = trigger(a, "export-btn", "exportText");
  const line = blob._text.split(/\r?\n/).find(l => l.includes("Weekly review")) || "";
  const idx = blob._text.indexOf("Weekly review");
  assert.ok(idx >= 0, "weekly task not in export");
  assert.ok(line.includes("Repeat: Weekly") || blob._text.slice(idx, idx + 300).includes("Repeat: Weekly"), "no 'Repeat: Weekly' near the weekly task");
  const done = blob._text.split(/\r?\n/).find(l => l.includes("Finished report")) || "";
  assert.ok(!done.includes("Repeat:"), "done task should not export a Repeat part");
});

// ---------------------------------------------------------------- Regression (review fixes)
const REG = "Regression (review fixes)";
// #1 Year floor: dates must be from 1900 on.
test(REG, "#1 validDate rejects 0000-01-01 and 1899-12-31, accepts 1900-01-01 and 9999-12-31", () => {
  const v = fn("validDate");
  assert.strictEqual(v("0000-01-01"), "");
  assert.strictEqual(v("1899-12-31"), "");
  assert.strictEqual(v("1900-01-01"), "1900-01-01");
  assert.strictEqual(v("9999-12-31"), "9999-12-31");
});
test(REG, "#1 quick add D/M/YYYY before 1900 is not a date token", () => {
  eq(fn("parseQuickAdd")("Old 1/1/1899", T), q("Old 1/1/1899"));
  eq(fn("parseQuickAdd")("Old 1/1/1900", T), q("Old", "1900-01-01"));
});
test(REG, "#1 normalizeTasks clears a year-0000 due date", () => {
  eq(fn("normalizeTasks")([{ id: "a", title: "x", due: "0000-01-01" }]).tasks[0].due, "");
});
test(REG, "#1 nextDueDate from 1900-01-01 is correct and fast (< 50 ms each)", () => {
  const nd = fn("nextDueDate");
  const exp = { daily: "2026-12-11", weekdays: "2026-12-11", weekly: "2026-12-14", monthly: "2027-01-01" };
  for (const r of Object.keys(exp)) {
    const t0 = process.hrtime.bigint();
    const got = nd("1900-01-01", r, T);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.strictEqual(got, exp[r], r);
    assert.ok(ms < 50, `${r} took ${ms.toFixed(1)} ms`);
  }
});
test(REG, "#1 nextDueDate parity with the SPEC §3 definition (2,000 random cases)", () => {
  const nd = fn("nextDueDate"), sd = fn("stepDate"), ad = fn("addDays");
  const naive = (base, r, today) => {
    if (r === "weekdays") { let d = base; do d = sd(d, r, 1); while (d <= today); return d; }
    for (let k = 1; ; k++) { const d = sd(base, r, k); if (d > today) return d; }
  };
  const todays = [T, "2026-12-12", "2026-12-13", "2028-02-29", "2027-01-31"];
  const reps = ["daily", "weekdays", "weekly", "monthly"];
  let seed = 7;
  const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 2000; i++) {
    const base = ad("2023-01-01", rnd(365 * 6)), r = reps[i % 4], today = todays[rnd(todays.length)];
    assert.strictEqual(nd(base, r, today), naive(base, r, today), `${base} ${r} ${today}`);
  }
});
// #2 Restore panel shows the backup's local date.
test(REG, "#2 localDateOf shows exportedAt as a local date; bad input gives \"\"", () => {
  const a = bootApp({});
  const f = a.peek('typeof localDateOf === "function" ? localDateOf : undefined');
  if (!f) skip("localDateOf not reachable");
  for (const iso of ["2026-12-09T20:00:00.000Z", "2026-12-10T01:02:03.000Z", "2026-12-10T23:30:00.000Z"]) {
    const d = new Date(iso);
    const exp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    assert.strictEqual(f(iso), exp, iso);
  }
  assert.strictEqual(f("not a date"), "");
});
// #3 Restore panel buttons survive re-renders.
test(REG, "#3 restore panel structure is not rebuilt by later renders in the same session", () => {
  const a = bootApp({ "my-todo-tasks": JSON.stringify(INT_FIXTURE) });
  if (a.error) skip("app threw: " + a.error.message);
  // The file has i1 renamed, so renaming i1 locally changes the merge counts (updated 1 -> unchanged 1).
  vm.runInContext('state.restore = { kind: "confirm", fileName: "b.json", tasks: [{ ...state.tasks.find(t => t.id === "i1"), title: "Renamed" }], skipped: 0, exportedAt: "", merge: null }; render();', a.ctx);
  const panel = a.env._byId.get("restore-panel");
  const before = panel.innerHTML;
  assert.ok(before.includes('data-restore="merge"'), "no Merge button");
  vm.runInContext('findTask("i1").title = "Renamed"; render();', a.ctx);
  assert.strictEqual(panel.innerHTML, before, "panel innerHTML (heading and buttons) was rewritten");
  assert.ok(/1 unchanged/.test(allHtml(a.env)), "panel text was not updated");
});
// #6 Repeat from the dropdown gives a start date.
test(REG, "#6 setRepeat on an undated task sets due = firstDue; an existing date is never changed", () => {
  const a = bootApp({ "my-todo-tasks": JSON.stringify(INT_FIXTURE) });
  if (a.error) skip("app threw: " + a.error.message);
  const due = id => a.peek(`findTask(${JSON.stringify(id)}).due`);
  vm.runInContext('setRepeat("i4", "weekdays")', a.ctx);
  assert.strictEqual(due("i4"), "2026-12-10");
  vm.runInContext('setRepeat("i4", "")', a.ctx);
  assert.strictEqual(due("i4"), "2026-12-10");
  vm.runInContext('setRepeat("i2", "monthly"); setRepeat("i1", "daily")', a.ctx);
  assert.strictEqual(due("i2"), "2026-12-14");
  assert.strictEqual(due("i1"), "2026-12-05");
});
test(REG, "#6 describeQuickAdd previews firstDue for a weekend weekdays repeat", () => {
  const sat = "2026-12-12";
  assert.strictEqual(fn("describeQuickAdd")(fn("parseQuickAdd")("Timesheet weekdays", sat), sat),
    "Will add “Timesheet” · due Mon 14 Dec · repeats on weekdays");
});

// ---------------------------------------------------------------- run
(async () => {
  for (const t of tests) {
    let status = "PASS", msg = "";
    try { await t.fn(); }
    catch (e) {
      if (e instanceof Skip) { status = "SKIP"; msg = e.message; }
      else { status = "FAIL"; msg = (e && e.message ? e.message : String(e)).split("\n").slice(0, 6).join("\n      "); }
    }
    results.push({ ...t, status, msg });
  }
  let cat = "";
  for (const r of results) {
    if (r.cat !== cat) { cat = r.cat; console.log(`\n== ${cat}`); }
    console.log(`${r.status}  ${r.name}${r.msg ? "\n      " + r.msg : ""}`);
  }
  const count = s => results.filter(r => r.status === s).length;
  console.log("\nSummary by category:");
  const cats = [...new Set(results.map(r => r.cat))];
  for (const c of cats) {
    const rs = results.filter(r => r.cat === c);
    const n = s => rs.filter(r => r.status === s).length;
    console.log(`  ${c.padEnd(26)} ${rs.length} tests: ${n("PASS")} pass, ${n("FAIL")} fail, ${n("SKIP")} skip`);
  }
  console.log(`\nTOTAL ${results.length}: ${count("PASS")} passed, ${count("FAIL")} failed, ${count("SKIP")} skipped`);
  process.exit(count("FAIL") > 0 ? 1 : 0);
})();
