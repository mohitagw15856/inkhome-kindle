// Tests that run without a Kindle: the device app is loaded into a small fake
// browser and every screen is rendered; the website's file formats are checked
// against real tools (zlib, unzip). Run: node test/run.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import zlib from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "device/documents/inkhome");
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("ok  " + name); };

/* ------------------------------------------------ device code is ES5 */
const deviceJs = ["core.js", "apps-track.js", "apps-notes.js", "apps-feed.js", "apps-life.js", "apps-mind.js", "enabled.js", "decks.js"];
await test("device JavaScript avoids syntax the Kindle cannot run", () => {
    const banned = [[/=>/, "arrow function"], [/\b(let|const)\s/, "let/const"], [/`/, "template string"], [/\bclass\s+\w+/, "class"], [/\.\.\.[\w[]/, "spread"],
        [/\.(includes|startsWith|endsWith|padStart|find|findIndex|bind)\(/, "method missing in WebKit 533"], [/\bclassList\b|\bfetch\(|Object\.assign|Promise\b/, "API missing in WebKit 533"]];
    for (const f of deviceJs) {
        const code = readFileSync(join(appDir, "js", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
        for (const [re, what] of banned) assert.ok(!re.test(code), `${f}: ${what}`);
    }
    const css = readFileSync(join(appDir, "css/ink.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const re of [/display:\s*(flex|grid)/, /\bvar\(/, /\b\d+v[hw]\b/, /calc\(/]) assert.ok(!re.test(css), `ink.css uses ${re}`);
});

/* ------------------------------------------------------ fake browser */
function makeNode(tag) {
    const n = {
        tagName: tag, childNodes: [], style: {}, className: "", attrs: {}, value: "", parentNode: null, nodeValue: null,
        appendChild(c) { c.parentNode = n; n.childNodes.push(c); return c; },
        removeChild(c) { n.childNodes.splice(n.childNodes.indexOf(c), 1); return c; },
        setAttribute(k, v) { n.attrs[k] = v; },
        get firstChild() { return n.childNodes[0] || null; },
        get text() { return n.nodeValue !== null ? n.nodeValue : n.childNodes.map((c) => c.text).join(" "); },
    };
    return n;
}
function findAll(node, pred, out = []) {
    if (pred(node)) out.push(node);
    for (const c of node.childNodes) findAll(c, pred, out);
    return out;
}
function boot(files = {}, preset = {}) {
    const store = new Map(Object.entries(preset));
    const appEl = makeNode("div");
    const timers = [];
    const win = {
        innerWidth: 1072, scrollTo() { }, location: { protocol: "http:" },
        localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), key: (i) => [...store.keys()][i], get length() { return store.size; } },
        /* Only zero-delay timers run; watchdog timeouts never fire here. */
        setTimeout: (fn, ms) => { if (!ms) timers.push(fn); return timers.length; }, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
    };
    const doc = {
        readyState: "complete", title: "", body: makeNode("body"), documentElement: makeNode("html"),
        createElement: makeNode, createTextNode: (t) => { const n = makeNode("#text"); n.nodeValue = String(t); return n; },
        getElementById: () => appEl, addEventListener() { },
    };
    class XHR {
        open(_m, url) { this.url = url; }
        send() {
            const name = decodeURIComponent(this.url.split("?")[0].split("examples/inkhome/")[1] || this.url);
            this.readyState = 4; this.status = name in files ? 200 : 404; this.responseText = files[name] || "";
            timers.push(() => this.onreadystatechange());
        }
        abort() { }
    }
    const ctx = vm.createContext({ window: win, document: doc, XMLHttpRequest: XHR, Date, Math, JSON, parseInt, parseFloat, String, Object, Array, console });
    win.window = win;
    Object.assign(ctx, { localStorage: win.localStorage, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval });
    for (const f of ["enabled.js", "decks.js", "core.js", "apps-track.js", "apps-notes.js", "apps-feed.js", "apps-life.js", "apps-mind.js"]) {
        vm.runInContext(readFileSync(join(appDir, "js", f), "utf8") + "\n;this.Ink = typeof Ink !== 'undefined' ? Ink : this.Ink; this.INK_DECKS = typeof INK_DECKS !== 'undefined' ? INK_DECKS : this.INK_DECKS; window.INK_DECKS = this.INK_DECKS; window.INK_ENABLED = typeof INK_ENABLED !== 'undefined' ? INK_ENABLED : []; window.INK_SITE = typeof INK_SITE !== 'undefined' ? INK_SITE : '';", ctx, { filename: f });
    }
    const flush = () => { for (let i = 0; i < 50 && timers.length; i++) timers.splice(0).forEach((fn) => fn()); };
    flush();
    const tap = (label) => {
        // An exact label wins over a partial one ("Stop" must not press "Stopwatch").
        const all = findAll(appEl, (n) => n.onclick), norm = (n) => n.text.replace(/\s+/g, " ").trim();
        const hit = all.find((n) => norm(n) === label) || all.find((n) => norm(n).includes(label));
        assert.ok(hit, `nothing tappable matches “${label}” in: ${appEl.text.slice(0, 200)}`);
        hit.onclick({ preventDefault() { } });
        flush();
    };
    return { Ink: ctx.Ink, win, app: appEl, store, tap, flush, text: () => appEl.text.replace(/\s+/g, " ") };
}

const sample = (name) => readFileSync(join(root, "examples/inkhome", name), "utf8");
const files = Object.fromEntries(["planner.json", "digest.json", "inbox/index.json", "inbox/sample.json", "decks.json", "theme.json", "readstats.json", "wallpapers.json", "calendar.json", "highlights.json"].map((n) => [n, sample(n)]));

await test("home screen lists every app, and every screen renders", () => {
    const k = boot(files);
    const names = k.Ink.apps.map((a) => a.name);
    assert.equal(names.length, 26);
    // The home grid is paged, 12 tiles a page, with Settings last.
    const seen = [];
    for (let p = 0; p < 3; p++) { seen.push(...findAll(k.app, (n) => n.className === "tile-name").map((n) => n.text)); k.tap("\u203a"); }
    assert.equal(seen.length, 26);
    for (const n of names) assert.ok(seen.includes(n), `home is missing ${n}`);
    assert.equal(seen[seen.length - 1], "Settings");
    assert.ok(k.text().includes("Page 1 of 3"));
    for (const a of k.Ink.apps) { k.Ink.go(a.id); k.flush(); assert.ok(k.app.childNodes.length > 0, a.id + " rendered nothing"); }
});

await test("only the apps chosen in the installer are shown", () => {
    const k = boot(files);
    k.win.INK_ENABLED = ["habits", "journal"];
    k.Ink.go("home");
    const tiles = findAll(k.app, (n) => n.className === "tile-name").map((n) => n.text);
    assert.deepEqual(tiles, ["Habits", "Journal", "Settings"], "Settings always stays reachable");
});

await test("habits: add, tick, streak and heat map", () => {
    const k = boot(files);
    k.Ink.go("habits", "edit");
    k.tap("+ Read"); k.tap("+ Walk"); k.tap("Done");
    assert.ok(k.text().includes("0 of 2 done"));
    k.tap("Read");
    assert.ok(k.text().includes("1 of 2 done"));
    assert.ok(k.text().includes("1 day streak"));
    assert.equal(k.Ink.habitSummary().done, 1);
    // A three-day run ending yesterday still counts as a streak today.
    const id = k.Ink.get("habits")[1].id, log = k.Ink.get("habitlog");
    for (let i = 1; i <= 3; i++) { const key = k.Ink.dkey(k.Ink.addDays(new Date(), -i)); log[key] = log[key] || {}; log[key][id] = 1; }
    k.Ink.set("habitlog", log);
    k.Ink.go("habits");
    assert.ok(k.text().includes("3 day streak"));
    assert.equal(findAll(k.app, (n) => n.tagName === "td").length, 26 * 7);
});

await test("reading: manual log plus KOReader import", () => {
    const k = boot(files);
    k.Ink.go("reading"); k.flush();
    k.tap("+15"); k.tap("+10");
    const s = k.Ink.readSummary();
    // The sample KOReader data may fall on today's date, in which case it is added in.
    const auto = k.Ink.get("readauto")[k.Ink.dkey()] || { min: 0, pages: 0 };
    assert.equal(s.today.min, 15 + auto.min); assert.equal(s.today.pages, 10 + auto.pages); assert.ok(s.streak >= 1);
    assert.deepEqual(k.Ink.get("readauto")["2026-12-05"], { min: 40, pages: 31 });
});

await test("focus timer: start, run out, count the session", () => {
    const k = boot(files);
    k.Ink.go("focus");
    k.tap("Start focus");
    assert.ok(k.text().includes("25 min") && k.text().includes("ends at"));
    const st = k.Ink.get("focus"); st.end = Date.now() - 1000; k.Ink.set("focus", st);
    k.Ink.go("focus"); k.flush();
    assert.ok(k.text().includes("Sessions today: 1"), k.text());
    assert.equal(k.Ink.get("focus"), null);
});

await test("planner: sync from file, tick survives a second sync", () => {
    const k = boot(files);
    k.Ink.go("planner");
    k.tap("Sync");
    assert.ok(k.text().includes("Renew passport") && k.text().includes("Call the dentist"));
    assert.ok(!k.text().includes("Book train tickets"), "done tasks are hidden by default");
    k.tap("Call the dentist");
    k.tap("Sync");
    assert.equal(k.Ink.taskSummary().open.length, 1);
    assert.equal(k.Ink.get("tasks").filter((t) => t.text === "Call the dentist")[0].done, true);
});

await test("journal: save an entry and list it", () => {
    const k = boot(files);
    k.Ink.go("journal");
    findAll(k.app, (n) => n.tagName === "textarea")[0].value = "  Finished the Kindle project.  ";
    k.tap("Save");
    assert.equal(k.Ink.get("journal")[k.Ink.dkey()], "Finished the Kindle project.");
    assert.ok(k.text().includes("Finished the Kindle project."));
});

await test("flashcards: SM-2 schedule and a review session", () => {
    const k = boot(files);
    let s = k.Ink.sm2(null, 4, 100);
    assert.deepEqual([...s], [2.5, 1, 1, 101]); // copied: the app runs in its own realm
    s = k.Ink.sm2(s, 4, 101); assert.equal(s[1], 6);
    s = k.Ink.sm2(s, 4, 107); assert.equal(s[1], 15);
    s = k.Ink.sm2(s, 1, 122); assert.deepEqual([s[1], s[2], s[3]], [0, 0, 122]);
    assert.ok(k.Ink.sm2([1.3, 1, 1, 0], 1, 0)[0] >= 1.3, "easiness never drops below 1.3");
    k.Ink.go("cards");
    assert.ok(k.text().includes("HSK 1") && k.text().includes("10 new"));
    k.tap("HSK 1");
    assert.ok(k.text().includes("10 left today"));
    k.tap("Show answer"); k.tap("Good");
    assert.ok(k.text().includes("9 left today"));
    k.Ink.go("cards"); k.tap("Load decks"); assert.ok(k.text().includes("Travel phrases"));
});

await test("digest and inbox read their files; long articles are paged", () => {
    const k = boot(files);
    k.Ink.go("digest"); k.flush();
    assert.ok(k.text().includes("09:30 Stand-up") && k.text().includes("Reminders"));
    k.Ink.go("inbox"); k.flush();
    k.tap("Why e-ink");
    assert.ok(k.text().includes("page 1 of 1") && k.text().includes("capsule"));
    const pages = k.Ink.paginate(["a".repeat(1000), "b".repeat(1000), "Sentence one. ".repeat(300)]);
    assert.ok(pages.length >= 5);
    for (const p of pages) assert.ok(p.join("").length <= 1500, "page too long");
    assert.equal(pages.flat().join("").replace(/\s/g, "").length, 2000 + "Sentenceone.".length * 300, "no text lost");
});

await test("dashboard and settings render; theme changes apply", () => {
    const k = boot(files);
    k.Ink.go("dash"); k.flush();
    assert.ok(/\d\d:\d\d/.test(k.text()) && k.text().includes("% of"));
    k.Ink.go("settings");
    k.tap("Dark");
    assert.equal(k.Ink.get("theme").dark, true);
});

await test("backup written by the Kindle restores in the app (UTF-16 and UTF-8)", () => {
    const hex16 = (s) => Buffer.from(s, "utf16le").toString("hex").toUpperCase();
    const hex8 = (s) => Buffer.from(s, "utf8").toString("hex").toUpperCase();
    const journal = JSON.stringify({ "2026-12-06": "学中文 — café 😀" });
    const backup = `#encoding=UTF-16le\ninkhome.journal|${hex16(journal)}|blob\ninkhome.habits|${hex16('[{"id":"h1","name":"Read"}]')}|text\n#encoding=UTF-8\ninkhome.feed|${hex8('"https://example.com/é"')}|text\nother.key|00|blob\n`;
    const k = boot({ ...files, "backup/state.txt": backup });
    // A fresh app restores automatically on first start.
    assert.equal(k.Ink.get("journal")["2026-12-06"], "学中文 — café 😀");
    assert.equal(k.Ink.get("habits")[0].name, "Read");
    assert.equal(k.Ink.get("feed"), "https://example.com/é");
    writeFileSync(join(root, "examples/inkhome/backup-sample.txt"), backup);
});

await test("notes, countdowns and counters", () => {
    const k = boot(files);
    k.Ink.go("notes", "new");
    findAll(k.app, (n) => n.tagName === "textarea")[0].value = "Shopping\nmilk, eggs";
    k.tap("Save");
    assert.ok(k.text().includes("Shopping") && k.text().includes("3 words"));
    k.tap("Shopping");
    assert.equal(findAll(k.app, (n) => n.tagName === "textarea")[0].value, "Shopping\nmilk, eggs");
    k.tap("Delete");
    assert.equal(k.Ink.get("notes").length, 0);

    assert.ok(k.Ink.validDate("2028-02-29") && !k.Ink.validDate("2027-02-29") && !k.Ink.validDate("tomorrow"));
    const soon = k.Ink.dkey(k.Ink.addDays(new Date(), 12)), past = k.Ink.dkey(k.Ink.addDays(new Date(), -3));
    k.Ink.set("countdowns", [{ id: "a", name: "Holiday", date: soon }, { id: "b", name: "Launch", date: past }]);
    k.Ink.go("count");
    assert.ok(k.text().includes("in 12 days") && k.text().includes("3 days ago"));
    assert.equal(k.Ink.countSummary().name, "Holiday");
    assert.equal(k.Ink.countSummary().days, 12);
    const inputs = findAll(k.app, (n) => n.tagName === "input");
    inputs[0].value = "Bad"; inputs[1].value = "2027-13-40";
    k.tap("Add");
    assert.equal(k.Ink.get("countdowns").length, 2, "an impossible date is refused");

    k.Ink.go("tally");
    findAll(k.app, (n) => n.tagName === "input")[0].value = "Press-ups";
    k.tap("Add"); k.tap("+1"); k.tap("+1"); k.tap("\u22121");
    assert.equal(k.Ink.get("tally")[0].n, 1);
});

await test("mood, body and spending", () => {
    const k = boot(files);
    k.Ink.go("mood");
    k.tap("Good");
    assert.equal(k.Ink.get("mood")[k.Ink.dkey()], 4);
    const year = new Date().getFullYear(), leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    assert.equal(findAll(k.app, (n) => n.tagName === "td" && n.className !== "h-x").length, leap ? 366 : 365, "one pixel per real day");

    k.Ink.go("body");
    findAll(k.app, (n) => n.tagName === "input")[0].value = "72,4";
    k.tap("Save");
    assert.equal(k.Ink.bodySummary().last, 72.4);
    k.tap("+1 glass"); k.tap("+1 glass");
    assert.equal(k.Ink.bodySummary().water, 2);
    findAll(k.app, (n) => n.tagName === "input")[0].value = "abc";
    k.tap("Save");
    assert.equal(k.Ink.bodySummary().last, 72.4, "nonsense is refused");

    k.Ink.go("spend");
    findAll(k.app, (n) => n.tagName === "input")[0].value = "12.50";
    k.tap("Food");
    findAll(k.app, (n) => n.tagName === "input")[0].value = "3";
    k.tap("Transport");
    k.tap("Fun"); // no amount typed: nothing added
    const s = k.Ink.spendSummary();
    assert.equal(s.today, 15.5); assert.equal(s.month, 15.5); assert.equal(s.cats.Food, 12.5);
    assert.equal(k.Ink.get("spend").length, 2);
});

await test("books: add, finish, rate, yearly goal", () => {
    const k = boot(files);
    k.Ink.go("books");
    const inputs = findAll(k.app, (n) => n.tagName === "input");
    inputs[0].value = "Middlemarch"; inputs[1].value = "George Eliot";
    k.tap("Add to Reading");
    assert.equal(k.Ink.bookSummary().reading.length, 1);
    k.tap("Middlemarch"); k.tap("Mark finished"); k.tap("5");
    const b = k.Ink.get("books")[0];
    assert.equal(b.status, "done"); assert.equal(b.rating, 5); assert.equal(b.finished, k.Ink.dkey());
    assert.equal(k.Ink.bookSummary().done, 1);
    k.Ink.go("books");
    assert.ok(k.text().includes("1 of 12 books finished"));
});

await test("highlights, quiz and calendar", () => {
    const k = boot(files);
    k.Ink.go("quotes"); k.flush();
    assert.ok(k.text().includes("Today's highlight") && k.text().includes("3 saved"));
    k.tap("Next");
    assert.ok(/Highlight \d of 3/.test(k.text()));

    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 50; i++) {
        const q = k.Ink.quizQuestion(k.win.INK_DECKS.hsk1.cards, rnd);
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4, "options are all different");
        assert.ok([...q.options].includes(q.answer));
    }
    k.Ink.go("quiz");
    k.tap("HSK 1");
    for (let i = 0; i < 10; i++) {
        assert.ok(k.text().includes(`Question ${i + 1} of 10`));
        const hanzi = findAll(k.app, (n) => n.className === "hanzi")[0].text;
        const card = [...k.win.INK_DECKS.hsk1.cards].find((c) => c[0] === hanzi);
        const right = findAll(k.app, (n) => n.onclick && n.text === card[2])[0];
        right.onclick({ preventDefault() { } });
        k.tap(i === 9 ? "See score" : "Next question");
    }
    assert.ok(k.text().includes("10/10") && k.text().includes("Perfect"));
    assert.equal(k.Ink.get("quizbest").hsk1, 10);

    k.Ink.go("cal", { y: 2026, m: 11, day: "2026-12-06" }); k.flush();
    assert.ok(k.text().includes("December 2026") && k.text().includes("09:30 Stand-up") && k.text().includes("All day Mum's birthday"));
    assert.equal(findAll(k.app, (n) => n.tagName === "td" && n.className !== "cal-x").length, 31);
    assert.equal(findAll(k.app, (n) => n.className === "cal-dot" && n.text === "\u2022").length, 3, "three days have events");
    k.tap("\u203a");
    assert.ok(k.text().includes("January 2027"));
});

