// Wallpaper drawing and e-ink conversion. Every generator paints a W×H canvas
// in black, white and greys; toGray() then reduces it to the 16 grey levels a
// Kindle screen can show.

const SERIF = '"Iowan Old Style", Charter, Georgia, "Songti SC", "Noto Serif CJK SC", serif';
const CJK = '"Songti SC", "Noto Serif CJK SC", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", serif';
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const QUOTES = [
    ["Waste no more time arguing about what a good man should be. Be one.", "Marcus Aurelius"],
    ["We suffer more often in imagination than in reality.", "Seneca"],
    ["It is not that we have a short time to live, but that we waste a lot of it.", "Seneca"],
    ["A journey of a thousand miles begins with a single step.", "Lao Tzu"],
    ["Learning without thought is labour lost.", "Confucius"],
    ["I am no bird; and no net ensnares me.", "Charlotte Brontë"],
    ["Our life is frittered away by detail. Simplify, simplify.", "Henry David Thoreau"],
    ["Hope is the thing with feathers.", "Emily Dickinson"],
    ["The only way to have a friend is to be one.", "Ralph Waldo Emerson"],
    ["I declare after all there is no enjoyment like reading!", "Jane Austen"],
];

function fill(ctx, W, H, colour) { ctx.fillStyle = colour; ctx.fillRect(0, 0, W, H); }
function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** Draw wrapped, centred text. Breaks between words, or between characters for CJK. */
function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
    const tokens = /[㐀-鿿]/.test(text) ? [...text] : text.split(/(\s+)/);
    const lines = [];
    let line = "";
    for (const t of tokens) {
        if (ctx.measureText(line + t).width > maxWidth && line.trim()) { lines.push(line.trim()); line = t.trimStart(); }
        else line += t;
    }
    if (line.trim()) lines.push(line.trim());
    lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
    return lines.length * lineHeight;
}
const dayOfYear = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 864e5) + 1;
const daysInYear = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);

export function yearProgress(ctx, W, H, date = new Date()) {
    fill(ctx, W, H, "#fff");
    const y = date.getFullYear(), total = daysInYear(y), done = dayOfYear(date);
    const cols = 19, rows = Math.ceil(total / cols), pad = W * 0.09;
    const step = (W - pad * 2) / cols, r = step * 0.3, top = H * 0.2;
    ctx.fillStyle = "#000"; ctx.textAlign = "center";
    ctx.font = `700 ${W * 0.11}px ${SERIF}`;
    ctx.fillText(String(y), W / 2, H * 0.12);
    for (let i = 0; i < total; i++) {
        const cx = pad + step * (i % cols + 0.5), cy = top + step * (Math.floor(i / cols) + 0.5);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (i < done - 1) { ctx.fillStyle = "#000"; ctx.fill(); }
        else if (i === done - 1) { ctx.fillStyle = "#000"; ctx.fill(); ctx.lineWidth = step * 0.08; ctx.beginPath(); ctx.arc(cx, cy, r * 1.55, 0, Math.PI * 2); ctx.strokeStyle = "#000"; ctx.stroke(); }
        else { ctx.lineWidth = step * 0.06; ctx.strokeStyle = "#888"; ctx.stroke(); }
    }
    ctx.fillStyle = "#000";
    ctx.font = `${W * 0.045}px ${SERIF}`;
    ctx.fillText(`Day ${done} of ${total} · ${Math.round(done / total * 100)}%`, W / 2, top + step * rows + H * 0.06);
}

