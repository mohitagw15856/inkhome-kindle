/* Habits, Reading streak, Focus timer. ES5 only. */
(function () {
    var el = Ink.el, add = Ink.add, btn = Ink.btn;

    /* ------------------------------------------------------------ habits */
    var PRESETS = ["Read", "Exercise", "Meditate", "Mandarin", "Walk", "Journal", "Water", "Sleep by 11"];

    function habits() { return Ink.get("habits", []); }
    function hlog() { return Ink.get("habitlog", {}); }
    function doneOn(log, key, id) { return !!(log[key] && log[key][id]); }
    function habitStreak(id, log) { return Ink.streak(function (k) { return doneOn(log, k, id); }); }
    function doneCount(log, key, list) {
        var n = 0, i;
        for (i = 0; i < list.length; i++) if (doneOn(log, key, list[i].id)) n++;
        return n;
    }
    Ink.habitSummary = function () {
        var list = habits(), log = hlog(), key = Ink.dkey();
        return { total: list.length, done: doneCount(log, key, list), list: list, log: log };
    };

    /* 26-week grid; shade = share of habits done that day (or one habit). */
    function heatmap(list, log, onlyId) {
        var t = el("table", "heat"), weeks = 26, r, c, tr, td, d, key, frac, lvl;
        var today = new Date();
        var start = Ink.addDays(today, -(weeks * 7 - 1) - today.getDay() + 6 - 6);
        start = Ink.addDays(today, -((weeks - 1) * 7 + today.getDay()));
        for (r = 0; r < 7; r++) {
            tr = el("tr");
            for (c = 0; c < weeks; c++) {
                d = Ink.addDays(start, c * 7 + r);
                td = el("td");
                if (d.getTime() > today.getTime()) td.className = "h-x";
                else {
                    key = Ink.dkey(d);
                    if (onlyId) frac = doneOn(log, key, onlyId) ? 1 : 0;
                    else frac = list.length ? doneCount(log, key, list) / list.length : 0;
                    lvl = frac === 0 ? 0 : (frac < 0.34 ? 1 : (frac < 0.67 ? 2 : (frac < 1 ? 3 : 4)));
                    td.className = "h-" + lvl;
                }
                tr.appendChild(td);
            }
            t.appendChild(tr);
        }
        return t;
    }

    function renderHabits(root, param) {
        var list = habits(), log = hlog(), key = Ink.dkey(), i, editing = param === "edit";
        var box, line, name, inp, wrap;

        add(root, el("div", "sub", Ink.longDate() + " · " + doneCount(log, key, list) + " of " + list.length + " done"));

        function toggle(id) {
            return function () {
                var l = hlog();
                if (!l[key]) l[key] = {};
                if (l[key][id]) delete l[key][id]; else l[key][id] = 1;
                Ink.set("habitlog", l);
                Ink.refresh();
            };
        }
        function remove(id) {
            return function () {
                var keep = [], j, hs = habits();
                for (j = 0; j < hs.length; j++) if (hs[j].id !== id) keep.push(hs[j]);
                Ink.set("habits", keep);
                Ink.refresh("edit");
            };
        }
        function addHabit(n) {
            var hs = habits();
            n = (n || "").replace(/^\s+|\s+$/g, "");
            if (!n) return;
            hs.push({ id: Ink.uid("h"), name: n });
            Ink.set("habits", hs);
            Ink.refresh("edit");
        }

        box = el("div", "list");
        for (i = 0; i < list.length; i++) {
            line = el("div", "item" + (doneOn(log, key, list[i].id) ? " on" : ""));
            name = el("span", "item-main");
            add(name, el("span", "check", doneOn(log, key, list[i].id) ? "✓" : ""), el("span", "", list[i].name));
            line.appendChild(name);
            if (editing) line.appendChild(btn("Remove", remove(list[i].id), "small right"));
            else {
                line.appendChild(el("span", "right muted", habitStreak(list[i].id, log) + " day streak"));
                line.onclick = toggle(list[i].id);
            }
            box.appendChild(line);
        }
        if (!list.length) box.appendChild(el("div", "empty", "No habits yet. Add one below."));
        root.appendChild(box);

        if (editing) {
            inp = Ink.input("New habit name");
            add(root, el("div", "label", "Add a habit"), Ink.row(inp, btn("Add", function () { addHabit(inp.value); })));
            wrap = el("div", "chips");
            for (i = 0; i < PRESETS.length; i++) {
                (function (p) { wrap.appendChild(btn("+ " + p, function () { addHabit(p); }, "small")); })(PRESETS[i]);
            }
            add(root, wrap, btn("Done", function () { Ink.refresh(); }, "wide"));
        } else {
            if (list.length) add(root, el("div", "label", "Last 26 weeks"), heatmap(list, log, null));
            root.appendChild(btn("Edit habits", function () { Ink.refresh("edit"); }, "wide"));
        }
    }
    Ink.app({ id: "habits", name: "Habits", glyph: "✓", render: renderHabits });

    /* ----------------------------------------------------------- reading */
    function rlog() { return Ink.get("readlog", {}); }
    function rauto() { return Ink.get("readauto", {}); }
    function readDay(key, log, auto) {
        var m = log[key] || {}, a = auto[key] || {};
        return { min: (m.min || 0) + (a.min || 0), pages: (m.pages || 0) + (a.pages || 0) };
    }
    Ink.readSummary = function () {
        var log = rlog(), auto = rauto();
        return {
            today: readDay(Ink.dkey(), log, auto),
            streak: Ink.streak(function (k) { var d = readDay(k, log, auto); return d.min > 0 || d.pages > 0; })
        };
    };

    function bars(log, auto) {
        var t = el("table", "bars"), tr = el("tr"), lab = el("tr"), i, d, v, max = 30, vals = [], td, bar;
        for (i = 13; i >= 0; i--) {
            d = Ink.addDays(new Date(), -i);
            v = readDay(Ink.dkey(d), log, auto).min;
            vals.push({ d: d, v: v });
            if (v > max) max = v;
        }
        for (i = 0; i < vals.length; i++) {
            td = el("td");
            bar = el("div", "bar");
            bar.style.height = Math.max(vals[i].v ? 0.15 : 0, vals[i].v / max * 6) + "em";
            td.appendChild(bar);
            tr.appendChild(td);
            lab.appendChild(el("td", "bar-l", Ink.DAYS[vals[i].d.getDay()].charAt(0)));
        }
        add(t, tr, lab);
        return t;
    }

    function renderReading(root) {
        var log = rlog(), auto = rauto(), key = Ink.dkey(), s = Ink.readSummary();
        var total = 0, k, n = 0, note;

        function bump(field, amount) {
            return function () {
                var l = rlog();
                if (!l[key]) l[key] = {};
                l[key][field] = Math.max(0, (l[key][field] || 0) + amount);
                Ink.set("readlog", l);
                Ink.refresh();
            };
        }
        add(root,
            el("div", "big", s.streak + (s.streak === 1 ? " day" : " days")),
            el("div", "sub center", "reading streak"),
            el("div", "stat", "Today: " + s.today.min + " min · " + s.today.pages + " pages"),
            el("div", "label", "Log minutes"),
            Ink.row(btn("+5", bump("min", 5)), btn("+15", bump("min", 15)), btn("+30", bump("min", 30)), btn("−5", bump("min", -5))),
            el("div", "label", "Log pages"),
            Ink.row(btn("+1", bump("pages", 1)), btn("+10", bump("pages", 10)), btn("+25", bump("pages", 25)), btn("−10", bump("pages", -10))),
            el("div", "label", "Minutes, last 14 days"),
            bars(log, auto));

        for (k in log) if (log.hasOwnProperty(k)) { total += readDay(k, log, {}).min; }
        for (k in auto) if (auto.hasOwnProperty(k)) { total += auto[k].min || 0; n++; }
        add(root, el("div", "stat", "All time: " + Math.round(total / 60) + " hours"));

        note = el("div", "note", n ? "KOReader history imported for " + n + " days." : "Reading in KOReader is counted automatically each time Inkhome starts. Books read in the stock reader need the buttons above.");
        root.appendChild(note);

        /* readstats.json is written by the launcher from KOReader's statistics. */
        Ink.load("readstats.json", function (j) {
            var a = {}, i, changed;
            if (!j || !j.days) return;
            for (i = 0; i < j.days.length; i++) a[j.days[i].date] = { min: Math.round((j.days[i].seconds || 0) / 60), pages: j.days[i].pages || 0 };
            changed = JSON.stringify(a) !== JSON.stringify(rauto());
            if (changed) { Ink.set("readauto", a); Ink.refresh(); }
        });
    }
    Ink.app({ id: "reading", name: "Reading", glyph: "≡", render: renderReading });

    /* ------------------------------------------------------------- focus */
    function renderFocus(root) {
        var st = Ink.get("focus", null), cfg = Ink.get("focuscfg", { focus: 25, rest: 5 });
        var log = Ink.get("focuslog", {}), key = Ink.dkey(), timer = null;
        var big = el("div", "big"), sub = el("div", "sub center"), controls = el("div");

        function start(mode) {
            return function () {
                var mins = mode === "focus" ? cfg.focus : cfg.rest;
                Ink.set("focus", { mode: mode, end: Date.now() + mins * 60000, mins: mins });
                Ink.refresh();
            };
        }
        function stop() { Ink.set("focus", null); Ink.refresh(); }
        function setLen(field, delta) {
            return function () {
                cfg[field] = Math.max(1, Math.min(120, cfg[field] + delta));
                Ink.set("focuscfg", cfg);
                Ink.refresh();
            };
        }
        function tick() {
            var left, l;
            st = Ink.get("focus", null);
            if (!st) return;
            left = st.end - Date.now();
            if (left <= 0) {
                if (st.mode === "focus") {
                    l = Ink.get("focuslog", {});
                    l[key] = (l[key] || 0) + 1;
                    Ink.set("focuslog", l);
                }
                Ink.set("focus", null);
                Ink.set("focusdone", st.mode);
                Ink.refresh();
                return;
            }
            /* One repaint a minute keeps e-ink ghosting and battery use low. */
            big.firstChild.nodeValue = Math.ceil(left / 60000) + " min";
        }

        if (st && st.end > Date.now()) {
            big.appendChild(document.createTextNode(Math.ceil((st.end - Date.now()) / 60000) + " min"));
            sub.appendChild(document.createTextNode((st.mode === "focus" ? "Focus" : "Break") + " · ends at " + Ink.hhmm(new Date(st.end))));
            controls.appendChild(btn("Stop", stop, "wide"));
            timer = window.setInterval(tick, 15000);
        } else {
            if (st) { tick(); return null; }
            big.appendChild(document.createTextNode(Ink.get("focusdone", "") ? "Done" : cfg.focus + " min"));
            sub.appendChild(document.createTextNode(Ink.get("focusdone", "") === "focus" ? "Focus session finished. Take a break." : (Ink.get("focusdone", "") === "rest" ? "Break over." : "Ready when you are")));
            Ink.set("focusdone", "");
            add(controls,
                Ink.row(btn("Start focus", start("focus"), "primary"), btn("Start break", start("rest"))),
                el("div", "label", "Focus length: " + cfg.focus + " min"),
                Ink.row(btn("−5", setLen("focus", -5)), btn("+5", setLen("focus", 5))),
                el("div", "label", "Break length: " + cfg.rest + " min"),
                Ink.row(btn("−1", setLen("rest", -1)), btn("+1", setLen("rest", 1))));
        }
        add(root, big, sub, controls, el("div", "stat", "Sessions today: " + (log[key] || 0)));
        return function () { if (timer) window.clearInterval(timer); };
    }
    Ink.app({ id: "focus", name: "Focus", glyph: "◔", render: renderFocus });
})();
