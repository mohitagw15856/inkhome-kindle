/* Notes, Countdowns, Mood, Body, Spending, Counters, Books. ES5 only. */
(function () {
    var el = Ink.el, add = Ink.add, btn = Ink.btn;
    function trim(s) { return (s || "").replace(/^\s+|\s+$/g, ""); }
    function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
    function validDate(s) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s), d;
        if (!m) return false;
        d = new Date(+m[1], +m[2] - 1, +m[3]);
        return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
    }
    Ink.validDate = validDate;
    function without(list, id) {
        var out = [], i;
        for (i = 0; i < list.length; i++) if (list[i].id !== id) out.push(list[i]);
        return out;
    }

    /* ------------------------------------------------------------- notes */
    function renderNotes(root, param) {
        var notes = Ink.get("notes", []), box, i, line, ta, cur = null, first;
        if (!param) {
            box = el("div", "list");
            for (i = 0; i < notes.length; i++) {
                first = notes[i].text.split("\n")[0];
                line = el("div", "item");
                add(line, el("div", "", first.length > 60 ? first.substring(0, 60) + "…" : first), el("div", "muted", notes[i].updated + " · " + plural(notes[i].text.split(/\s+/).length, "word")));
                (function (id) { line.onclick = function () { Ink.refresh(id); }; })(notes[i].id);
                box.appendChild(line);
            }
            if (!notes.length) box.appendChild(el("div", "empty", "No notes yet."));
            add(root, box, btn("New note", function () { Ink.refresh("new"); }, "wide primary"),
                el("div", "note", "Notes export to Markdown from the website's Sync page."));
            return;
        }
        for (i = 0; i < notes.length; i++) if (notes[i].id === param) cur = notes[i];
        ta = el("textarea", "input area");
        ta.setAttribute("rows", "10");
        ta.value = cur ? cur.text : "";
        add(root, el("div", "sub", cur ? "Edited " + cur.updated : "New note. The first line is the title."), ta,
            Ink.row(btn("Save", function () {
                var all = Ink.get("notes", []), text = trim(ta.value), j;
                if (!text) { Ink.refresh(); return; }
                if (cur) { for (j = 0; j < all.length; j++) if (all[j].id === cur.id) { all[j].text = text; all[j].updated = Ink.dkey(); } }
                else all.unshift({ id: Ink.uid("n"), text: text, updated: Ink.dkey() });
                Ink.set("notes", all);
                Ink.refresh();
            }, "primary"), btn("Cancel", function () { Ink.refresh(); }),
                cur ? btn("Delete", function () { Ink.set("notes", without(Ink.get("notes", []), cur.id)); Ink.refresh(); }, "right") : null));
    }
    Ink.app({ id: "notes", name: "Notes", glyph: "☰", render: renderNotes });

    /* -------------------------------------------------------- countdowns */
    function daysTo(date) { return Ink.dayNum(Ink.parseKey(date)) - Ink.dayNum(); }
    function describe(n) { return n === 0 ? "today" : (n === 1 ? "tomorrow" : (n > 0 ? "in " + n + " days" : (n === -1 ? "yesterday" : -n + " days ago"))); }
    Ink.daysTo = daysTo;
    Ink.countSummary = function () {
        var list = Ink.get("countdowns", []), best = null, i, n;
        for (i = 0; i < list.length; i++) {
            n = daysTo(list[i].date);
            if (n >= 0 && (!best || n < best.days)) best = { name: list[i].name, days: n, text: describe(n) };
        }
        return best;
    };
    function renderCount(root, note) {
        var list = Ink.get("countdowns", []).slice(0), box = el("div", "list"), i, line, name = Ink.input("Event name"), date = Ink.input("YYYY-MM-DD");
        list.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
        for (i = 0; i < list.length; i++) {
            line = el("div", "item");
            add(line, el("span", "count-n", "" + Math.abs(daysTo(list[i].date))), el("span", "", list[i].name),
                btn("Remove", (function (id) { return function () { Ink.set("countdowns", without(Ink.get("countdowns", []), id)); Ink.refresh(); }; })(list[i].id), "small right"),
                el("div", "muted", describe(daysTo(list[i].date)) + " · " + list[i].date));
            box.appendChild(line);
        }
        if (!list.length) box.appendChild(el("div", "empty", "Nothing to count down to yet."));
        add(root, box, el("div", "label", "Add an event"), Ink.row(name, date), Ink.row(btn("Add", function () {
            var l = Ink.get("countdowns", []), n = trim(name.value), d = trim(date.value);
            if (!n || !validDate(d)) { Ink.refresh("Enter a name and a real date such as 2027-01-31."); return; }
            l.push({ id: Ink.uid("c"), name: n, date: d });
            Ink.set("countdowns", l);
            Ink.refresh();
        }, "primary")), note ? el("div", "note", note) : null);
    }
    Ink.app({ id: "count", name: "Countdowns", glyph: "⧖", render: renderCount });

    /* -------------------------------------------------------------- mood */
    var MOODS = ["", "Awful", "Low", "Okay", "Good", "Great"];
    function renderMood(root) {
        var log = Ink.get("mood", {}), key = Ink.dkey(), today = log[key] || 0, r = el("div", "row"), i, t, tr, td, m, d, y = new Date().getFullYear(), sum = 0, n = 0, k;
        function pick(v) { return function () { var l = Ink.get("mood", {}); l[key] = v; Ink.set("mood", l); Ink.refresh(); }; }
        for (i = 1; i <= 5; i++) r.appendChild(btn(MOODS[i], pick(i), today === i ? "primary small" : "small"));
        for (i = 0; i < 30; i++) { k = Ink.dkey(Ink.addDays(new Date(), -i)); if (log[k]) { sum += log[k]; n++; } }
        add(root, el("div", "sub", "How was today?"), r,
            el("div", "stat", n ? "30-day average: " + (Math.round(sum / n * 10) / 10) + " of 5 over " + plural(n, "day") : "Pick one to start your year in pixels."),
            el("div", "label", y + " in pixels"));
        t = el("table", "heat pixels");
        for (d = 1; d <= 31; d++) {
            tr = el("tr");
            for (m = 0; m < 12; m++) {
                td = el("td");
                if (new Date(y, m, d).getMonth() !== m) td.className = "h-x";
                else td.className = "h-" + (log[y + "-" + Ink.pad(m + 1) + "-" + Ink.pad(d)] ? log[y + "-" + Ink.pad(m + 1) + "-" + Ink.pad(d)] - 1 : "e");
                tr.appendChild(td);
            }
            t.appendChild(tr);
        }
        add(root, t, el("div", "muted center", "Months across, days down. Darker is better."));
    }
    Ink.app({ id: "mood", name: "Mood", glyph: "☺", render: renderMood });

    /* -------------------------------------------------------------- body */
    Ink.bodySummary = function () {
        var w = Ink.get("weight", {}), keys = [], k;
        for (k in w) if (w.hasOwnProperty(k)) keys.push(k);
        keys.sort();
        return { keys: keys, log: w, last: keys.length ? w[keys[keys.length - 1]] : null, water: (Ink.get("water", {})[Ink.dkey()] || 0) };
    };
    function renderBody(root, note) {
        var cfg = Ink.get("bodycfg", { unit: "kg", goal: 8 }), s = Ink.bodySummary(), inp = Ink.input("Weight in " + cfg.unit), key = Ink.dkey();
        var t = el("table", "bars"), tr = el("tr"), lab = el("tr"), i, lo = 1e9, hi = -1e9, recent = s.keys.slice(-14), td, bar, first, v;
        function water(delta) {
            return function () { var w = Ink.get("water", {}); w[key] = Math.max(0, (w[key] || 0) + delta); Ink.set("water", w); Ink.refresh(); };
        }
        add(root, el("div", "big", s.last !== null ? s.last + " " + cfg.unit : "—"));
        if (s.keys.length > 1) {
            first = s.log[s.keys[0]];
            v = Math.round((s.last - first) * 10) / 10;
            root.appendChild(el("div", "sub center", (v > 0 ? "+" : "") + v + " " + cfg.unit + " since " + s.keys[0]));
        }
        add(root, el("div", "label", "Log today's weight"), Ink.row(inp, btn("Save", function () {
            var w = Ink.get("weight", {}), n = parseFloat((inp.value || "").replace(",", "."));
            if (!(n > 0 && n < 1000)) { Ink.refresh("Enter a number, such as 72.4."); return; }
            w[key] = Math.round(n * 10) / 10;
            Ink.set("weight", w);
            Ink.refresh();
        }, "primary"), btn(cfg.unit === "kg" ? "Use lb" : "Use kg", function () { cfg.unit = cfg.unit === "kg" ? "lb" : "kg"; Ink.set("bodycfg", cfg); Ink.refresh(); }, "small")));
        if (note) root.appendChild(el("div", "note", note));
        if (recent.length > 1) {
            for (i = 0; i < recent.length; i++) { lo = Math.min(lo, s.log[recent[i]]); hi = Math.max(hi, s.log[recent[i]]); }
            for (i = 0; i < recent.length; i++) {
                td = el("td"); bar = el("div", "bar");
                bar.style.height = (0.6 + (hi > lo ? (s.log[recent[i]] - lo) / (hi - lo) : 0.5) * 5) + "em";
                td.appendChild(bar); tr.appendChild(td);
                lab.appendChild(el("td", "bar-l", recent[i].substring(8)));
            }
            add(t, tr, lab);
            add(root, el("div", "label", "Last " + recent.length + " entries (" + lo + " to " + hi + " " + cfg.unit + ")"), t);
        }
        add(root, el("div", "label", "Water today: " + s.water + " of " + cfg.goal + " glasses"),
            Ink.row(btn("+1 glass", water(1), "primary"), btn("−1", water(-1))));
    }
    Ink.app({ id: "body", name: "Body", glyph: "⚖", render: renderBody });

    /* ---------------------------------------------------------- spending */
    var CATS = ["Food", "Transport", "Home", "Fun", "Health", "Other"], SYMBOLS = ["", "£", "$", "€", "₹", "¥"];
    function money(n, sym) { return sym + (Math.round(n * 100) / 100).toFixed(2); }
    Ink.spendSummary = function () {
        var list = Ink.get("spend", []), month = Ink.dkey().substring(0, 7), today = Ink.dkey(), out = { today: 0, month: 0, cats: {} }, i;
        for (i = 0; i < list.length; i++) {
            if (list[i].date === today) out.today += list[i].amount;
            if (list[i].date.substring(0, 7) === month) { out.month += list[i].amount; out.cats[list[i].cat] = (out.cats[list[i].cat] || 0) + list[i].amount; }
        }
        return out;
    };
    function renderSpend(root, note) {
        var cfg = Ink.get("spendcfg", { symbol: "" }), s = Ink.spendSummary(), list = Ink.get("spend", []), amount = Ink.input("Amount"), chips = el("div", "chips"), box = el("div", "list"), i, line, max = 0, c, wrap, fill;
        function addEntry(cat) {
            return function () {
                var l = Ink.get("spend", []), n = parseFloat((amount.value || "").replace(",", "."));
                if (!(n > 0)) { Ink.refresh("Type an amount first, then tap a category."); return; }
                l.unshift({ id: Ink.uid("s"), date: Ink.dkey(), amount: Math.round(n * 100) / 100, cat: cat });
                Ink.set("spend", l);
                Ink.refresh();
            };
        }
        add(root, el("div", "big", money(s.month, cfg.symbol)), el("div", "sub center", "this month · " + money(s.today, cfg.symbol) + " today"),
            el("div", "label", "Add: type an amount, then tap a category"), amount);
        for (i = 0; i < CATS.length; i++) chips.appendChild(btn(CATS[i], addEntry(CATS[i]), "small"));
        root.appendChild(chips);
        if (note) root.appendChild(el("div", "note", note));
        for (c in s.cats) if (s.cats.hasOwnProperty(c)) max = Math.max(max, s.cats[c]);
        for (i = 0; i < CATS.length; i++) {
            if (!s.cats[CATS[i]]) continue;
            wrap = el("div", "progress"); fill = el("div", "progress-fill");
            fill.style.width = Math.round(s.cats[CATS[i]] / max * 100) + "%";
            wrap.appendChild(fill);
            add(root, el("div", "muted", CATS[i] + " · " + money(s.cats[CATS[i]], cfg.symbol)), wrap);
        }
        for (i = 0; i < list.length && i < 8; i++) {
            line = el("div", "item");
            add(line, el("span", "", money(list[i].amount, cfg.symbol) + " · " + list[i].cat), el("span", "muted", "  " + list[i].date),
                btn("Remove", (function (id) { return function () { Ink.set("spend", without(Ink.get("spend", []), id)); Ink.refresh(); }; })(list[i].id), "small right"));
            box.appendChild(line);
        }
        if (list.length) add(root, el("div", "label", "Latest"), box);
        root.appendChild(btn("Currency symbol: " + (cfg.symbol || "none"), function () {
            var at = 0, j;
            for (j = 0; j < SYMBOLS.length; j++) if (SYMBOLS[j] === cfg.symbol) at = j;
            cfg.symbol = SYMBOLS[(at + 1) % SYMBOLS.length];
            Ink.set("spendcfg", cfg);
            Ink.refresh();
        }, "small"));
    }
    Ink.app({ id: "spend", name: "Spending", glyph: "¤", render: renderSpend });

    /* ---------------------------------------------------------- counters */
    function renderTally(root) {
        var list = Ink.get("tally", []), box = el("div", "list"), i, line, keys, name = Ink.input("Counter name");
        function bump(id, delta) {
            return function () {
                var l = Ink.get("tally", []), j;
                for (j = 0; j < l.length; j++) if (l[j].id === id) l[j].n = delta === 0 ? 0 : Math.max(0, l[j].n + delta);
                Ink.set("tally", l);
                Ink.refresh();
            };
        }
        for (i = 0; i < list.length; i++) {
            line = el("div", "item");
            keys = el("div", "row");
            add(line, el("span", "count-n", "" + list[i].n), el("span", "", list[i].name), keys);
            add(keys, btn("+1", bump(list[i].id, 1), "primary"), btn("−1", bump(list[i].id, -1)), btn("Reset", bump(list[i].id, 0), "small"),
                btn("Remove", (function (id) { return function () { Ink.set("tally", without(Ink.get("tally", []), id)); Ink.refresh(); }; })(list[i].id), "small right"));
            box.appendChild(line);
        }
        if (!list.length) box.appendChild(el("div", "empty", "Count anything: press-ups, cups of tea, pages."));
        add(root, box, el("div", "label", "New counter"), Ink.row(name, btn("Add", function () {
            var l = Ink.get("tally", []), n = trim(name.value);
            if (!n) return;
            l.push({ id: Ink.uid("k"), name: n, n: 0 });
            Ink.set("tally", l);
            Ink.refresh();
        })));
    }
    Ink.app({ id: "tally", name: "Counters", glyph: "#", render: renderTally });

    /* ------------------------------------------------------------- books */
    var STATUS = { want: "To read", reading: "Reading", done: "Finished" };
    Ink.bookSummary = function () {
        var list = Ink.get("books", []), y = "" + new Date().getFullYear(), out = { done: 0, reading: [], goal: Ink.get("bookgoal", 12) }, i;
        for (i = 0; i < list.length; i++) {
            if (list[i].status === "done" && (list[i].finished || "").substring(0, 4) === y) out.done++;
            if (list[i].status === "reading") out.reading.push(list[i]);
        }
        return out;
    };
    function renderBooks(root, param) {
        var list = Ink.get("books", []), s = Ink.bookSummary(), filter = param && STATUS[param] ? param : "reading", open = param && !STATUS[param] ? param : null;
        var tabs = el("div", "row"), k, box = el("div", "list"), i, line, b, title = Ink.input("Title"), author = Ink.input("Author"), wrap = el("div", "progress"), fill = el("div", "progress-fill"), stars, n = 0;
        function update(id, fn, next) {
            return function () {
                var l = Ink.get("books", []), j;
                for (j = 0; j < l.length; j++) if (l[j].id === id) fn(l[j]);
                Ink.set("books", l);
                Ink.refresh(next);
            };
        }
        fill.style.width = Math.min(100, Math.round(s.done / Math.max(1, s.goal) * 100)) + "%";
        wrap.appendChild(fill);
        add(root, el("div", "sub", s.done + " of " + s.goal + " books finished in " + new Date().getFullYear()), wrap,
            Ink.row(btn("Goal −1", function () { Ink.set("bookgoal", Math.max(1, s.goal - 1)); Ink.refresh(filter); }, "small"), btn("Goal +1", function () { Ink.set("bookgoal", s.goal + 1); Ink.refresh(filter); }, "small")));
        for (k in STATUS) if (STATUS.hasOwnProperty(k)) (function (key) { tabs.appendChild(btn(STATUS[key], function () { Ink.refresh(key); }, (open ? "" : (filter === key ? "primary " : "")) + "small")); })(k);
        root.appendChild(tabs);
        for (i = 0; i < list.length; i++) {
            b = list[i];
            if (open ? b.id !== open : b.status !== filter) continue;
            n++;
            line = el("div", "item");
            add(line, el("div", "", b.title), el("div", "muted", (b.author || "Unknown author") + (b.status === "done" ? " · finished " + (b.finished || "") + (b.rating ? " · " + b.rating + "/5" : "") : "")));
            if (open) {
                stars = el("div", "row");
                for (k = 1; k <= 5; k++) (function (v) { stars.appendChild(btn("" + v, update(b.id, function (x) { x.rating = v; }, b.id), b.rating === v ? "primary small" : "small")); })(k);
                add(line, Ink.row(
                    b.status !== "reading" ? btn("Start reading", update(b.id, function (x) { x.status = "reading"; }, "reading"), "small") : null,
                    b.status !== "done" ? btn("Mark finished", update(b.id, function (x) { x.status = "done"; x.finished = Ink.dkey(); }, b.id), "small primary") : null,
                    btn("Remove", function () { Ink.set("books", without(Ink.get("books", []), b.id)); Ink.refresh(filter); }, "small right")),
                    el("div", "muted", "Rating"), stars, btn("Back", function () { Ink.refresh(b.status); }, "small"));
            } else (function (id) { line.onclick = function () { Ink.refresh(id); }; })(b.id);
            box.appendChild(line);
        }
        if (!n) box.appendChild(el("div", "empty", "Nothing under " + STATUS[filter] + "."));
        root.appendChild(box);
        if (!open) add(root, el("div", "label", "Add a book"), Ink.row(title, author), Ink.row(btn("Add to " + STATUS[filter], function () {
            var l = Ink.get("books", []), t = trim(title.value);
            if (!t) return;
            l.unshift({ id: Ink.uid("b"), title: t, author: trim(author.value), status: filter, finished: filter === "done" ? Ink.dkey() : "" });
            Ink.set("books", l);
            Ink.refresh(filter);
        }, "primary")));
    }
    Ink.app({ id: "books", name: "Books", glyph: "◫", render: renderBooks });
})();