await test("timer, breathe, weekly review and photo frame render", () => {
    const k = boot({ ...files, "wallpapers.json": JSON.stringify({ updated: "2026-12-06", files: [{ file: "bg_ss00.png", label: "Moon" }] }) });
    k.Ink.go("timer");
    k.tap("+5"); k.tap("Start");
    assert.ok(k.text().includes("15:00") && k.text().includes("ends at"));
    k.tap("Cancel");
    k.tap("Stopwatch"); k.tap("Start");
    assert.ok(k.Ink.get("stopwatch").start > 0);
    k.tap("Stop");
    assert.equal(k.Ink.get("stopwatch").start, 0);
    k.Ink.go("breathe"); k.tap("Box 4-4-4-4");
    assert.ok(k.text().includes("Breathe in") && k.text().includes("4"));
    k.Ink.set("habits", [{ id: "h1", name: "Read" }]);
    const log = {}; for (let i = 0; i < 7; i++) log[k.Ink.dkey(k.Ink.addDays(new Date(), -i))] = i < 5 ? { h1: 1 } : {};
    k.Ink.set("habitlog", log);
    const w = k.Ink.weekStats(0);
    assert.equal(w.habitDone, 5); assert.equal(w.habitMax, 7);
    k.Ink.go("review");
    assert.ok(k.text().includes("71%"));
    k.Ink.go("frame"); k.flush();
    assert.ok(findAll(k.app, (n) => n.tagName === "img")[0].src.endsWith("screensaver/bg_ss00.png"));
});

