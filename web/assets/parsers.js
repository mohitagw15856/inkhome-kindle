// Readers for the three outside formats the site accepts: Kindle clippings,
// calendar (.ics) files, and zip archives.

/** Parse the Kindle's "My Clippings.txt" into highlights and notes. */
export function parseClippings(text) {
    const out = [], seen = new Set();
    for (const block of text.replace(/﻿/g, "").split(/^==========\s*$/m)) {
        const lines = block.split(/\r?\n/).map((l) => l.trim());
        while (lines.length && !lines[0]) lines.shift();
        if (lines.length < 3) continue;
        const [titleLine, meta, ...rest] = lines;
        const body = rest.join("\n").trim();
        const type = /bookmark/i.test(meta) ? "bookmark" : /note/i.test(meta) ? "note" : "highlight";
        if (!body || type === "bookmark") continue;
        const m = /^(.*)\(([^()]*)\)\s*$/.exec(titleLine);
        const book = (m ? m[1] : titleLine).trim(), author = m ? m[2].trim() : "";
        const key = book + "\u0000" + body;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
            book, author, type, text: body,
            page: (/page (\d+)/i.exec(meta) || [])[1] || "",
            location: (/location ([\d-]+)/i.exec(meta) || [])[1] || "",
            added: (/Added on (.*)$/i.exec(meta) || [])[1] || "",
        });
    }
    return out;
}

const pad = (n) => String(n).padStart(2, "0");
const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Read one iCalendar date value. Returns {date: Date at local wall time, allDay}. */
function icsDate(value) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
    if (!m) return null;
    if (!m[4]) return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
    // "Z" times are UTC and are shown in this computer's time zone. Times with
    // a named zone or none are taken as written, which is right when the
    // calendar and the reader are in the same zone.
    const date = m[7] ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return { date, allDay: false };
}

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/**
 * Parse an .ics file into [{date, time, title}] within [from, to], expanding
 * simple repeats (daily, weekly with BYDAY, monthly, yearly; INTERVAL, COUNT, UNTIL).
 */
export function parseICS(text, { from = new Date(Date.now() - 7 * 864e5), to = new Date(Date.now() + 366 * 864e5) } = {}) {
    const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/), events = [];
    let cur = null;
    for (const line of lines) {
        if (line === "BEGIN:VEVENT") cur = { ex: [] };
        else if (line === "END:VEVENT") { if (cur && cur.start && cur.title) events.push(cur); cur = null; }
        else if (cur) {
            const at = line.indexOf(":");
            if (at < 0) continue;
            const name = line.slice(0, at).split(";")[0].toUpperCase(), value = line.slice(at + 1);
            if (name === "DTSTART") cur.start = icsDate(value);
            else if (name === "SUMMARY") cur.title = value.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
            else if (name === "RRULE") cur.rule = Object.fromEntries(value.split(";").map((p) => p.split("=")));
            else if (name === "EXDATE") for (const v of value.split(",")) { const d = icsDate(v); if (d) cur.ex.push(dkey(d.date)); }
        }
    }
    const out = [], lo = new Date(from.getFullYear(), from.getMonth(), from.getDate()), hi = to;
    const push = (e, d) => {
        if (d < lo || d > hi || e.ex.includes(dkey(d))) return;
        out.push({ date: dkey(d), time: e.start.allDay ? "" : `${pad(e.start.date.getHours())}:${pad(e.start.date.getMinutes())}`, title: e.title });
    };
    for (const e of events) {
        const s = e.start.date, r = e.rule;
        if (!r || !r.FREQ) { push(e, s); continue; }
        const step = Math.max(1, +r.INTERVAL || 1), max = r.COUNT ? +r.COUNT : Infinity, until = r.UNTIL ? icsDate(r.UNTIL)?.date : null;
        const days = r.FREQ === "WEEKLY" && r.BYDAY ? r.BYDAY.split(",").map((d) => WEEKDAYS.indexOf(d.slice(-2))).filter((d) => d >= 0) : null;
        let made = 0;
        for (let i = 0; i < 4000 && made < max; i++) {
            const d = new Date(s.getFullYear(), s.getMonth(), s.getDate(), s.getHours(), s.getMinutes());
            let batch = [d];
            if (r.FREQ === "DAILY") d.setDate(s.getDate() + i * step);
            else if (r.FREQ === "WEEKLY") {
                d.setDate(s.getDate() + i * step * 7);
                if (days) batch = days.map((wd) => { const x = new Date(d); x.setDate(d.getDate() - d.getDay() + wd); return x; }).filter((x) => x >= s).sort((a, b) => a - b);
            } else if (r.FREQ === "MONTHLY") { d.setMonth(s.getMonth() + i * step); if (d.getDate() !== s.getDate()) continue; }
            else if (r.FREQ === "YEARLY") { d.setFullYear(s.getFullYear() + i * step); if (d.getMonth() !== s.getMonth()) continue; }
            else break;
            let stop = false;
            for (const x of batch) {
                if ((until && x > until) || x > hi || made >= max) { stop = true; break; }
                made++;
                push(e, x);
            }
            if (stop || d > hi) break;
        }
    }
    return out.sort((a, b) => (a.date + (a.time || "00:00")).localeCompare(b.date + (b.time || "00:00"))).slice(0, 3000);
}

/** Read a zip archive (stored or deflated entries). Returns [{path, data: Uint8Array}]. */
export async function unzip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error("This file is not a zip archive.");
    const count = dv.getUint16(end + 10, true), out = [];
    let at = dv.getUint32(end + 16, true);
    for (let n = 0; n < count; n++) {
        if (dv.getUint32(at, true) !== 0x02014b50) throw new Error("The zip archive is damaged.");
        const method = dv.getUint16(at + 10, true), size = dv.getUint32(at + 20, true), nameLen = dv.getUint16(at + 28, true), extraLen = dv.getUint16(at + 30, true), commentLen = dv.getUint16(at + 32, true), local = dv.getUint32(at + 42, true);
        const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen));
        const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true), raw = bytes.subarray(start, start + size);
        at += 46 + nameLen + extraLen + commentLen;
        if (path.endsWith("/")) continue;
        if (method === 0) out.push({ path, data: raw.slice() });
        else if (method === 8) out.push({ path, data: new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) });
        else throw new Error(`${path} uses a compression method this page cannot read.`);
    }
    return out;
}