export function moonPhase(date) {
    const jd = date.getTime() / 864e5 + 2440587.5;
    let p = ((jd - 2451550.1) / 29.530588853) % 1;
    if (p < 0) p += 1;
    const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
    return { phase: p, name: names[Math.round(p * 8) % 8], lit: (1 - Math.cos(2 * Math.PI * p)) / 2 };
}
export function moon(ctx, W, H, date = new Date()) {
    fill(ctx, W, H, "#000");
    const { phase, name, lit } = moonPhase(date), r = W * 0.3, cx = W / 2, cy = H * 0.4;
    ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    const c = Math.cos(2 * Math.PI * phase);
    for (let y = -r; y <= r; y++) {
        const hw = Math.sqrt(r * r - y * y);
        const x1 = phase < 0.5 ? c * hw : -hw, x2 = phase < 0.5 ? hw : -c * hw;
        if (x2 > x1) ctx.fillRect(cx + x1, cy + y, x2 - x1, 1.5);
    }
    ctx.textAlign = "center";
    ctx.font = `700 ${W * 0.075}px ${SERIF}`;
    ctx.fillText(name, cx, H * 0.72);
    ctx.fillStyle = "#ccc";
    ctx.font = `${W * 0.042}px ${SERIF}`;
    ctx.fillText(`${Math.round(lit * 100)}% lit · ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`, cx, H * 0.77);
}

export function mandarin(ctx, W, H, card) {
    fill(ctx, W, H, "#fff");
    ctx.fillStyle = "#000"; ctx.textAlign = "center";
    const size = Math.min(W * 0.42, (W * 0.84) / Math.max(1, [...card[0]].length));
    ctx.font = `${size}px ${CJK}`;
    ctx.fillText(card[0], W / 2, H * 0.36);
    ctx.font = `${W * 0.085}px ${SERIF}`;
    ctx.fillText(card[1], W / 2, H * 0.47);
    ctx.font = `700 ${W * 0.06}px ${SERIF}`;
    wrapText(ctx, card[2], W / 2, H * 0.54, W * 0.8, W * 0.075);
    ctx.fillRect(W * 0.4, H * 0.66, W * 0.2, 3);
    if (card[3]) {
        ctx.font = `${W * 0.06}px ${CJK}`;
        const used = wrapText(ctx, card[3], W / 2, H * 0.73, W * 0.82, W * 0.085);
        ctx.fillStyle = "#444";
        ctx.font = `italic ${W * 0.04}px ${SERIF}`;
        wrapText(ctx, card[4] || "", W / 2, H * 0.73 + used + W * 0.02, W * 0.8, W * 0.055);
    }
}

export function quote(ctx, W, H, text, author, dark = false) {
    fill(ctx, W, H, dark ? "#000" : "#fff");
    ctx.fillStyle = dark ? "#fff" : "#000"; ctx.textAlign = "center";
    const size = text.length > 120 ? W * 0.055 : text.length > 60 ? W * 0.07 : W * 0.085;
    ctx.font = `700 ${W * 0.22}px ${SERIF}`;
    ctx.fillText("“", W / 2, H * 0.3);
    ctx.font = `${size}px ${SERIF}`;
    const used = wrapText(ctx, text, W / 2, H * 0.38, W * 0.78, size * 1.4);
    if (author) {
        ctx.font = `italic ${W * 0.045}px ${SERIF}`;
        ctx.fillText("— " + author, W / 2, H * 0.38 + used + W * 0.06);
    }
}