await test("sudoku: valid grid, one solution, playable", () => {
    const k = boot(files);
    let seed = 42;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (const level of ["easy", "medium", "hard"]) {
        const g = k.Ink.sudokuMake(level, rnd), sol = [...g.sol], puzzle = [...g.puzzle];
        const ok = (cells) => [...cells].sort().join("") === "123456789";
        for (let i = 0; i < 9; i++) {
            assert.ok(ok(sol.slice(i * 9, i * 9 + 9)), "row");
            assert.ok(ok(sol.filter((_, n) => n % 9 === i)), "column");
            assert.ok(ok(sol.filter((_, n) => Math.floor(n / 27) === Math.floor(i / 3) && Math.floor((n % 9) / 3) === i % 3)), "box");
        }
        for (let i = 0; i < 81; i++) assert.ok(puzzle[i] === 0 || puzzle[i] === sol[i]);
        const clues = puzzle.filter(Boolean).length;
        assert.ok(clues >= 22 && clues <= 46, `${level} has ${clues} clues`);
        assert.equal(k.Ink.sudokuSolutions(g.puzzle.slice(0), 2), 1, level + " must have exactly one solution");
    }
    const game = k.Ink.sudokuMake("easy", rnd);
    k.Ink.set("sudoku", game);
    const empty = [...game.puzzle].indexOf(0);
    k.Ink.go("sudoku", { sel: empty });
    k.tap(String(game.sol[empty]));
    assert.equal(k.Ink.get("sudoku").cells[empty], game.sol[empty]);
    const done = k.Ink.get("sudoku"); done.cells = done.sol; k.Ink.set("sudoku", done);
    k.Ink.go("sudoku");
    assert.ok(k.text().includes("Solved"));
});

