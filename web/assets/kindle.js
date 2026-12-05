// Shared helpers for the Inkhome website: talking to a Kindle mounted as a USB
// drive (File System Access API), zip files, grayscale PNGs, backup parsing.

export const canConnect = "showDirectoryPicker" in window;

let rootHandle = null;
export const connected = () => !!rootHandle;

/** Ask the user to pick the Kindle drive. Returns facts about what is on it. */
export async function connect() {
    if (!canConnect) throw new Error("This browser cannot write to a USB drive. Use Chrome or Edge on a computer, or use the download instead.");
    const handle = await window.showDirectoryPicker({ id: "kindle", mode: "readwrite" });
    let isKindle = true;
    try { await handle.getDirectoryHandle("documents"); } catch { isKindle = false; }
    if (!isKindle) throw new Error(`“${handle.name}” does not look like a Kindle: it has no documents folder. Pick the top level of the Kindle drive.`);
    rootHandle = handle;
    return inspect();
}

export async function inspect() {
    const info = { name: rootHandle.name, firmware: null, kual: false, extensions: false, inkhome: null, koreader: false, screensaver: false, fonts: false };
    const v = await readText("system/version.txt");
    if (v) info.firmware = (/(\d+\.\d+(?:\.\d+)*)/.exec(v) || [])[1] || null;
    info.extensions = await exists("extensions");
    info.koreader = await exists("koreader");
    info.screensaver = await exists("screensaver");
    info.fonts = await exists("fonts");
    for (const n of await list("documents")) if (/^KUAL/i.test(n)) info.kual = true;
    const stamp = await readText("documents/inkhome/stamp.txt");
    if (stamp) info.inkhome = stamp.trim().split(" ")[0];
    return info;
}

async function dirFor(path, create) {
    const parts = path.split("/").filter(Boolean);
    const name = parts.pop();
    let dir = rootHandle;
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create });
    return { dir, name };
}

export async function writeFile(path, data) {
    const { dir, name } = await dirFor(path, true);
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(data);
    await w.close();
}

export async function readBytes(path) {
    try {
        const { dir, name } = await dirFor(path, false);
        const fh = await dir.getFileHandle(name);
        return new Uint8Array(await (await fh.getFile()).arrayBuffer());
    } catch { return null; }
}

export async function readText(path) {
    const b = await readBytes(path);
    return b ? new TextDecoder().decode(b) : null;
}

export async function readJSON(path, fallback = null) {
    const t = await readText(path);
    if (!t) return fallback;
    try { return JSON.parse(t); } catch { return fallback; }
}

export async function exists(path) {
    try {
        const { dir, name } = await dirFor(path, false);
        try { await dir.getDirectoryHandle(name); return true; } catch { await dir.getFileHandle(name); return true; }
    } catch { return false; }
}

export async function list(path) {
    try {
        let dir = rootHandle;
        for (const p of path.split("/").filter(Boolean)) dir = await dir.getDirectoryHandle(p);
        const out = [];
        for await (const [name] of dir.entries()) out.push(name);
        return out.sort();
    } catch { return []; }
}

export async function remove(path) {
    try {
        const { dir, name } = await dirFor(path, false);
        await dir.removeEntry(name, { recursive: true });
        return true;
    } catch { return false; }
}

/** Every file under a folder, depth first: yields {path, size, modified}. Skips hidden entries. */
export async function* walk(path = "") {
    let dir = rootHandle;
    try { for (const p of path.split("/").filter(Boolean)) dir = await dir.getDirectoryHandle(p); } catch { return; }
    for await (const [name, handle] of dir.entries()) {
        if (name.startsWith(".")) continue;
        const full = path ? `${path}/${name}` : name;
        if (handle.kind === "directory") yield* walk(full);
        else { const f = await handle.getFile(); yield { path: full, size: f.size, modified: f.lastModified }; }
    }
}

/** Names directly inside a folder, with their kind: [{name, kind}]. */
export async function entries(path = "") {
    const out = [];
    try {
        let dir = rootHandle;
        for (const p of path.split("/").filter(Boolean)) dir = await dir.getDirectoryHandle(p);
        for await (const [name, handle] of dir.entries()) out.push({ name, kind: handle.kind });
    } catch { /* missing folder: empty list */ }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}