export function calendar(ctx, W, H, date = new Date()) {
    fill(ctx, W, H, "#fff");
    const y = date.getFullYear(), m = date.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const pad = W * 0.08, cell = (W - pad * 2) / 7, top = H * 0.36;
    ctx.fillStyle = "#000"; ctx.textAlign = "center";
    ctx.font = `700 ${W * 0.12}px ${SERIF}`;
    ctx.fillText(MONTHS[m], W / 2, H * 0.2);
    ctx.font = `${W * 0.055}px ${SERIF}`;
    ctx.fillText(String(y), W / 2, H * 0.25);
    ctx.font = `700 ${W * 0.036}px ${SERIF}`;
    ["M", "T", "W", "T", "F", "S", "S"].forEach((d, i) => ctx.fillText(d, pad + cell * (i + 0.5), top - cell * 0.35));
    ctx.fillRect(pad, top - cell * 0.15, W - pad * 2, 3);
    ctx.font = `${W * 0.05}px ${SERIF}`;
    for (let d = 1; d <= days; d++) {
        const i = first + d - 1, cx = pad + cell * (i % 7 + 0.5), cy = top + cell * (Math.floor(i / 7) + 0.6);
        if (d === date.getDate()) {
            ctx.beginPath(); ctx.arc(cx, cy - W * 0.017, cell * 0.38, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.fillText(String(d), cx, cy); ctx.fillStyle = "#000";
        } else ctx.fillText(String(d), cx, cy);
    }
}

export const ART_STYLES = ["Arcs", "Tiles", "Waves", "Rings", "Blocks", "Lines"];
export function art(ctx, W, H, seed, style) {
    const r = rng(seed * 2654435761 + 7), greys = ["#000", "#333", "#666", "#999", "#ccc"];
    const pick = () => greys[Math.floor(r() * greys.length)];
    fill(ctx, W, H, "#fff");
    ctx.lineCap = "round";
    if (style === "Arcs") {
        for (let i = 0; i < 26; i++) {
            ctx.strokeStyle = pick(); ctx.lineWidth = W * (0.006 + r() * 0.03);
            const a = r() * Math.PI * 2;
            ctx.beginPath(); ctx.arc(W / 2, H / 2, W * (0.06 + i * 0.03), a, a + Math.PI * (0.4 + r() * 1.2)); ctx.stroke();
        }
    } else if (style === "Tiles") {
        const n = 8, s = W / n;
        ctx.lineWidth = s * 0.16; ctx.strokeStyle = "#000";
        for (let y = 0; y < Math.ceil(H / s); y++) for (let x = 0; x < n; x++) {
            ctx.beginPath();
            if (r() < 0.5) { ctx.arc(x * s, y * s, s / 2, 0, Math.PI / 2); ctx.moveTo((x + 1) * s - s / 2, (y + 1) * s); ctx.arc((x + 1) * s, (y + 1) * s, s / 2, Math.PI, Math.PI * 1.5); }
            else { ctx.arc((x + 1) * s, y * s, s / 2, Math.PI / 2, Math.PI); ctx.moveTo(x * s + s / 2, (y + 1) * s); ctx.arc(x * s, (y + 1) * s, s / 2, Math.PI * 1.5, Math.PI * 2); }
            ctx.stroke();
        }
    } else if (style === "Waves") {
        const amp = H * (0.01 + r() * 0.03), freq = 1 + r() * 3, phase = r() * 6;
        ctx.strokeStyle = "#000";
        for (let i = 0; i < 46; i++) {
            ctx.lineWidth = W * 0.003 * (1 + (i % 5 === 0 ? 2 : 0));
            ctx.beginPath();
            for (let x = 0; x <= W; x += 6) {
                const y = H * (i + 1) / 47 + Math.sin(x / W * Math.PI * 2 * freq + phase + i * 0.22) * amp * (1 + Math.sin(i * 0.3));
                x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();
        }
    } else if (style === "Rings") {
        for (let i = 0; i < 16; i++) {
            const cx = r() * W, cy = r() * H, rad = W * (0.05 + r() * 0.22);
            for (let k = 0; k < 5; k++) { ctx.strokeStyle = pick(); ctx.lineWidth = W * 0.006; ctx.beginPath(); ctx.arc(cx, cy, rad * (1 - k * 0.18), 0, Math.PI * 2); ctx.stroke(); }
        }
    } else if (style === "Blocks") {
        const n = 6, s = W / n;
        for (let y = 0; y < Math.ceil(H / s); y++) for (let x = 0; x < n; x++) {
            ctx.fillStyle = r() < 0.3 ? "#fff" : pick();
            const inset = s * 0.06;
            if (r() < 0.5) ctx.fillRect(x * s + inset, y * s + inset, s - inset * 2, s - inset * 2);
            else { ctx.beginPath(); ctx.arc(x * s + s / 2, y * s + s / 2, s / 2 - inset, 0, Math.PI * 2); ctx.fill(); }
        }
    } else {
        ctx.strokeStyle = "#000";
        for (let i = 0; i < 90; i++) {
            ctx.lineWidth = W * (0.002 + r() * 0.008);
            const x = r() * W, y = r() * H, a = Math.floor(r() * 4) * Math.PI / 4, len = W * (0.1 + r() * 0.5);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
        }
    }
}

/** Habits with streaks and a 26-week heat map, from an Inkhome backup. */
export function habitBoard(ctx, W, H, state, date = new Date()) {
    fill(ctx, W, H, "#fff");
    const habits = state.habits || [], log = state.habitlog || {};
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    const done = (k, id) => !!(log[k] && log[k][id]);
    const streak = (id) => {
        let d = date, n = 0;
        if (!done(key(d), id)) d = shift(d, -1);
        while (done(key(d), id) && n < 3660) { n++; d = shift(d, -1); }
        return n;
    };
    const pad = W * 0.08;
    ctx.fillStyle = "#000"; ctx.textAlign = "left";
    ctx.font = `700 ${W * 0.085}px ${SERIF}`;
    ctx.fillText("Habits", pad, H * 0.1);
    ctx.font = `${W * 0.038}px ${SERIF}`;
    ctx.fillText(`as of ${date.getDate()} ${MONTHS[date.getMonth()]}`, pad, H * 0.135);
    const rowH = Math.min(H * 0.065, (H * 0.5) / Math.max(habits.length, 1));
    habits.slice(0, 9).forEach((hb, i) => {
        const y = H * 0.2 + i * rowH, s = streak(hb.id), box = rowH * 0.5;
        ctx.lineWidth = 3; ctx.strokeStyle = "#000";
        ctx.strokeRect(pad, y - box * 0.85, box, box);
        if (done(key(date), hb.id)) ctx.fillRect(pad + 5, y - box * 0.85 + 5, box - 10, box - 10);
        ctx.textAlign = "left"; ctx.font = `${rowH * 0.5}px ${SERIF}`;
        ctx.fillText(hb.name, pad + box * 1.6, y);
        ctx.textAlign = "right"; ctx.font = `700 ${rowH * 0.45}px ${SERIF}`;
        ctx.fillText(`${s} day${s === 1 ? "" : "s"}`, W - pad, y);
    });
    if (!habits.length) { ctx.font = `${W * 0.045}px ${SERIF}`; ctx.fillText("No habits in the backup yet.", pad, H * 0.22); }
    const weeks = 26, cell = (W - pad * 2) / weeks, top = H * 0.78, start = shift(date, -((weeks - 1) * 7 + date.getDay()));
    const shades = ["#fff", "#ccc", "#888", "#444", "#000"];
    for (let c = 0; c < weeks; c++) for (let r2 = 0; r2 < 7; r2++) {
        const d = shift(start, c * 7 + r2);
        if (d > date) continue;
        const n = habits.filter((hb) => done(key(d), hb.id)).length, f = habits.length ? n / habits.length : 0;
        ctx.fillStyle = shades[f === 0 ? 0 : f < 0.34 ? 1 : f < 0.67 ? 2 : f < 1 ? 3 : 4];
        ctx.fillRect(pad + c * cell + 2, top + r2 * cell + 2, cell - 4, cell - 4);
        ctx.strokeStyle = "#999"; ctx.lineWidth = 1; ctx.strokeRect(pad + c * cell + 2, top + r2 * cell + 2, cell - 4, cell - 4);
    }
    ctx.fillStyle = "#000"; ctx.textAlign = "left"; ctx.font = `700 ${W * 0.032}px ${SERIF}`;
    ctx.fillText("LAST 26 WEEKS", pad, top - W * 0.02);
}

/** Draw an image covering the canvas, with pan (−1..1) and zoom (≥1). */
export function photo(ctx, W, H, img, { zoom = 1, panX = 0, panY = 0 } = {}) {
    fill(ctx, W, H, "#fff");
    const scale = Math.max(W / img.width, H / img.height) * zoom, w = img.width * scale, h = img.height * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (W - w) / 2 + panX * (w - W) / 2, (H - h) / 2 + panY * (h - H) / 2, w, h);
}

/**
 * Convert canvas pixels to 8-bit grey limited to `levels` shades.
 * dither: "fs" (Floyd–Steinberg), "atkinson", or "none".
 */
export function toGray(imageData, { levels = 16, dither = "fs", brightness = 0, contrast = 0 } = {}) {
    const { data, width: W, height: H } = imageData, g = new Float32Array(W * H), out = new Uint8Array(W * H);
    const cf = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < g.length; i++) {
        const v = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
        g[i] = cf * (v - 128) + 128 + brightness;
    }
    const step = 255 / (levels - 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, old = Math.max(0, Math.min(255, g[i])), q = Math.round(old / step) * step, err = old - q;
        out[i] = Math.round(q);
        if (dither === "fs") {
            if (x + 1 < W) g[i + 1] += err * 7 / 16;
            if (y + 1 < H) {
                if (x > 0) g[i + W - 1] += err * 3 / 16;
                g[i + W] += err * 5 / 16;
                if (x + 1 < W) g[i + W + 1] += err / 16;
            }
        } else if (dither === "atkinson") {
            const e = err / 8;
            if (x + 1 < W) g[i + 1] += e;
            if (x + 2 < W) g[i + 2] += e;
            if (y + 1 < H) { if (x > 0) g[i + W - 1] += e; g[i + W] += e; if (x + 1 < W) g[i + W + 1] += e; }
            if (y + 2 < H) g[i + 2 * W] += e;
        }
    }
    return out;
}