await test("a starter pack seeds first habits only on an empty Kindle", () => {
    const seed = JSON.stringify({ pack: "Wellbeing", habits: ["Walk", "Meditate"] });
    const fresh = boot({ ...files, "seed.json": seed });
    assert.deepEqual(fresh.Ink.get("habits").map((h) => h.name), ["Walk", "Meditate"]);
    const used = boot({ ...files, "seed.json": seed }, { "inkhome.booted": "true", "inkhome.habits": JSON.stringify([{ id: "x", name: "Mine" }]) });
    assert.deepEqual(used.Ink.get("habits").map((h) => h.name), ["Mine"]);
});

/* ------------------------------------------------------------ website */
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
const kindle = await import(join(root, "web/assets/kindle.js"));
const checker = await import(join(root, "web/assets/checker.js"));
const wp = await import(join(root, "web/assets/wallpaper.js"));
const parsers = await import(join(root, "web/assets/parsers.js"));

await test("Kindle clippings are parsed, deduplicated and bookmarks dropped", () => {
    const sep = "==========\r\n";
    const text = "\ufeffPride and Prejudice (Jane Austen)\r\n- Your Highlight on page 3 | Location 45-47 | Added on Sunday, 4 January 2026 10:11:12\r\n\r\nIt is a truth universally acknowledged.\r\n" + sep
        + "Pride and Prejudice (Jane Austen)\r\n- Your Highlight on page 3 | Location 45-47 | Added on Sunday, 4 January 2026 10:12:00\r\n\r\nIt is a truth universally acknowledged.\r\n" + sep
        + "A Book (With Brackets) (Some Author)\r\n- Your Note on Location 99 | Added on Monday, 5 January 2026 08:00:00\r\n\r\nRemember this.\r\n" + sep
        + "A Book (With Brackets) (Some Author)\r\n- Your Bookmark on Location 120 | Added on Monday, 5 January 2026 08:01:00\r\n\r\n\r\n" + sep
        + "No Author Here\r\n- Your Highlight on Location 5-6 | Added on Monday, 5 January 2026 09:00:00\r\n\r\nTwo lines\r\nof text.\r\n" + sep;
    const c = parsers.parseClippings(text);
    assert.equal(c.length, 3);
    assert.deepEqual([c[0].book, c[0].author, c[0].page, c[0].location, c[0].type], ["Pride and Prejudice", "Jane Austen", "3", "45-47", "highlight"]);
    assert.deepEqual([c[1].book, c[1].author, c[1].type, c[1].text], ["A Book (With Brackets)", "Some Author", "note", "Remember this."]);
    assert.deepEqual([c[2].book, c[2].author, c[2].text], ["No Author Here", "", "Two lines\nof text."]);
});

