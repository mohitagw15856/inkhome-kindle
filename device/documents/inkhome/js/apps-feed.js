/* Morning digest, article inbox, desk dashboard, wallpapers, settings. ES5 only. */
(function () {
    var el = Ink.el, add = Ink.add, btn = Ink.btn;

    /* ------------------------------------------------------------ digest */
    function renderDigest(root) {
        var status = el("div", "sub", "Loading…"), body = el("div");
        add(root, status, body);
        Ink.load("digest.json", function (j, src) {
            var i, k, sec, ul;
            Ink.clear(status);
            if (!j || !j.sections) {
                status.appendChild(document.createTextNode("No digest yet."));
                body.appendChild(el("div", "note", "Put digest.json in the Inkhome folder from the website's Sync page, or set a feed address in Settings to fetch it over Wi-Fi."));
                return;
            }
            status.appendChild(document.createTextNode((j.title || "Digest") + " · " + (j.date || "") + (src === "cache" ? " · saved copy" : "")));
            for (i = 0; i < j.sections.length; i++) {
                sec = j.sections[i];
                body.appendChild(el("div", "label", sec.title));
                ul = el("div", "list");
                for (k = 0; k < (sec.items || []).length; k++) ul.appendChild(el("div", "item plain", sec.items[k]));
                body.appendChild(ul);
            }
        });
    }
    Ink.app({ id: "digest", name: "Digest", glyph: "☀", render: renderDigest });

    /* ------------------------------------------------------------- inbox */
    var PAGE_CHARS = 1500;
    function paginate(paras) {
        var pages = [], cur = [], n = 0, i, p, rest;
        for (i = 0; i < paras.length; i++) {
            p = paras[i];
            /* Split paragraphs longer than a page at a sentence boundary. */
            while (p.length > PAGE_CHARS) {
                rest = p.lastIndexOf(". ", PAGE_CHARS);
                if (rest < PAGE_CHARS / 2) rest = PAGE_CHARS;
                if (cur.length) { pages.push(cur); cur = []; n = 0; }
                pages.push([p.substring(0, rest + 1)]);
                p = p.substring(rest + 1);
            }
            if (n + p.length > PAGE_CHARS && cur.length) { pages.push(cur); cur = []; n = 0; }
            cur.push(p); n += p.length;
        }
        if (cur.length) pages.push(cur);
        return pages;
    }
    Ink.paginate = paginate;

    function renderInbox(root, param) {
        var status = el("div", "sub", "Loading…"), body = el("div");
        add(root, status, body);

        if (!param) {
            Ink.load("inbox/index.json", function (j) {
                var read = Ink.get("inboxread", {}), box = el("div", "list"), i, a, line;
                Ink.clear(status);
                if (!j || !j.articles || !j.articles.length) {
                    status.appendChild(document.createTextNode("Inbox is empty."));
                    body.appendChild(el("div", "note", "Send articles from the website's Sync page. They are stored in the Inkhome folder and readable offline."));
                    return;
                }
                status.appendChild(document.createTextNode(j.articles.length + (j.articles.length === 1 ? " article" : " articles")));
                for (i = 0; i < j.articles.length; i++) {
                    a = j.articles[i];
                    line = el("div", "item" + (read[a.id] === "done" ? " on" : ""));
                    add(line, el("div", "", a.title), el("div", "muted", (a.source || "") + (a.minutes ? " · " + a.minutes + " min" : "") + (read[a.id] === "done" ? " · read" : "")));
                    (function (art) { line.onclick = function () { Ink.refresh({ id: art.id, file: art.file, page: 0 }); }; })(a);
                    box.appendChild(line);
                }
                body.appendChild(box);
            });
            return;
        }

        Ink.load("inbox/" + param.file, function (j) {
            var pages, page, i, read, text = el("div", "article");
            Ink.clear(status);
            if (!j || !j.paragraphs) { status.appendChild(document.createTextNode("Could not open this article.")); return; }
            pages = paginate(j.paragraphs);
            read = Ink.get("inboxread", {});
            page = param.page;
            if (page === 0 && typeof read[param.id] === "number") page = Math.min(read[param.id], pages.length - 1);
            status.appendChild(document.createTextNode(j.title + " · page " + (page + 1) + " of " + pages.length));
            for (i = 0; i < pages[page].length; i++) text.appendChild(el("p", "", pages[page][i]));
            read[param.id] = page >= pages.length - 1 ? "done" : page;
            Ink.set("inboxread", read);
            add(body, text, Ink.row(
                page > 0 ? btn("‹ Previous", function () { Ink.refresh({ id: param.id, file: param.file, page: page - 1 }); }) : null,
                btn("List", function () { Ink.refresh(); }),
                page < pages.length - 1 ? btn("Next ›", function () { Ink.refresh({ id: param.id, file: param.file, page: page + 1 }); }, "primary") : null));
        });
    }
    Ink.app({ id: "inbox", name: "Inbox", glyph: "✉", render: renderInbox });

    /* --------------------------------------------------------- dashboard */
    var WX = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm" };
    function weather(cb) {
        var loc = Ink.get("location", null), cached = Ink.get("weather", null);
        if (!loc || !loc.lat) { cb(null); return; }
        if (cached && Date.now() - cached.at < 30 * 60000) { cb(cached); return; }
        if (!Ink.wifiOn()) { cb(cached); return; }
        Ink.xhrText("https://api.open-meteo.com/v1/forecast?latitude=" + loc.lat + "&longitude=" + loc.lon +
            "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1", 8000, function (t) {
                var j = Ink.parse(t), w;
                if (!j || !j.current) { cb(cached); return; }
                w = {
                    at: Date.now(), temp: Math.round(j.current.temperature_2m), text: WX[j.current.weather_code] || "",
                    hi: Math.round(j.daily.temperature_2m_max[0]), lo: Math.round(j.daily.temperature_2m_min[0])
                };
                Ink.set("weather", w);
                cb(w);
            });
    }
    function yearDots() {
        var d = new Date(), y = d.getFullYear(), total = Ink.dayNum(new Date(y + 1, 0, 1)) - Ink.dayNum(new Date(y, 0, 1));
        var done = Ink.dayOfYear(d), wrap = el("div", "progress"), fill = el("div", "progress-fill");
        fill.style.width = Math.round(done / total * 100) + "%";
        wrap.appendChild(fill);
        return add(el("div"), wrap, el("div", "muted center", "Day " + done + " of " + total + " · " + Math.round(done / total * 100) + "% of " + y));
    }
    function renderDash(root) {
        var clock = el("div", "clock"), date = el("div", "dash-date"), wx = el("div", "dash-wx"), cols = el("div"), timer;

        function paint() {
            var h = Ink.habitSummary ? Ink.habitSummary() : null, t = Ink.taskSummary ? Ink.taskSummary() : null, r = Ink.readSummary ? Ink.readSummary() : null;
            var i, box, due;
            Ink.clear(clock); Ink.clear(date); Ink.clear(cols);
            clock.appendChild(document.createTextNode(Ink.hhmm()));
            date.appendChild(document.createTextNode(Ink.longDate()));
            if (h && h.total && Ink.enabled("habits")) {
                box = el("div", "dash-box");
                box.appendChild(el("div", "label", "Habits " + h.done + "/" + h.total));
                for (i = 0; i < h.list.length && i < 6; i++) box.appendChild(el("div", "dash-line", (h.log[Ink.dkey()] && h.log[Ink.dkey()][h.list[i].id] ? "✓ " : "○ ") + h.list[i].name));
                cols.appendChild(box);
            }
            if (t && t.open.length && Ink.enabled("planner")) {
                box = el("div", "dash-box");
                box.appendChild(el("div", "label", "Today"));
                for (i = 0; i < t.open.length && i < 5; i++) box.appendChild(el("div", "dash-line", "☐ " + t.open[i].text));
                cols.appendChild(box);
            }
            box = el("div", "dash-box");
            if (Ink.calSummary && Ink.enabled("cal")) { due = Ink.calSummary(); for (i = 0; i < due.length && i < 3; i++) box.appendChild(el("div", "dash-line", (due[i].time ? due[i].time + " " : "") + due[i].title)); }
            if (Ink.countSummary && Ink.enabled("count") && Ink.countSummary()) box.appendChild(el("div", "dash-line", Ink.countSummary().name + ": " + Ink.countSummary().text));
            if (r && Ink.enabled("reading")) box.appendChild(el("div", "dash-line", "Reading streak: " + r.streak + " days · " + r.today.min + " min today"));
            due = Ink.cardSummary && Ink.enabled("cards") ? Ink.cardSummary() : 0;
            if (due) box.appendChild(el("div", "dash-line", "Flashcards due: " + due));
            box.appendChild(yearDots());
            cols.appendChild(box);
            weather(function (w) {
                Ink.clear(wx);
                if (w) wx.appendChild(document.createTextNode(w.temp + "° " + w.text + " · high " + w.hi + "° low " + w.lo + "°"));
            });
        }
        add(root, clock, date, wx, cols, btn("Exit dashboard", function () { Ink.go("home"); }, "small dash-exit"));
        paint();
        Ink.keepAwake(true);
        timer = window.setInterval(paint, 60000);
        return function () { window.clearInterval(timer); Ink.keepAwake(false); };
    }
    Ink.app({ id: "dash", name: "Dashboard", glyph: "▣", render: renderDash, bare: true });

    /* -------------------------------------------------------- wallpapers */
    function renderWalls(root) {
        var status = el("div", "sub", "Reading the screensaver folder…"), grid = el("div", "walls");
        add(root, status, grid);
        Ink.load("wallpapers.json", function (j) {
            var i, img, cell, base = Ink.DATA_BASE.replace(/inkhome\/$/, "screensaver/");
            Ink.clear(status);
            if (!j || !j.files || !j.files.length) {
                status.appendChild(document.createTextNode("No wallpapers installed."));
                grid.appendChild(el("div", "note", "Make wallpapers in the website's Wallpaper Studio. They are written to the screensaver folder and listed here."));
                return;
            }
            status.appendChild(document.createTextNode(j.files.length + (j.files.length === 1 ? " wallpaper" : " wallpapers") + " · updated " + (j.updated || "")));
            for (i = 0; i < j.files.length; i++) {
                cell = el("div", "wall");
                img = el("img");
                img.src = base + j.files[i].file;
                add(cell, img, el("div", "muted center", j.files[i].label || j.files[i].file));
                grid.appendChild(cell);
            }
            grid.appendChild(el("div", "note", "The Kindle shows these on the sleep screen in order. Showing them needs the screensaver mod and a Kindle without lock-screen ads."));
        });
    }
    Ink.app({ id: "walls", name: "Wallpapers", glyph: "▨", render: renderWalls });

    /* ---------------------------------------------------------- settings */
    /* Backup lines are key|hex|type. WebKit keeps values either as UTF-16LE
     * blobs or as text in the database's own encoding (given by a
     * "#encoding=" line), so decode by what the line says. */
    function hexToText(hex, enc) {
        var s = "", i, b = [], c;
        if (enc === "utf8") {
            for (i = 0; i + 1 < hex.length; i += 2) b.push(parseInt(hex.substring(i, i + 2), 16));
            for (i = 0; i < b.length; i++) {
                c = b[i];
                if (c < 128) s += String.fromCharCode(c);
                else if (c < 224) { s += String.fromCharCode(((c & 31) << 6) | (b[i + 1] & 63)); i += 1; }
                else if (c < 240) { s += String.fromCharCode(((c & 15) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63)); i += 2; }
                else {
                    c = (((c & 7) << 18) | ((b[i + 1] & 63) << 12) | ((b[i + 2] & 63) << 6) | (b[i + 3] & 63)) - 65536;
                    s += String.fromCharCode(55296 + (c >> 10), 56320 + (c & 1023)); i += 3;
                }
            }
            return s;
        }
        for (i = 0; i + 3 < hex.length; i += 4) {
            if (enc === "utf16be") s += String.fromCharCode(parseInt(hex.substring(i, i + 4), 16));
            else s += String.fromCharCode(parseInt(hex.substring(i + 2, i + 4) + hex.substring(i, i + 2), 16));
        }
        return s;
    }
    Ink.hexToText = hexToText;
    function parseBackup(text) {
        var lines = text.split("\n"), i, p, out = {}, dbEnc = "utf16le", e, line;
        for (i = 0; i < lines.length; i++) {
            line = lines[i].replace(/\s+$/, "");
            if (line.indexOf("#encoding=") === 0) {
                e = line.substring(10).toLowerCase();
                dbEnc = e === "utf-8" ? "utf8" : (e === "utf-16be" ? "utf16be" : "utf16le");
                continue;
            }
            p = line.split("|");
            if (p.length < 2 || p[0].indexOf("inkhome.") !== 0) continue;
            out[p[0].substring(8)] = hexToText(p[1], p[2] === "text" ? dbEnc : "utf16le");
        }
        return out;
    }
    Ink.parseBackup = parseBackup;
    function restore(text) {
        var data = parseBackup(text), k, n = 0;
        for (k in data) if (data.hasOwnProperty(k)) { Ink.rawSet(k, data[k]); n++; }
        return n;
    }
    Ink.restore = restore;

    function newer(a, b) {
        var x = a.split("."), y = b.split("."), i;
        for (i = 0; i < 3; i++) { if ((+x[i] || 0) > (+y[i] || 0)) return true; if ((+x[i] || 0) < (+y[i] || 0)) return false; }
        return false;
    }

    function renderSettings(root, note) {
        var th = Ink.get("theme", {}), loc = Ink.get("location", {}), feed = Ink.input("https://example.com/inkhome", Ink.get("feed", ""));
        var lat = Ink.input("Latitude", loc.lat || ""), lon = Ink.input("Longitude", loc.lon || ""), status = el("div", "note", note || "");

        function theme(field, value) {
            return function () { th[field] = value; Ink.set("theme", th); Ink.applyTheme(); Ink.refresh(); };
        }
        add(root,
            el("div", "label", "Appearance"),
            Ink.row(btn("Light", theme("dark", false), th.dark ? "" : "primary"), btn("Dark", theme("dark", true), th.dark ? "primary" : "")),
            Ink.row(btn("Small text", theme("size", "small"), th.size === "small" ? "primary" : ""), btn("Normal", theme("size", ""), !th.size ? "primary" : ""), btn("Large", theme("size", "large"), th.size === "large" ? "primary" : "")),
            Ink.row(btn(th.bold ? "Bold text: on" : "Bold text: off", theme("bold", !th.bold))),

            el("div", "label", "Feed address (Wi-Fi sync for planner, digest, inbox)"),
            Ink.row(feed, btn("Save", function () { Ink.set("feed", (feed.value || "").replace(/^\s+|\s+$/g, "")); Ink.refresh("Feed address saved."); })),

            el("div", "label", "Location for dashboard weather"),
            Ink.row(lat, lon, btn("Save", function () {
                Ink.set("location", { lat: parseFloat(lat.value) || 0, lon: parseFloat(lon.value) || 0 });
                Ink.set("weather", null);
                Ink.refresh("Location saved.");
            })),

            el("div", "label", "Updates"),
            Ink.row(btn("Check for updates", function (b) {
                var site = window.INK_SITE || "";
                if (!site) { Ink.refresh("No update address is set. Reinstall from the website to set one."); return; }
                b.firstChild.nodeValue = "Checking…";
                Ink.xhrText(site.replace(/\/+$/, "") + "/version.json?t=" + Date.now(), 8000, function (t) {
                    var j = Ink.parse(t);
                    if (!j || !j.version) Ink.refresh("Could not reach the update server. Check Wi-Fi.");
                    else if (newer(j.version, Ink.VERSION)) {
                        Ink.sh("sh /mnt/us/documents/inkhome/ctl update");
                        Ink.refresh("Version " + j.version + " is available. Open “Inkhome Update” from your library to install it.");
                    } else Ink.refresh("Inkhome " + Ink.VERSION + " is up to date.");
                });
            })),

            el("div", "label", "Backup"),
            Ink.row(btn("Restore from backup", function () {
                Ink.readText("backup/state.txt", function (t) {
                    var n = t ? restore(t) : 0;
                    Ink.applyTheme();
                    Ink.refresh(n ? "Restored " + n + " saved items." : "No backup found in the Inkhome folder.");
                });
            })),
            status,
            el("div", "note", "Inkhome " + Ink.VERSION + ". A backup of everything here is written to the Inkhome folder each time Inkhome is opened from the library."));
    }
    Ink.app({ id: "settings", name: "Settings", glyph: "⚙", render: renderSettings });

    /* -------------------------------------------------------------- home */
    Ink.home = function (root) {
        var grid = el("div", "grid"), i, a, tile, h = Ink.habitSummary(), t = Ink.taskSummary(), r = Ink.readSummary(), due = Ink.cardSummary();
        var cd = Ink.countSummary ? Ink.countSummary() : null, ev = Ink.calSummary ? Ink.calSummary() : [];
        var badge = { habits: h.total ? h.done + "/" + h.total : "", planner: t.open.length ? "" + t.open.length : "", reading: r.streak ? r.streak + "d" : "", cards: due ? "" + due : "",
            count: cd ? cd.days + "d" : "", cal: ev.length ? "" + ev.length : "" };
        var shown = [], settings = null, PER_PAGE = 12, pages, page;
        /* Settings always comes last, and the grid is paged so it never needs scrolling. */
        for (i = 0; i < Ink.apps.length; i++) {
            if (Ink.apps[i].id === "settings") settings = Ink.apps[i];
            else if (Ink.enabled(Ink.apps[i].id)) shown.push(Ink.apps[i]);
        }
        if (settings) shown.push(settings);
        pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
        page = Math.min(Ink.get("homepage", 0), pages - 1);
        Ink.chrome("Inkhome");
        add(root, el("div", "home-clock", Ink.hhmm()), el("div", "home-date", Ink.longDate()));
        for (i = page * PER_PAGE; i < shown.length && i < (page + 1) * PER_PAGE; i++) {
            a = shown[i];
            tile = el("div", "tile");
            add(tile, el("div", "glyph", a.glyph), el("div", "tile-name", a.name));
            if (badge[a.id]) tile.appendChild(el("div", "badge", badge[a.id]));
            (function (id) { tile.onclick = function () { Ink.go(id); }; })(a.id);
            grid.appendChild(tile);
        }
        root.appendChild(grid);
        if (pages > 1) root.appendChild(add(el("div", "pager"),
            btn("‹", function () { Ink.set("homepage", (page + pages - 1) % pages); Ink.go("home"); }, "small"),
            el("span", "pager-n", "Page " + (page + 1) + " of " + pages),
            btn("›", function () { Ink.set("homepage", (page + 1) % pages); Ink.go("home"); }, "small")));
    };

    function boot() {
        Ink.applyTheme();
        Ink.go("home");
        /* Icon set chosen on the website (inkhome/theme.json). */
        Ink.load("theme.json", function (j) {
            var i, a, changed = false, g;
            if (!j || !j.glyphs) return;
            for (i = 0; i < Ink.apps.length; i++) {
                a = Ink.apps[i];
                if (!a.glyph0) a.glyph0 = a.glyph;
                g = j.glyphs[a.id] || a.glyph0;
                if (g !== a.glyph) { a.glyph = g; changed = true; }
            }
            if (changed && Ink.where() === "home") Ink.go("home");
        });
        /* First run after a reinstall: bring saved data back automatically. */
        if (!Ink.get("booted", false)) {
            Ink.set("booted", true);
            Ink.readText("backup/state.txt", function (t) {
                if (t && restore(t)) { Ink.set("booted", true); Ink.applyTheme(); Ink.go("home"); return; }
                /* Nothing to restore: a starter pack from the installer may seed first habits. */
                Ink.load("seed.json", function (j) {
                    var hs = [], n;
                    if (!j || !j.habits || Ink.get("habits", []).length) return;
                    for (n = 0; n < j.habits.length; n++) hs.push({ id: Ink.uid("h"), name: j.habits[n] });
                    Ink.set("habits", hs);
                    if (Ink.where() === "home") Ink.go("home");
                });
            });
        }
    }
    if (window.kindle && window.kindle.appmgr) window.kindle.appmgr.ongo = function () { Ink.chrome("Inkhome"); };
    if (document.readyState === "complete" || document.readyState === "interactive") window.setTimeout(boot, 0);
    else document.addEventListener("DOMContentLoaded", boot, false);
    window.onresize = function () { Ink.applyTheme(); };
})();
