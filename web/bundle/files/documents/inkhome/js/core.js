/* Inkhome for Kindle — core.
 * Runs in Mesquite (WebKit ~533, Safari 5): ES5 only. No let/const, arrow
 * functions, template strings, fetch, flexbox, classList or Function.bind.
 */
var Ink = (function () {
    var PREFIX = "inkhome.";
    var VERSION = "0.2.0";
    var APP_ID = "com.inkhome.kindle";
    var onKindle = !!(window.kindle && window.kindle.messaging);
    var isFile = window.location.protocol === "file:";
    /* User data lives on USB storage so the website can read/write it. */
    var DATA_BASE = isFile ? "file:///mnt/us/inkhome/" : "../../../examples/inkhome/"; /* desktop preview */

    /* ---------------------------------------------------------- storage */
    var mem = {};
    function lsGet(k) {
        try { return window.localStorage.getItem(PREFIX + k); } catch (e) { return mem[k] || null; }
    }
    function lsSet(k, v) {
        try { window.localStorage.setItem(PREFIX + k, v); } catch (e) { mem[k] = v; }
    }
    function get(k, dflt) {
        var raw = lsGet(k);
        if (raw === null || raw === undefined) return dflt;
        try { return JSON.parse(raw); } catch (e) { return dflt; }
    }
    function set(k, v) { lsSet(k, JSON.stringify(v)); }
    function keys() {
        var out = [], i, k;
        try {
            for (i = 0; i < window.localStorage.length; i++) {
                k = window.localStorage.key(i);
                if (k && k.indexOf(PREFIX) === 0) out.push(k.substring(PREFIX.length));
            }
        } catch (e) { for (k in mem) if (mem.hasOwnProperty(k)) out.push(k); }
        return out;
    }

    /* Unique id for a new record, even when two are made in the same millisecond. */
    var idSeq = 0;
    function uid(prefix) { idSeq++; return prefix + Date.now().toString(36) + idSeq; }

    /* ------------------------------------------------------------ dates */
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    function dkey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
    function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
    function parseKey(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
    function dayNum(d) { d = d || new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
    function dayOfYear(d) { d = d || new Date(); return dayNum(d) - dayNum(new Date(d.getFullYear(), 0, 1)) + 1; }
    var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    function longDate(d) { d = d || new Date(); return DAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()]; }
    function shortDate(d) { return d.getDate() + " " + MONTHS[d.getMonth()].substring(0, 3); }
    function hhmm(d) { d = d || new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }

    /* Streak of consecutive days for which test(key) is true, ending today
     * (or yesterday, so an unfinished today does not show a broken streak). */
    function streak(test) {
        var d = new Date(), n = 0;
        if (!test(dkey(d))) d = addDays(d, -1);
        while (test(dkey(d)) && n < 3660) { n++; d = addDays(d, -1); }
        return n;
    }

    /* -------------------------------------------------------------- DOM */
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined && text !== null) e.appendChild(document.createTextNode("" + text));
        return e;
    }
    function add(parent) {
        var i;
        for (i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
        return parent;
    }
    function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
    function btn(label, fn, cls) {
        var b = el("button", "btn" + (cls ? " " + cls : ""), label);
        b.setAttribute("type", "button");
        b.onclick = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); fn(b); return false; };
        return b;
    }
    function row() {
        var r = el("div", "row"), i;
        for (i = 0; i < arguments.length; i++) if (arguments[i]) r.appendChild(arguments[i]);
        return r;
    }
    function input(placeholder, value) {
        var i = el("input", "input");
        i.setAttribute("type", "text");
        if (placeholder) i.setAttribute("placeholder", placeholder);
        if (value) i.value = value;
        return i;
    }

    /* ------------------------------------------------------- data files */
    function xhrText(url, timeoutMs, cb) {
        var x, done = false, timer;
        function finish(t) { if (done) return; done = true; window.clearTimeout(timer); cb(t); }
        try {
            x = new XMLHttpRequest();
            x.open("GET", url, true);
            x.onreadystatechange = function () {
                if (x.readyState !== 4) return;
                /* file:// answers with status 0 on success */
                if ((x.status === 200 || x.status === 0) && x.responseText) finish(x.responseText);
                else finish(null);
            };
            timer = window.setTimeout(function () { try { x.abort(); } catch (e) { } finish(null); }, timeoutMs || 6000);
            x.send(null);
        } catch (e) { finish(null); }
    }
    function parse(t) { if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } }
    function wifiOn() {
        try { return window.kindle.net.getWirelessState() === "on"; } catch (e) { return !isFile; }
    }
    /* Load a JSON document by name: the feed URL first (if set and online),
     * then the copy on USB storage, then the last good copy we cached. */
    function load(name, cb) {
        var feed = get("feed", "");
        function local() {
            xhrText(DATA_BASE + name + "?t=" + Date.now(), 4000, function (t) {
                var j = parse(t);
                if (j) { set("cache." + name, j); cb(j, "usb"); }
                else cb(get("cache." + name, null), "cache");
            });
        }
        if (feed && wifiOn()) {
            xhrText(feed.replace(/\/+$/, "") + "/" + name, 8000, function (t) {
                var j = parse(t);
                if (j) { set("cache." + name, j); cb(j, "feed"); } else local();
            });
        } else local();
    }
    function readText(name, cb) { xhrText(DATA_BASE + name + "?t=" + Date.now(), 4000, cb); }

    /* ---------------------------------------------------- device bridge */
    function msg(target, prop, value) {
        try { window.kindle.messaging.sendMessage(target, prop, value); return true; } catch (e) { return false; }
    }
    /* Shell commands need the community "utild" helper (ships with
     * KindleForge). Without it this is a silent no-op. */
    function sh(cmd) {
        try { window.kindle.messaging.sendStringMessage("com.kindlemodding.utild", "runCMD", cmd); return true; } catch (e) { return false; }
    }
    function keepAwake(on) {
        msg("com.lab126.powerd", "preventScreenSaver", on ? 1 : 0);
        sh("lipc-set-prop com.lab126.powerd preventScreenSaver " + (on ? 1 : 0));
    }
    function chrome(title) {
        var bar;
        if (!onKindle) { document.title = title; return; }
        try {
            if (window.kindle.chrome && window.kindle.chrome.isDecanterChromeEnabled) {
                bar = { appId: APP_ID, topNavBar: { template: "title", title: title, buttons: [{ id: "KPP_MORE", state: "enabled", handling: "system" }, { id: "KPP_CLOSE", state: "enabled", handling: "system" }] } };
                window.kindle.messaging.sendMessage("com.lab126.chromebar", "configureChrome", bar);
            } else {
                bar = { appId: APP_ID, searchBar: { clientParams: { profile: { name: "default", buttons: [{ id: "menu", state: "enabled", handling: "system" }] } } } };
                window.kindle.messaging.sendMessage("com.lab126.pillow", "configureChrome", bar);
            }
        } catch (e) { }
    }

    /* ----------------------------------------------------------- router */
    var apps = [], byId = {}, current = null, leave = null, rootEl = null;
    function app(def) { apps.push(def); byId[def.id] = def; }
    function enabled(id) {
        var list = window.INK_ENABLED;
        var i;
        if (id === "settings" || !list || !list.length) return true;
        for (i = 0; i < list.length; i++) if (list[i] === id) return true;
        return false;
    }
    function go(id, param) {
        var def = byId[id], head, body;
        if (leave) { try { leave(); } catch (e) { } leave = null; }
        if (!rootEl) rootEl = document.getElementById("app");
        clear(rootEl);
        window.scrollTo(0, 0);
        current = id;
        if (!def || id === "home") { Ink.home(rootEl); return; }
        if (!def.bare) {
            head = el("div", "head");
            add(head, btn("‹ Home", function () { go("home"); }, "back"), el("span", "title", def.name));
            rootEl.appendChild(head);
        }
        body = el("div", def.bare ? "bare" : "body");
        rootEl.appendChild(body);
        leave = def.render(body, param) || null;
    }
    function refresh(param) { go(current, param); }

    function applyTheme() {
        var t = get("theme", {});
        var w = window.innerWidth || 600;
        var scale = t.size === "large" ? 1.15 : (t.size === "small" ? 0.88 : 1);
        document.body.className = (t.dark ? "dark" : "light") + (t.bold ? " bold" : "");
        /* Everything is sized in em from here, so one app fits every Kindle. */
        document.body.style.fontSize = Math.round(w / 30 * scale) + "px";
    }

    return {
        VERSION: VERSION, APP_ID: APP_ID, onKindle: onKindle, DATA_BASE: DATA_BASE,
        get: get, set: set, keys: keys, rawSet: lsSet, uid: uid,
        pad: pad, dkey: dkey, addDays: addDays, parseKey: parseKey, dayNum: dayNum, dayOfYear: dayOfYear,
        longDate: longDate, shortDate: shortDate, hhmm: hhmm, streak: streak, DAYS: DAYS, MONTHS: MONTHS,
        el: el, add: add, clear: clear, btn: btn, row: row, input: input,
        xhrText: xhrText, parse: parse, load: load, readText: readText, wifiOn: wifiOn,
        msg: msg, sh: sh, keepAwake: keepAwake, chrome: chrome,
        app: app, apps: apps, enabled: enabled, go: go, refresh: refresh, applyTheme: applyTheme, where: function () { return current; }
    };
})();