await test("calendar files: all-day, timed, folded lines and repeats", () => {
    const ics = ["BEGIN:VCALENDAR",
        "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20261206", "SUMMARY:Mum's birthday\\, at home", "END:VEVENT",
        "BEGIN:VEVENT", "DTSTART;TZID=Europe/London:20261207T093000", "SUMMARY:Stand", " -up", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4", "END:VEVENT",
        "BEGIN:VEVENT", "DTSTART:20261201T180000", "SUMMARY:Daily walk", "RRULE:FREQ=DAILY;INTERVAL=2;UNTIL=20261207T235959", "EXDATE:20261205T180000", "END:VEVENT",
        "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20200115", "SUMMARY:Anniversary", "RRULE:FREQ=YEARLY", "END:VEVENT",
        "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20261231", "SUMMARY:Rent", "RRULE:FREQ=MONTHLY;COUNT=3", "END:VEVENT",
        "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20190101", "SUMMARY:Long ago", "END:VEVENT",
        "END:VCALENDAR"].join("\r\n");
    const ev = parsers.parseICS(ics, { from: new Date(2026, 11, 1), to: new Date(2027, 2, 31) });
    const of = (t) => ev.filter((e) => e.title === t).map((e) => e.date + (e.time ? " " + e.time : ""));
    assert.deepEqual(of("Mum's birthday, at home"), ["2026-12-06"]);
    assert.deepEqual(of("Stand-up"), ["2026-12-07 09:30", "2026-12-09 09:30", "2026-12-14 09:30", "2026-12-16 09:30"]);
    assert.deepEqual(of("Daily walk"), ["2026-12-01 18:00", "2026-12-03 18:00", "2026-12-07 18:00"]);
    assert.deepEqual(of("Anniversary"), ["2027-01-15"]);
    assert.deepEqual(of("Rent"), ["2026-12-31", "2027-01-31", "2027-03-31"], "months without a 31st are skipped, as the standard says");
    assert.equal(of("Long ago").length, 0);
    assert.deepEqual(ev.map((e) => e.date), [...ev.map((e) => e.date)].sort(), "sorted by date");
});

