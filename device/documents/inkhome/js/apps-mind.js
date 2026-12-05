/* Highlights, Quiz, Calendar, Timer, Breathe, Sudoku, Weekly review, Photo frame. ES5 only. */
(function () {
    var el = Ink.el, add = Ink.add, btn = Ink.btn;

    /* -------------------------------------------------------- highlights */
    function renderQuotes(root, param) {
        var status = el("div", "sub", "Loading…"), body = el("div");
        add(root, status, body);
        Ink.load("highlights.json", function (j) {
            var n, i, h;
            Ink.clear(status);
            if (!j || !j.items || !j.items.length) {
                status.appendChild(document.createTextNode("No highlights yet."));
                body.appendChild(el("div", "note", "On the website's Sync page, open Highlights and send your Kindle clippings here. One of them will be waiting each day."));
                return;
            }
            n = j.items.length;
            i = typeof param === "number" ? (param % n + n) % n : Ink.dayNum() % n;
            h = j.items[i];
            status.appendChild(document.createTextNode(typeof param === "number" ? "Highlight " + (i + 1) + " of " + n : "Today's highlight · " + n + " saved"));
            add(body, el("div", "quote", "“" + h.text + "”"), el("div", "quote-by", h.book + (h.author ? " · " + h.author : "")),
                Ink.row(btn("‹ Previous", function () { Ink.refresh(i - 1); }), btn("Random", function () { Ink.refresh(Math.floor(Math.random() * n)); }), btn("Next ›", function () { Ink.refresh(i + 1); }, "primary")));
        });
    }
    Ink.app({ id: "quotes", name: "Highlights", glyph: "❝", render: renderQuotes });

    /* -------------------------------------------------------------- quiz */
    var ROUND = 10;
    /* One question: a card and three wrong meanings, shuffled. rnd() is injectable for tests. */
    function question(cards, rnd) {
        var at = Math.floor(rnd() * cards.length), options = [cards[at][2]], guard = 0, c, i, j, t;
        while (options.length < 4 && guard++ < 200) {
            c = cards[Math.floor(rnd() * cards.length)][2];
            for (i = 0, j = false; i < options.length; i++) if (options[i] === c) j = true;
            if (!j) options.push(c);
        }
        for (i = options.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = options[i]; options[i] = options[j]; options[j] = t; }
        return { card: cards[at], options: options, answer: cards[at][2] };
    }
    Ink.quizQuestion = question;
    function renderQuiz(root, st) {
        var decks = [], k, box, i, line, q, opts, best = Ink.get("quizbest", {});
        for (k in window.INK_DECKS) if (window.INK_DECKS.hasOwnProperty(k)) decks.push({ id: k, name: window.INK_DECKS[k].name, cards: window.INK_DECKS[k].cards });
        if (!st) {
            box = el("div", "list");
            for (i = 0; i < decks.length; i++) {
                line = el("div", "item");
                add(line, el("div", "", decks[i].name), el("div", "muted", decks[i].cards.length + " words" + (best[decks[i].id] ? " · best " + best[decks[i].id] + "/" + ROUND : "")));
                (function (d) { line.onclick = function () { Ink.refresh({ deck: d.id, n: 0, score: 0, q: question(d.cards, Math.random) }); }; })(decks[i]);
                box.appendChild(line);
            }
            add(root, el("div", "sub", "Ten quick questions. Pick the meaning."), box);
            return;
        }
        if (st.n >= ROUND) {
            if (!best[st.deck] || st.score > best[st.deck]) { best[st.deck] = st.score; Ink.set("quizbest", best); }
            add(root, el("div", "big", st.score + "/" + ROUND), el("div", "sub center", st.score === ROUND ? "Perfect round." : (st.score >= 7 ? "Good round." : "Keep going.")),
                btn("Play again", function () { Ink.refresh({ deck: st.deck, n: 0, score: 0, q: question(window.INK_DECKS[st.deck].cards, Math.random) }); }, "wide primary"),
                btn("Choose another deck", function () { Ink.refresh(); }, "wide"));
            return;
        }
        q = st.q;
        add(root, el("div", "sub", "Question " + (st.n + 1) + " of " + ROUND + " · score " + st.score));
        add(root, add(el("div", "card"), el("div", "hanzi", q.card[0]), st.picked ? el("div", "pinyin", q.card[1]) : null,
            st.picked ? el("div", "meaning", (st.picked === q.answer ? "Correct: " : "It means: ") + q.answer) : null));
        opts = el("div");
        for (i = 0; i < q.options.length; i++) (function (o) {
            opts.appendChild(btn(o, function () {
                if (st.picked) return;
                Ink.refresh({ deck: st.deck, n: st.n, score: st.score + (o === q.answer ? 1 : 0), q: q, picked: o });
            }, "wide" + (st.picked && o === q.answer ? " primary" : "")));
        })(q.options[i]);
        root.appendChild(opts);
        if (st.picked) root.appendChild(btn(st.n + 1 >= ROUND ? "See score" : "Next question", function () {
            Ink.refresh({ deck: st.deck, n: st.n + 1, score: st.score, q: question(window.INK_DECKS[st.deck].cards, Math.random) });
        }, "wide primary"));
    }
    Ink.app({ id: "quiz", name: "Quiz", glyph: "?", render: renderQuiz });

    /* ---------------------------------------------------------- calendar */
    function eventsByDay(j) {
        var map = {}, i, e;
        if (!j || !j.events) return map;
        for (i = 0; i < j.events.length; i++) { e = j.events[i]; if (!map[e.date]) map[e.date] = []; map[e.date].push(e); }
        for (i in map) if (map.hasOwnProperty(i)) map[i].sort(function (a, b) { return (a.time || "") < (b.time || "") ? -1 : 1; });
        return map;
    }
    Ink.calSummary = function () { return eventsByDay(Ink.get("cache.calendar.json", null))[Ink.dkey()] || []; };
    function renderCal(root, st) {
        var now = new Date(), y = st ? st.y : now.getFullYear(), m = st ? st.m : now.getMonth(), sel = st && st.day ? st.day : (st ? null : Ink.dkey());
        var head = el("div", "row"), grid = el("table", "cal"), list = el("div"), status = el("div", "note", "");
        add(head, btn("‹", function () { Ink.refresh({ y: m === 0 ? y - 1 : y, m: (m + 11) % 12 }); }, "small"),
            el("span", "cal-title", Ink.MONTHS[m] + " " + y),
            btn("›", function () { Ink.refresh({ y: m === 11 ? y + 1 : y, m: (m + 1) % 12 }); }, "small"),
            btn("Today", function () { Ink.refresh(); }, "small right"));
        add(root, head, grid, list, status);
        function paint(map) {
            var first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), tr = el("tr"), i, d, td, key, evs;
            Ink.clear(grid); Ink.clear(list);
            for (i = 0; i < 7; i++) tr.appendChild(el("th", "", "MTWTFSS".charAt(i)));
            grid.appendChild(tr);
            tr = el("tr");
            for (i = 0; i < first; i++) tr.appendChild(el("td", "cal-x"));
            for (d = 1; d <= days; d++) {
                key = y + "-" + Ink.pad(m + 1) + "-" + Ink.pad(d);
                td = el("td", (key === sel ? "cal-sel" : "") + (key === Ink.dkey() ? " cal-today" : ""));
                add(td, el("div", "", "" + d), el("div", "cal-dot", map[key] ? "•" : " "));
                (function (k) { td.onclick = function () { Ink.refresh({ y: y, m: m, day: k }); }; })(key);
                tr.appendChild(td);
                if ((first + d) % 7 === 0) { grid.appendChild(tr); tr = el("tr"); }
            }
            if (tr.firstChild) grid.appendChild(tr);
            if (sel) {
                evs = map[sel] || [];
                list.appendChild(el("div", "label", Ink.longDate(Ink.parseKey(sel))));
                for (i = 0; i < evs.length; i++) list.appendChild(el("div", "item plain", (evs[i].time ? evs[i].time + "  " : "All day  ") + evs[i].title));
                if (!evs.length) list.appendChild(el("div", "empty", "Nothing planned."));
            }
        }
        paint(eventsByDay(Ink.get("cache.calendar.json", null)));
        Ink.load("calendar.json", function (j, src) {
            if (j && j.events) {
                paint(eventsByDay(j));
                if (!status.firstChild) status.appendChild(document.createTextNode(j.events.length + " events · updated " + (j.updated || "") + (src === "cache" ? " · saved copy" : "")));
            }
            else if (!status.firstChild) status.appendChild(document.createTextNode("Import a calendar file on the website's Sync page to see your events here."));
        });
    }
    Ink.app({ id: "cal", name: "Calendar", glyph: "▦", render: renderCal });

    /* ------------------------------------------------------------- timer */
    function mmss(ms) { var s = Math.max(0, Math.round(ms / 1000)); return Ink.pad(Math.floor(s / 60)) + ":" + Ink.pad(s % 60); }
    function renderTimer(root, tab) {
        var sw = Ink.get("stopwatch", { acc: 0, start: 0 }), cd = Ink.get("countdown", { mins: 10, end: 0 }), big = el("div", "big"), sub = el("div", "sub center"), timer = null, mode = tab || "timer";
        function elapsed() { return sw.acc + (sw.start ? Date.now() - sw.start : 0); }
        function show(text) { Ink.clear(big); big.appendChild(document.createTextNode(text)); }
        function setMins(d) { return function () { cd.mins = Math.max(1, Math.min(600, cd.mins + d)); Ink.set("countdown", cd); Ink.refresh("timer"); }; }
        add(root, Ink.row(btn("Timer", function () { Ink.refresh("timer"); }, mode === "timer" ? "primary small" : "small"), btn("Stopwatch", function () { Ink.refresh("stopwatch"); }, mode === "stopwatch" ? "primary small" : "small")), big, sub);
        if (mode === "stopwatch") {
            show(mmss(elapsed()));
            root.appendChild(Ink.row(
                btn(sw.start ? "Stop" : "Start", function () {
                    if (sw.start) { sw.acc = elapsed(); sw.start = 0; } else sw.start = Date.now();
                    Ink.set("stopwatch", sw); Ink.refresh("stopwatch");
                }, "primary"),
                btn("Reset", function () { Ink.set("stopwatch", { acc: 0, start: 0 }); Ink.refresh("stopwatch"); })));
            if (sw.start) timer = window.setInterval(function () { show(mmss(elapsed())); }, 1000);
        } else if (cd.end > Date.now()) {
            show(mmss(cd.end - Date.now()));
            sub.appendChild(document.createTextNode("ends at " + Ink.hhmm(new Date(cd.end))));
            root.appendChild(btn("Cancel", function () { cd.end = 0; Ink.set("countdown", cd); Ink.refresh("timer"); }, "wide"));
            /* Repaint every 15 s, then every second for the last minute. */
            timer = window.setInterval(function () {
                var left = cd.end - Date.now();
                if (left <= 0) { cd.end = 0; cd.done = true; Ink.set("countdown", cd); Ink.refresh("timer"); }
                else if (left < 60000 || Math.round(left / 1000) % 15 === 0) show(mmss(left));
            }, 1000);
        } else {
            show(cd.done ? "Time’s up" : cd.mins + " min");
            if (cd.done) { cd.done = false; Ink.set("countdown", cd); }
            add(root, Ink.row(btn("−5", setMins(-5)), btn("−1", setMins(-1)), btn("+1", setMins(1)), btn("+5", setMins(5))),
                btn("Start", function () { cd.end = Date.now() + cd.mins * 60000; cd.done = false; Ink.set("countdown", cd); Ink.refresh("timer"); }, "wide primary"));
        }
        return function () { if (timer) window.clearInterval(timer); };
    }
    Ink.app({ id: "timer", name: "Timer", glyph: "⏱", render: renderTimer });

    /* ----------------------------------------------------------- breathe */
    var PATTERNS = [
        { name: "Box 4-4-4-4", steps: [["Breathe in", 4], ["Hold", 4], ["Breathe out", 4], ["Hold", 4]] },
        { name: "Relax 4-7-8", steps: [["Breathe in", 4], ["Hold", 7], ["Breathe out", 8]] },
        { name: "Calm 5-5", steps: [["Breathe in", 5], ["Breathe out", 5]] }
    ];
    function renderBreathe(root, at) {
        var log = Ink.get("breathelog", {}), key = Ink.dkey(), box, i, line, p, word = el("div", "big"), count = el("div", "clock"), info = el("div", "sub center"), timer, step = 0, left, secs = 0, cycles = 0;
        if (typeof at !== "number") {
            box = el("div", "list");
            for (i = 0; i < PATTERNS.length; i++) {
                line = el("div", "item", PATTERNS[i].name);
                (function (n) { line.onclick = function () { Ink.refresh(n); }; })(i);
                box.appendChild(line);
            }
            add(root, el("div", "sub", "Pick a rhythm. The screen changes once a second."), box, el("div", "stat", "Today: " + Math.round((log[key] || 0) / 60) + " min of breathing"));
            return null;
        }
        p = PATTERNS[at];
        left = p.steps[0][1];
        function paint() {
            Ink.clear(word); Ink.clear(count); Ink.clear(info);
            word.appendChild(document.createTextNode(p.steps[step][0]));
            count.appendChild(document.createTextNode("" + left));
            info.appendChild(document.createTextNode(p.name + " · " + cycles + (cycles === 1 ? " cycle" : " cycles")));
        }
        function save() { var l = Ink.get("breathelog", {}); l[key] = (l[key] || 0) + secs; Ink.set("breathelog", l); secs = 0; }
        paint();
        add(root, word, count, info, btn("Finish", function () { Ink.refresh(); }, "wide"));
        timer = window.setInterval(function () {
            secs++; left--;
            if (left <= 0) { step = (step + 1) % p.steps.length; if (step === 0) cycles++; left = p.steps[step][1]; }
            paint();
        }, 1000);
        return function () { window.clearInterval(timer); save(); };
    }
    Ink.app({ id: "breathe", name: "Breathe", glyph: "◌", render: renderBreathe });

    /* ------------------------------------------------------------ sudoku */
    function cands(g, i) {
        var used = {}, r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3, k, out = [];
        for (k = 0; k < 9; k++) { used[g[r * 9 + k]] = 1; used[g[k * 9 + c]] = 1; used[g[(br + Math.floor(k / 3)) * 9 + bc + k % 3]] = 1; }
        for (k = 1; k <= 9; k++) if (!used[k]) out.push(k);
        return out;
    }
    /* Number of solutions, counted up to `limit`. Always fills the most constrained cell first. */
    function solutions(g, limit) {
        var best = -1, bestC = null, i, c, n = 0;
        for (i = 0; i < 81; i++) if (!g[i]) {
            c = cands(g, i);
            if (!c.length) return 0;
            if (!bestC || c.length < bestC.length) { best = i; bestC = c; if (c.length === 1) break; }
        }
        if (best < 0) return 1;
        for (i = 0; i < bestC.length && n < limit; i++) { g[best] = bestC[i]; n += solutions(g, limit - n); }
        g[best] = 0;
        return n;
    }
    function shuffled(a, rnd) { var i, j, t; a = a.slice(0); for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function makeSudoku(level, rnd) {
        var digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd), rows = [], cols = [], bands = shuffled([0, 1, 2], rnd), stacks = shuffled([0, 1, 2], rnd), sol = [], puzzle, order, i, r, c, keep, clues = 81, target = level === "hard" ? 28 : (level === "medium" ? 34 : 42), b, inner;
        for (b = 0; b < 3; b++) { inner = shuffled([0, 1, 2], rnd); for (i = 0; i < 3; i++) rows.push(bands[b] * 3 + inner[i]); }
        for (b = 0; b < 3; b++) { inner = shuffled([0, 1, 2], rnd); for (i = 0; i < 3; i++) cols.push(stacks[b] * 3 + inner[i]); }
        for (r = 0; r < 9; r++) for (c = 0; c < 9; c++) sol.push(digits[(3 * (rows[r] % 3) + Math.floor(rows[r] / 3) + cols[c]) % 9]);
        puzzle = sol.slice(0);
        order = shuffled(puzzle.map(function (_v, n) { return n; }), rnd);
        for (i = 0; i < 81 && clues > target; i++) {
            keep = puzzle[order[i]];
            puzzle[order[i]] = 0;
            if (solutions(puzzle.slice(0), 2) === 1) clues--; else puzzle[order[i]] = keep;
        }
        return { level: level, puzzle: puzzle, sol: sol, cells: puzzle.slice(0) };
    }
    Ink.sudokuMake = makeSudoku;
    Ink.sudokuSolutions = solutions;
    function renderSudoku(root, st) {
        var game = Ink.get("sudoku", null), sel = st && typeof st.sel === "number" ? st.sel : -1, check = st && st.check, t, tr, td, r, c, i, pad = el("div", "row"), left = 0, v, wrong = 0;
        function fresh(level) { return function (b) { b.firstChild.nodeValue = "Making…"; window.setTimeout(function () { Ink.set("sudoku", makeSudoku(level, Math.random)); Ink.refresh(); }, 30); }; }
        if (!game) {
            add(root, el("div", "sub", "Fill every row, column and box with 1 to 9."), btn("Easy", fresh("easy"), "wide"), btn("Medium", fresh("medium"), "wide"), btn("Hard", fresh("hard"), "wide"));
            return;
        }
        t = el("table", "sudoku");
        for (r = 0; r < 9; r++) {
            tr = el("tr");
            for (c = 0; c < 9; c++) {
                i = r * 9 + c; v = game.cells[i];
                if (!v) left++;
                if (v && v !== game.sol[i]) wrong++;
                td = el("td", (game.puzzle[i] ? "given" : "") + (i === sel ? " sel" : "") + (check && v && v !== game.sol[i] ? " bad" : "") + (c % 3 === 2 && c < 8 ? " br" : "") + (r % 3 === 2 && r < 8 ? " bb" : ""), v ? "" + v : " ");
                if (!game.puzzle[i]) (function (n) { td.onclick = function () { Ink.refresh({ sel: n }); }; })(i);
                tr.appendChild(td);
            }
            t.appendChild(tr);
        }
        function put(n) {
            return function () {
                if (sel < 0) return;
                game.cells[sel] = n;
                Ink.set("sudoku", game);
                Ink.refresh({ sel: sel });
            };
        }
        for (i = 1; i <= 9; i++) pad.appendChild(btn("" + i, put(i), "small key"));
        pad.appendChild(btn("Erase", put(0), "small"));
        add(root, el("div", "sub", !left && !wrong ? "Solved. Well done." : game.level.charAt(0).toUpperCase() + game.level.substring(1) + " · " + left + " to fill" + (check ? " · " + (wrong ? wrong + " wrong, marked" : "all correct so far") : "")),
            t, sel < 0 && left ? el("div", "note", "Tap an empty square, then a number.") : pad,
            Ink.row(btn("Check", function () { Ink.refresh({ sel: sel, check: true }); }, "small"), btn("New puzzle", function () { Ink.set("sudoku", null); Ink.refresh(); }, "small")));
    }
    Ink.app({ id: "sudoku", name: "Sudoku", glyph: "▩", render: renderSudoku });

    /* ------------------------------------------------------------ review */
    function week(offset) {
        var out = { habitDone: 0, habitMax: 0, read: 0, focus: 0, journal: 0, mood: 0, moodDays: 0, spend: 0, water: 0, breathe: 0 }, i, k;
        var h = Ink.habitSummary(), rl = Ink.get("readlog", {}), ra = Ink.get("readauto", {}), fl = Ink.get("focuslog", {}), jr = Ink.get("journal", {}), md = Ink.get("mood", {}), sp = Ink.get("spend", []), wt = Ink.get("water", {}), br = Ink.get("breathelog", {}), d, j, days = {};
        for (i = 0; i < 7; i++) {
            k = Ink.dkey(Ink.addDays(new Date(), -i - offset * 7));
            days[k] = 1;
            out.habitMax += h.total;
            for (j = 0; j < h.list.length; j++) if (h.log[k] && h.log[k][h.list[j].id]) out.habitDone++;
            out.read += ((rl[k] || {}).min || 0) + ((ra[k] || {}).min || 0);
            out.focus += fl[k] || 0;
            if (jr[k]) out.journal++;
            if (md[k]) { out.mood += md[k]; out.moodDays++; }
            out.water += wt[k] || 0;
            out.breathe += br[k] || 0;
        }
        for (d = 0; d < sp.length; d++) if (days[sp[d].date]) out.spend += sp[d].amount;
        return out;
    }
    Ink.weekStats = week;
    function renderReview(root) {
        var a = week(0), b = week(1), box = el("div", "list"), sym = Ink.get("spendcfg", { symbol: "" }).symbol;
        function row(label, now, before, unit) {
            var line = el("div", "item plain"), diff = Math.round((now - before) * 10) / 10;
            add(line, el("span", "", label), el("span", "right", now + unit + "  " + (diff === 0 ? "–" : (diff > 0 ? "▲ " : "▼ ") + Math.abs(diff))));
            box.appendChild(line);
        }
        row("Habits completed", a.habitMax ? Math.round(a.habitDone / a.habitMax * 100) : 0, b.habitMax ? Math.round(b.habitDone / b.habitMax * 100) : 0, "%");
        row("Minutes read", a.read, b.read, "");
        row("Focus sessions", a.focus, b.focus, "");
        row("Journal entries", a.journal, b.journal, "");
        row("Average mood", a.moodDays ? Math.round(a.mood / a.moodDays * 10) / 10 : 0, b.moodDays ? Math.round(b.mood / b.moodDays * 10) / 10 : 0, "");
        row("Glasses of water", a.water, b.water, "");
        row("Minutes breathing", Math.round(a.breathe / 60), Math.round(b.breathe / 60), "");
        row("Spent", Math.round(a.spend * 100) / 100, Math.round(b.spend * 100) / 100, sym ? " " + sym : "");
        add(root, el("div", "sub", "The last 7 days, compared with the 7 before."), box, el("div", "note", "▲ and ▼ show the change from the week before."));
    }
    Ink.app({ id: "review", name: "Week", glyph: "∑", render: renderReview });

    /* ------------------------------------------------------------- frame */
    function renderFrame(root, at) {
        var img = el("img", "frame-img"), status = el("div", "note", "Loading…"), timer = null, files = [], i = typeof at === "number" ? at : 0, base = Ink.DATA_BASE.replace(/inkhome\/$/, "screensaver/"), mins = Ink.get("framemins", 5);
        var STEPS = [1, 5, 15, 30], next = STEPS[0], n;
        for (n = 0; n < STEPS.length; n++) if (STEPS[n] === mins) next = STEPS[(n + 1) % STEPS.length];
        function show() { if (files.length) img.src = base + files[i % files.length].file; }
        add(root, img, status, Ink.row(btn("Exit", function () { Ink.go("home"); }, "small"),
            btn("Change every " + mins + " min", function () { Ink.set("framemins", next); Ink.refresh(i); }, "small")));
        img.onclick = function () { i++; show(); };
        Ink.load("wallpapers.json", function (j) {
            Ink.clear(status);
            if (!j || !j.files || !j.files.length) { status.appendChild(document.createTextNode("No pictures yet. Send some from the website's Wallpaper Studio.")); return; }
            files = j.files;
            show();
            Ink.keepAwake(true);
            timer = window.setInterval(function () { i++; show(); }, mins * 60000);
        });
        return function () { if (timer) window.clearInterval(timer); Ink.keepAwake(false); };
    }
    Ink.app({ id: "frame", name: "Photo frame", glyph: "▢", render: renderFrame, bare: true });
})();