/** Paint grey bytes back onto a canvas so the preview shows the real result. */
export function showGray(ctx, gray, W, H) {
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < gray.length; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = gray[i]; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
}

/** Days until a date, as one big number. */
export function countdown(ctx, W, H, name, target, today = new Date()) {
    fill(ctx, W, H, "#fff");
    const days = Math.round((Date.UTC(target.getFullYear(), target.getMonth(), target.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
    ctx.fillStyle = "#000"; ctx.textAlign = "center";
    ctx.font = `700 ${W * (Math.abs(days) > 999 ? 0.3 : 0.42)}px ${SERIF}`;
    ctx.fillText(String(Math.abs(days)), W / 2, H * 0.45);
    ctx.font = `${W * 0.06}px ${SERIF}`;
    ctx.fillText(days === 0 ? "today" : days > 0 ? (days === 1 ? "day until" : "days until") : (days === -1 ? "day since" : "days since"), W / 2, H * 0.53);
    ctx.font = `700 ${W * 0.08}px ${SERIF}`;
    wrapText(ctx, name || "the day", W / 2, H * 0.62, W * 0.8, W * 0.1);
    ctx.fillStyle = "#555";
    ctx.font = `${W * 0.038}px ${SERIF}`;
    ctx.fillText(`${target.getDate()} ${MONTHS[target.getMonth()]} ${target.getFullYear()} · counted on ${today.getDate()} ${MONTHS[today.getMonth()]}`, W / 2, H * 0.9);
}

/** A book cover, framed, with a "Currently reading" caption. */
export function reading(ctx, W, H, img, title) {
    fill(ctx, W, H, "#fff");
    ctx.fillStyle = "#000"; ctx.textAlign = "center";
    ctx.font = `700 ${W * 0.034}px ${SERIF}`;
    ctx.fillText("CURRENTLY READING", W / 2, H * 0.09);
    const boxW = W * 0.62, boxH = H * 0.62, x0 = (W - boxW) / 2, y0 = H * 0.13;
    if (img) {
        const s = Math.min(boxW / img.width, boxH / img.height), w = img.width * s, h = img.height * s, x = (W - w) / 2, y = y0 + (boxH - h) / 2;
        ctx.fillStyle = "#bbb"; ctx.fillRect(x + W * 0.012, y + W * 0.012, w, h);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, x, y, w, h);
        ctx.strokeStyle = "#000"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    } else {
        ctx.strokeStyle = "#000"; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.strokeRect(x0, y0, boxW, boxH); ctx.setLineDash([]);
        ctx.fillStyle = "#666"; ctx.font = `${W * 0.04}px ${SERIF}`;
        ctx.fillText("Choose a cover picture", W / 2, y0 + boxH / 2);
    }
    ctx.fillStyle = "#000";
    ctx.font = `700 ${W * 0.06}px ${SERIF}`;
    wrapText(ctx, title || "", W / 2, H * 0.83, W * 0.84, W * 0.075);
}