await test("backup zips read back, including ones compressed by other tools", async () => {
    const files = [{ path: "inkhome/planner.json", data: '{"tasks":[]}' }, { path: "inkhome/inbox/学.json", data: new Uint8Array([1, 2, 3, 250]) }];
    const mine = await parsers.unzip(new Uint8Array(await kindle.zip(files).arrayBuffer()));
    assert.deepEqual(mine.map((f) => f.path), files.map((f) => f.path));
    assert.equal(new TextDecoder().decode(mine[0].data), '{"tasks":[]}');
    assert.deepEqual([...mine[1].data], [1, 2, 3, 250]);
    const dir = mkdtempSync(join(tmpdir(), "inkhome-zip-"));
    writeFileSync(join(dir, "big.txt"), "inkhome ".repeat(5000));
    execFileSync("zip", ["-q", "-r", "sys.zip", "big.txt"], { cwd: dir });
    const theirs = await parsers.unzip(new Uint8Array(readFileSync(join(dir, "sys.zip"))));
    assert.equal(new TextDecoder().decode(theirs[0].data), "inkhome ".repeat(5000));
    await assert.rejects(() => parsers.unzip(new Uint8Array([1, 2, 3])), /not a zip/);
});

await test("checker: firmware rules", () => {
    const c = (firmware, registered = "yes", ads = "no") => checker.check({ firmware, registered, ads }).level;
    assert.equal(c("5.16.2.1.1"), "ok");
    assert.equal(c("5.18.0.2"), "ok");
    assert.equal(c("5.18.1"), "bad");
    assert.equal(c("5.18.1", "yes", "yes"), "warn");
    assert.equal(c("5.18.1", "no", "yes"), "bad");
    assert.equal(c("5.9.7"), "ok");
    assert.equal(c(""), "warn");
    assert.equal(c("garbage"), "warn");
    assert.equal(checker.compare(checker.parseVersion("5.18.0.2"), [5, 18, 1]), -1);
    assert.equal(checker.compare(checker.parseVersion("5.18.10"), [5, 18, 2]), 1);
});