export const writeJSON = (path, obj) => writeFile(path, JSON.stringify(obj, null, 1));

/* ------------------------------------------------------------------ zip */
const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();
export function crc32(bytes, crc = 0) {
    let c = ~crc >>> 0;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
}
const toBytes = (d) => (typeof d === "string" ? new TextEncoder().encode(d) : d);

/** Build an uncompressed zip from [{path, data}] (data: string or Uint8Array). */
export function zip(files) {
    const chunks = [], central = [];
    let offset = 0;
    const u16 = (n) => [n & 255, (n >>> 8) & 255];
    const u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
        const name = new TextEncoder().encode(f.path), data = toBytes(f.data), crc = crc32(data);
        const common = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
        const local = new Uint8Array([0x50, 0x4b, 3, 4, ...common]);
        chunks.push(local, name, data);
        central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
        offset += local.length + name.length + data.length;
    }
    const size = central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(offset), ...u16(0)]);
    return new Blob([...chunks, ...central, end], { type: "application/zip" });
}

export function download(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob]));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ------------------------------------------------------- grayscale PNG */
/** Encode 8-bit grayscale pixels (one byte each) as a PNG. */
export async function grayPng(width, height, gray) {
    const raw = new Uint8Array((width + 1) * height);
    for (let y = 0; y < height; y++) raw.set(gray.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
    const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
    const chunk = (type, data) => {
        const body = new Uint8Array(4 + data.length);
        body.set(new TextEncoder().encode(type));
        body.set(data, 4);
        const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
        dv.setUint32(0, data.length);
        out.set(body, 4);
        dv.setUint32(8 + data.length, crc32(body));
        return out;
    };
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
    dv.setUint32(0, width); dv.setUint32(4, height);
    ihdr.set([8, 0, 0, 0, 0], 8); // 8-bit, grayscale, deflate, no filter, no interlace
    return new Uint8Array(await new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", z), chunk("IEND", new Uint8Array(0))]).arrayBuffer());
}

/* --------------------------------------------------------------- backup */
/** Parse inkhome/backup/state.txt (key|hex|type lines) into {key: value}. */
export function parseBackup(text) {
    const out = {};
    let dbEnc = "utf-16le";
    for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (line.startsWith("#encoding=")) { dbEnc = line.slice(10).toLowerCase(); continue; }
        const [key, hex, type] = line.split("|");
        if (!hex || !key.startsWith("inkhome.")) continue;
        const bytes = new Uint8Array(hex.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
        const text2 = new TextDecoder(type === "text" ? dbEnc : "utf-16le").decode(bytes);
        try { out[key.slice(8)] = JSON.parse(text2); } catch { out[key.slice(8)] = text2; }
    }
    return out;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export function h(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === "class") e.className = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid);
    return e;
}

/** The shared "Connect your Kindle" bar. Calls onChange(info) after connecting. */
export function connectBar(mount, onChange) {
    const status = h("span", { class: "conn-status" }, canConnect ? "Kindle not connected." : "This browser cannot write to a Kindle directly; downloads still work. Use Chrome or Edge on a computer for one-click install.");
    const button = h("button", { class: "btn", disabled: !canConnect, onclick: async () => {
        try {
            const info = await connect();
            status.textContent = `Connected to ${info.name}` + (info.firmware ? ` · firmware ${info.firmware}` : "") + (info.inkhome ? ` · Inkhome ${info.inkhome} installed` : "");
            button.textContent = "Reconnect";
            mount.classList.add("is-connected");
            onChange && onChange(info);
        } catch (err) {
            if (err.name !== "AbortError") status.textContent = err.message;
        }
    } }, "Connect Kindle");
    mount.classList.add("connbar");
    mount.append(button, status);
}

/** Where this site lives, without the page name: used as the update address. */
export const siteBase = () => new URL(".", window.location.href).href.replace(/\/$/, "");
