// Builds the web bundle from device/: a file manifest for the USB installer,
// a tar.gz for the on-device updater, and version.json for update checks.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const device = join(root, "device");
const out = join(root, "web", "bundle");

function walk(dir) {
    return readdirSync(dir).flatMap((name) => {
        if (name.startsWith(".")) return []; // tool and OS droppings never ship
        const p = join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
    });
}

const version = /VERSION = "([^"]+)"/.exec(readFileSync(join(device, "documents/inkhome/js/core.js"), "utf8"))[1];
for (const [file, re] of [["documents/inkhome/config.xml", /widget id="[^"]+" version="([^"]+)"/], ["extensions/inkhome/config.xml", /<version>([^<]+)</]]) {
    const found = re.exec(readFileSync(join(device, file), "utf8"))[1];
    if (found !== version) throw new Error(`${file} says ${found}, core.js says ${version}`);
}

// stamp.txt changes whenever any app file changes; the launcher compares it
// to decide whether the installed copy needs refreshing.
const stampPath = join(device, "documents/inkhome/stamp.txt");
rmSync(stampPath, { force: true });
const hash = createHash("sha256");
for (const f of walk(device).sort()) hash.update(relative(device, f)).update(readFileSync(f));
writeFileSync(stampPath, `${version} ${hash.digest("hex").slice(0, 16)}\n`);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "files"), { recursive: true });
cpSync(device, join(out, "files"), { recursive: true, filter: (src) => !relative(device, src).split(/[\\/]/).some((part) => part.startsWith(".")) });

const files = walk(device).sort().map((f) => ({ path: relative(device, f).split("\\").join("/"), size: statSync(f).size }));
writeFileSync(join(out, "manifest.json"), JSON.stringify({ version, files }, null, 2) + "\n");
writeFileSync(join(root, "web", "version.json"), JSON.stringify({ version, built: new Date().toISOString().slice(0, 10) }) + "\n");

execFileSync("tar", ["-czf", join(out, "inkhome-device.tar.gz"), "-C", join(out, "files"), "documents", "extensions"], {
    env: { ...process.env, COPYFILE_DISABLE: "1" },
});

console.log(`Inkhome ${version}: ${files.length} files, ${files.reduce((n, f) => n + f.size, 0)} bytes`);