await test("website reads the same backup format the Kindle writes", () => {
    const b = kindle.parseBackup(readFileSync(join(root, "examples/inkhome/backup-sample.txt"), "utf8"));
    assert.equal(b.journal["2026-12-06"], "学中文 — café 😀");
    assert.equal(b.habits[0].name, "Read");
    assert.equal(b.feed, "https://example.com/é");
    assert.equal(Object.keys(b).length, 3);
});

await test("zip opens with the system unzip", async () => {
    const dir = mkdtempSync(join(tmpdir(), "inkhome-"));
    const blob = kindle.zip([{ path: "documents/Inkhome.sh", data: "#!/bin/sh\n" }, { path: "inkhome/学.json", data: new Uint8Array([123, 125]) }]);
    writeFileSync(join(dir, "t.zip"), Buffer.from(await blob.arrayBuffer()));
    const out = execFileSync("unzip", ["-t", join(dir, "t.zip")]).toString();
    assert.ok(out.includes("No errors detected"), out);
});

await test("wallpaper PNG is a valid 8-bit grayscale image with 16 levels", async () => {
    const W = 64, H = 48, data = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) { const v = (i % W) * 4; data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; }
    for (const dither of ["fs", "atkinson", "none"]) {
        const gray = wp.toGray({ data, width: W, height: H }, { dither });
        assert.ok(new Set(gray).size <= 16, dither);
        for (const v of gray) assert.equal(v % 17, 0, "level must be a multiple of 17");
    }
    const gray = wp.toGray({ data, width: W, height: H }, { dither: "fs" });
    const png = await kindle.grayPng(W, H, gray);
    assert.deepEqual([...png.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    const dv = new DataView(png.buffer);
    assert.equal(dv.getUint32(16), W); assert.equal(dv.getUint32(20), H);
    assert.equal(png[24], 8); assert.equal(png[25], 0);
    let off = 8, idat = null;
    while (off < png.length) {
        const len = dv.getUint32(off), type = String.fromCharCode(...png.slice(off + 4, off + 8));
        assert.equal(dv.getUint32(off + 8 + len), kindle.crc32(png.slice(off + 4, off + 8 + len)), type + " checksum");
        if (type === "IDAT") idat = png.slice(off + 8, off + 8 + len);
        off += 12 + len;
    }
    const raw = zlib.inflateSync(idat);
    assert.equal(raw.length, (W + 1) * H);
    assert.deepEqual([...raw.slice(1, W + 1)], [...gray.slice(0, W)]);
});

await test("moon phase matches known dates", () => {
    assert.equal(wp.moonPhase(new Date("2024-04-08T18:21:00Z")).name, "New moon");   // total solar eclipse
    assert.equal(wp.moonPhase(new Date("2025-03-14T06:55:00Z")).name, "Full moon");  // total lunar eclipse
    assert.ok(wp.moonPhase(new Date("2025-03-14T06:55:00Z")).lit > 0.98);
});

await test("bundle manifest matches the device folder and versions agree", () => {
    const m = JSON.parse(readFileSync(join(root, "web/bundle/manifest.json"), "utf8"));
    assert.equal(m.version, JSON.parse(readFileSync(join(root, "web/version.json"), "utf8")).version);
    for (const f of m.files) assert.equal(readFileSync(join(root, "device", f.path)).length, f.size, f.path);
    for (const need of ["documents/Inkhome.sh", "documents/inkhome/ctl", "documents/inkhome/config.xml", "documents/inkhome/stamp.txt", "extensions/inkhome/menu.json"]) assert.ok(m.files.some((f) => f.path === need), need);
    assert.ok(!m.files.some((f) => f.path.split("/").some((p) => p.startsWith("."))));
});

console.log(`\n${passed} tests passed`);
