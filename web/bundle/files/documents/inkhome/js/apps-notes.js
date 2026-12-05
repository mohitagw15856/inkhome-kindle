/* Planner, Journal, Flashcards. ES5 only. */
(function () {
    var el = Ink.el, add = Ink.add, btn = Ink.btn;

    /* ----------------------------------------------------------- planner */
    function tasks() { return Ink.get("tasks", []); }
    Ink.taskSummary = function () {
        var t = tasks(), open = [], i;
        for (i = 0; i < t.length; i++) if (!t[i].done) open.push(t[i]);
        return { open: open, total: t.length };
    };
    /* Merge synced tasks: keep local ones, replace everything from the feed,
     * but remember which synced tasks were ticked off on the Kindle. */
    function mergeSync(j) {
        var cur = tasks(), ticked = Ink.get("taskticks", {}), out = [], i, t;
        for (i = 0; i < cur.length; i++) if (cur[i].src !== "sync") out.push(cur[i]);
        for (i = 0; i < j.tasks.length; i++) {
            t = j.tasks[i];
            out.push({ id: "s" + (t.id || i), text: t.text, due: t.due || "", src: "sync", done: !!t.done || !!ticked["s" + (t.id || i)] });
        }
        return out;
    }

    function renderPlanner(root, param) {
        var list = tasks(), box = el("div", "list"), i, line, inp, shown = 0, showDone = param === "all";

        function toggle(id) {
            return function () {
                var t = tasks(), ticks = Ink.get("taskticks", {}), j;
                for (j = 0; j < t.length; j++) if (t[j].id === id) {
                    t[j].done = !t[j].done;
                    if (t[j].src === "sync") { if (t[j].done) ticks[id] = 1; else delete ticks[id]; }
                }
                Ink.set("tasks", t);
                Ink.set("taskticks", ticks);
                Ink.refresh(param);
            };
        }
        function addTask() {
            var t = tasks(), text = (inp.value || "").replace(/^\s+|\s+$/g, "");
            if (!text) return;
            t.unshift({ id: Ink.uid("t"), text: text, done: false, src: "local" });
            Ink.set("tasks", t);
            Ink.refresh(param);
        }
        function clearDone() {
            var t = tasks(), keep = [], j;
            for (j = 0; j < t.length; j++) if (!t[j].done || t[j].src === "sync") keep.push(t[j]);
            Ink.set("tasks", keep);
            Ink.refresh();
        }

        add(root, el("div", "sub", Ink.longDate()));
        for (i = 0; i < list.length; i++) {
            if (list[i].done && !showDone) continue;
            shown++;
            line = el("div", "item" + (list[i].done ? " on" : ""));
            add(line, el("span", "check", list[i].done ? "✓" : ""), el("span", "", list[i].text));
            if (list[i].due) line.appendChild(el("span", "right muted", list[i].due));
            line.onclick = toggle(list[i].id);
            box.appendChild(line);
        }
        if (!shown) box.appendChild(el("div", "empty", list.length ? "Everything is done." : "No tasks. Add one below, or sync from the website."));
        root.appendChild(box);

        inp = Ink.input("New task");
        add(root, Ink.row(inp, btn("Add", addTask)),
            Ink.row(btn(showDone ? "Hide done" : "Show done", function () { Ink.refresh(showDone ? null : "all"); }, "small"),
                btn("Clear done", clearDone, "small"),
                btn("Sync", function (b) {
                    b.firstChild.nodeValue = "Syncing…";
                    Ink.load("planner.json", function (j, src) {
                        if (j && j.tasks) { Ink.set("tasks", mergeSync(j)); Ink.set("plannersync", Ink.hhmm() + " via " + src); }
                        Ink.refresh(param);
                    });
                }, "small")),
            el("div", "note", Ink.get("plannersync", "") ? "Last sync " + Ink.get("plannersync", "") + "." : "Sync reads planner.json from the Inkhome folder or your feed address."));
    }
    Ink.app({ id: "planner", name: "Planner", glyph: "☐", render: renderPlanner });

    /* ----------------------------------------------------------- journal */
    var PROMPTS = [
        "What went well today?", "What did you learn today?", "Who are you grateful for?",
        "What was the best moment of the day?", "What would you do differently?", "What are you looking forward to?",
        "What did you read today that stayed with you?", "What made you laugh?", "What was hard, and how did you handle it?",
        "What is one thing you want to remember about today?", "What gave you energy?", "What drained you?",
        "What small thing made today better?", "What did you make progress on?"
    ];
    function renderJournal(root, param) {
        var j = Ink.get("journal", {}), key = param && param !== "list" ? param : Ink.dkey(), d = Ink.parseKey(key);
        var ta, keys = [], k, i, box, line;

        if (param === "list") {
            for (k in j) if (j.hasOwnProperty(k) && j[k]) keys.push(k);
            keys.sort(); keys.reverse();
            box = el("div", "list");
            for (i = 0; i < keys.length && i < 60; i++) {
                line = el("div", "item");
                add(line, el("div", "muted", Ink.longDate(Ink.parseKey(keys[i])) + " " + keys[i].substring(0, 4)), el("div", "", j[keys[i]]));
                (function (kk) { line.onclick = function () { Ink.refresh(kk); }; })(keys[i]);
                box.appendChild(line);
            }
            if (!keys.length) box.appendChild(el("div", "empty", "No entries yet."));
            add(root, box, btn("Write today", function () { Ink.refresh(); }, "wide"));
            return;
        }

        ta = el("textarea", "input area");
        ta.setAttribute("rows", "6");
        ta.value = j[key] || "";
        add(root,
            el("div", "sub", Ink.longDate(d)),
            el("div", "prompt", PROMPTS[Ink.dayOfYear(d) % PROMPTS.length]),
            ta,
            Ink.row(btn("Save", function () {
                var all = Ink.get("journal", {}), text = (ta.value || "").replace(/^\s+|\s+$/g, "");
                if (text) all[key] = text; else delete all[key];
                Ink.set("journal", all);
                Ink.refresh("list");
            }, "primary"), btn("All entries", function () { Ink.refresh("list"); })),
            el("div", "stat", "Streak: " + Ink.streak(function (kk) { return !!j[kk]; }) + " days"),
            el("div", "note", "Entries are exported to Markdown for Obsidian from the website's Sync page."));
    }
    Ink.app({ id: "journal", name: "Journal", glyph: "✎", render: renderJournal });

    /* -------------------------------------------------------- flashcards */
    var NEW_PER_DAY = 10;
    function deckList() {
        var out = [], k, custom = Ink.get("decks", {});
        for (k in window.INK_DECKS) if (window.INK_DECKS.hasOwnProperty(k)) out.push({ id: k, name: window.INK_DECKS[k].name, cards: window.INK_DECKS[k].cards });
        for (k in custom) if (custom.hasOwnProperty(k)) out.push({ id: "c." + k, name: custom[k].name, cards: custom[k].cards });
        return out;
    }
    function deckById(id) {
        var l = deckList(), i;
        for (i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
        return null;
    }
    /* SM-2. State per card: [easiness, intervalDays, repetitions, dueDayNumber]. */
    function grade(state, q, today) {
        var ef = state ? state[0] : 2.5, iv = state ? state[1] : 0, reps = state ? state[2] : 0;
        if (q < 3) { reps = 0; iv = 0; }
        else {
            reps++;
            if (reps === 1) iv = 1; else if (reps === 2) iv = 6; else iv = Math.round(iv * ef);
            if (q === 3) iv = Math.max(1, Math.round(iv * 0.8));
            if (q === 5) iv = Math.round(iv * 1.3);
        }
        ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
        return [Math.round(ef * 100) / 100, iv, reps, today + iv];
    }
    Ink.sm2 = grade;
    function queue(deck) {
        var srs = Ink.get("srs." + deck.id, {}), today = Ink.dayNum(), due = [], fresh = [], i, s;
        var seen = Ink.get("srsnew." + deck.id, { day: 0, n: 0 });
        var allowance = seen.day === today ? Math.max(0, NEW_PER_DAY - seen.n) : NEW_PER_DAY;
        for (i = 0; i < deck.cards.length; i++) {
            s = srs[i];
            if (!s) { if (fresh.length < allowance) fresh.push(i); }
            else if (s[3] <= today) due.push(i);
        }
        return { due: due, fresh: fresh, learned: Object.keys(srs).length };
    }
    Ink.cardSummary = function () {
        var l = deckList(), n = 0, i, q;
        for (i = 0; i < l.length; i++) {
            if (!Ink.get("srs." + l[i].id, null)) continue;
            q = queue(l[i]);
            n += q.due.length;
        }
        return n;
    };

    function renderCards(root, param) {
        var decks = deckList(), box, i, q, line, deck, session, idx, card, shown = false, face, actions;

        if (!param) {
            box = el("div", "list");
            for (i = 0; i < decks.length; i++) {
                q = queue(decks[i]);
                line = el("div", "item");
                add(line, el("div", "", decks[i].name),
                    el("div", "muted", q.due.length + " due · " + q.fresh.length + " new · " + q.learned + " of " + decks[i].cards.length + " started"));
                (function (id) { line.onclick = function () { Ink.refresh(id); }; })(decks[i].id);
                box.appendChild(line);
            }
            add(root, el("div", "sub", "Spaced repetition. Pick a deck."), box,
                btn("Load decks from Inkhome folder", function (b) {
                    b.firstChild.nodeValue = "Loading…";
                    Ink.load("decks.json", function (j) {
                        var c = {}, n;
                        if (j && j.decks) {
                            for (n = 0; n < j.decks.length; n++) c[j.decks[n].id] = { name: j.decks[n].name, cards: j.decks[n].cards };
                            Ink.set("decks", c);
                        }
                        Ink.refresh();
                    });
                }, "wide small"),
                el("div", "note", "Custom decks come from decks.json, which the website's Sync page writes."));
            return;
        }

        deck = deckById(param);
        if (!deck) { Ink.refresh(); return; }
        q = queue(deck);
        session = q.due.concat(q.fresh);
        if (!session.length) {
            add(root, el("div", "big", "Done"), el("div", "sub center", "Nothing due in " + deck.name + " today."),
                btn("Back to decks", function () { Ink.refresh(); }, "wide"));
            return;
        }
        idx = session[0];
        card = deck.cards[idx];
        face = el("div", "card");
        actions = el("div");

        function answer(qv) {
            return function () {
                var srs = Ink.get("srs." + deck.id, {}), today = Ink.dayNum(), seen;
                if (!srs[idx]) {
                    seen = Ink.get("srsnew." + deck.id, { day: 0, n: 0 });
                    if (seen.day !== today) seen = { day: today, n: 0 };
                    seen.n++;
                    Ink.set("srsnew." + deck.id, seen);
                }
                srs[idx] = grade(srs[idx], qv, today);
                Ink.set("srs." + deck.id, srs);
                Ink.refresh(deck.id);
            };
        }
        function paint() {
            Ink.clear(face); Ink.clear(actions);
            face.appendChild(el("div", "hanzi", card[0]));
            if (shown) {
                add(face, el("div", "pinyin", card[1]), el("div", "meaning", card[2]));
                if (card[3]) add(face, el("div", "example", card[3]), el("div", "muted", card[4] || ""));
                actions.appendChild(Ink.row(btn("Again", answer(1)), btn("Hard", answer(3)), btn("Good", answer(4), "primary"), btn("Easy", answer(5))));
            } else {
                actions.appendChild(btn("Show answer", function () { shown = true; paint(); }, "wide primary"));
            }
        }
        paint();
        add(root, el("div", "sub", deck.name + " · " + session.length + " left today"), face, actions,
            btn("Back to decks", function () { Ink.refresh(); }, "small"));
    }
    Ink.app({ id: "cards", name: "Flashcards", glyph: "字", render: renderCards });
})();
