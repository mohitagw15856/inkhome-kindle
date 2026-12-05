#!/bin/sh
# Runs the Kindle control script against a folder that stands in for the
# Kindle's filesystem, with stand-ins for the Kindle-only commands.
# Usage: sh test/ctl.sh   (run `npm run build` first)
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd)
SHELL_BIN=$(command -v dash || command -v sh)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export INKHOME_ROOT="$T/kindle"
US="$INKHOME_ROOT/mnt/us"
VL="$INKHOME_ROOT/var/local"
mkdir -p "$US/documents" "$US/extensions" "$VL/mesquite" "$VL/ls" "$US/koreader/settings" "$T/bin"
cp -R "$HERE/web/bundle/files/documents/." "$US/documents/"
cp -R "$HERE/web/bundle/files/extensions/." "$US/extensions/"

# Stand-ins: screen printing, the app launcher, and a download that serves the built bundle.
printf '#!/bin/sh\nexit 0\n' > "$T/bin/eips"
printf '#!/bin/sh\necho "$@" >> "%s/lipc.log"\n' "$T" > "$T/bin/lipc-set-prop"
cat > "$T/bin/curl" <<EOF
#!/bin/sh
while [ \$# -gt 0 ]; do case "\$1" in -o) OUT="\$2"; shift ;; esac; URL="\$1"; shift; done
echo "\$URL" > "$T/curl.log"
cp "$HERE/web/bundle/inkhome-device.tar.gz" "\$OUT"
EOF
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH"

sqlite3 "$VL/appreg.db" "CREATE TABLE interfaces(interface TEXT PRIMARY KEY); CREATE TABLE handlerIds(handlerId TEXT PRIMARY KEY); CREATE TABLE properties(handlerId TEXT, name TEXT, value TEXT, PRIMARY KEY(handlerId, name));"
# The app's saved data, the way WebKit stores it: UTF-16 blobs.
sqlite3 "$VL/ls/file__0.localstorage" "PRAGMA encoding='UTF-16le'; CREATE TABLE ItemTable(key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB NOT NULL ON CONFLICT FAIL); INSERT INTO ItemTable VALUES('inkhome.journal', CAST('{\"2026-12-06\":\"hello\"}' AS BLOB)); INSERT INTO ItemTable VALUES('someoneelse.key', CAST('x' AS BLOB));"
sqlite3 "$US/koreader/settings/statistics.sqlite3" "CREATE TABLE page_stat_data(id_book INTEGER, page INTEGER, start_time INTEGER, duration INTEGER, total_pages INTEGER); INSERT INTO page_stat_data VALUES(1,1,1796472000,600,300),(1,2,1796472600,300,300),(2,1,1796558400,120,90);"

CTL="$US/documents/inkhome/ctl"
fail() { echo "FAIL: $1"; exit 1; }
ok() { echo "ok  $1"; }

"$SHELL_BIN" "$CTL" launch >/dev/null
[ -f "$VL/mesquite/inkhome/index.html" ] && [ -f "$VL/mesquite/inkhome/js/core.js" ] || fail "app not copied"
[ "$(sqlite3 "$VL/appreg.db" "SELECT value FROM properties WHERE handlerId='com.inkhome.kindle' AND name='command';")" = "/usr/bin/mesquite -l com.inkhome.kindle -c file://$VL/mesquite/inkhome/" ] || fail "app not registered"
sleep 1
grep -q "com.lab126.appmgrd start app://com.inkhome.kindle" "$T/lipc.log" || fail "app not launched"
ok "launch copies, registers and starts the app"

grep -q "^inkhome.journal|" "$US/inkhome/backup/state.txt" || fail "backup missing journal"
grep -q "someoneelse" "$US/inkhome/backup/state.txt" && fail "backup leaked another app's data"
grep -q "^#encoding=UTF-16le" "$US/inkhome/backup/state.txt" || fail "backup missing encoding line"
ok "launch backs up only Inkhome's saved data"
node -e '
const fs=require("fs");globalThis.window=globalThis;globalThis.document={querySelector(){}};
import(process.argv[1]).then(m=>{const b=m.parseBackup(fs.readFileSync(process.argv[2],"utf8"));
if(b.journal["2026-12-06"]!=="hello"){console.log("FAIL: website could not read the real backup",b);process.exit(1)}console.log("ok  website decodes the backup the script wrote")})' "$HERE/web/assets/kindle.js" "$US/inkhome/backup/state.txt"

node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const t=j.days.reduce((n,d)=>n+d.seconds,0),p=j.days.reduce((n,d)=>n+d.pages,0);if(t!==1020||p!==3){console.log("FAIL: reading stats",JSON.stringify(j));process.exit(1)}' "$US/inkhome/readstats.json"
ok "KOReader reading totals exported as valid JSON"

# An emptied app must not wipe a good backup.
sqlite3 "$VL/ls/file__0.localstorage" "DELETE FROM ItemTable;"
"$SHELL_BIN" "$CTL" backup >/dev/null
grep -q "^inkhome.journal|" "$US/inkhome/backup/state.txt" || fail "empty app overwrote the backup"
ok "an empty app never overwrites a good backup"

# A second launch must not re-copy when nothing changed.
echo marker > "$VL/mesquite/inkhome/marker.txt"
echo "changed" > "$VL/mesquite/inkhome/js/enabled.js"
"$SHELL_BIN" "$CTL" launch >/dev/null
[ "$(cat "$VL/mesquite/inkhome/js/enabled.js")" = "changed" ] || fail "unchanged app was re-copied"
ok "unchanged app is not re-copied"

echo "SITE=https://example.test/inkhome" > "$US/inkhome/update.conf"
echo "var INK_ENABLED = [\"habits\"];" > "$US/documents/inkhome/js/enabled.js"
echo "0.0.1 old" > "$US/documents/inkhome/stamp.txt"
"$SHELL_BIN" "$CTL" update >/dev/null
[ "$(cat "$T/curl.log")" = "https://example.test/inkhome/bundle/inkhome-device.tar.gz" ] || fail "wrong update address: $(cat "$T/curl.log")"
cmp -s "$US/documents/inkhome/stamp.txt" "$HERE/web/bundle/files/documents/inkhome/stamp.txt" || fail "update did not replace files"
grep -q habits "$US/documents/inkhome/js/enabled.js" || fail "update lost the app selection"
cmp -s "$VL/mesquite/inkhome/stamp.txt" "$US/documents/inkhome/stamp.txt" || fail "update not installed"
[ -f "$VL/mesquite/inkhome/marker.txt" ] || fail "update wiped the installed folder"
[ ! -d "$US/inkhome/tmp-update" ] || fail "update left temporary files"
ok "update downloads, keeps the app selection, installs without wiping"

rm "$US/inkhome/update.conf"
if "$SHELL_BIN" "$CTL" update >/dev/null 2>&1; then fail "update without an address should stop"; fi
ok "update stops cleanly when no address is set"

"$SHELL_BIN" "$CTL" uninstall >/dev/null
[ ! -e "$VL/mesquite/inkhome" ] && [ ! -e "$US/documents/inkhome" ] && [ ! -e "$US/documents/Inkhome.sh" ] && [ ! -e "$US/extensions/inkhome" ] || fail "uninstall left files"
[ -z "$(sqlite3 "$VL/appreg.db" "SELECT 1 FROM properties WHERE handlerId='com.inkhome.kindle';")" ] || fail "uninstall left the registration"
[ -f "$US/inkhome/backup/state.txt" ] || fail "uninstall deleted user data"
[ -d "$US/koreader" ] || fail "uninstall touched other folders"
ok "uninstall removes the app and keeps your data"
echo "control script: all checks passed with $SHELL_BIN"
