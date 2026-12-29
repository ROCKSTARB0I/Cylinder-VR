#!/bin/bash
# Builds the Windows version on a Mac: build/windows/Cylinder VR/ with CylinderOfDoubtVR.exe and its data folders.
#   scripts/build_windows.sh             build it
#   scripts/build_windows.sh --install   build it, then drop it into the Ruff Dogs library folder on this drive
# The .exe is the Ruff Dogs game program (a prebuilt Windows x64 file), so no compiler is needed. It never publishes anything.
#   RD_LAUNCHER   the ruff-dogs-launcher folder     RD_LIBRARY   where --install puts the game
set -euo pipefail
cd "$(dirname "$0")/.."
RD="${RD_LAUNCHER:-/Volumes/RUFF DOGS/Claude Atlas Games/ruff-dogs-launcher}"
LIB="${RD_LIBRARY:-$RD/dev/library}"
OUT="build/windows/Cylinder VR"
[ -f "$RD/app/RuffDogsLauncher.exe" ] || { echo "Can't find app/RuffDogsLauncher.exe in: $RD  (plug in the drive or set RD_LAUNCHER)" >&2; exit 2; }
ls src/_*.js >/dev/null 2>&1 && { echo "Test helpers are still in src/ (src/_*.js). Remove them first." >&2; exit 3; }
python3 tools/stamp.py
rm -rf "$OUT"; mkdir -p "$OUT/game"
rsync -a --exclude .DS_Store index.html manifest.webmanifest icon-192.png icon-512.png assets src vendor "$OUT/game/"
cp "$RD/app/RuffDogsLauncher.exe" "$OUT/CylinderOfDoubtVR.exe"
cp launcher/ruffdogs.manifest.json "$OUT/"
python3 - "$RD" "$OUT" <<'P'
import hashlib, json, os, sys, time
rd, out = sys.argv[1:]
sha = lambda b: hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()
app = json.load(open(f'{rd}/app/launcher.json')); man = json.load(open(f'{out}/ruffdogs.manifest.json'))
exe = open(f'{out}/CylinderOfDoubtVR.exe', 'rb').read()
if sha(exe) != app['hash']: sys.exit('RuffDogsLauncher.exe does not match launcher.json: the copy is damaged')
pe = int.from_bytes(exe[60:64], 'little')
if exe[:2] != b'MZ' or exe[pe:pe+4] != b'PE\0\0' or exe[pe+4:pe+6] != b'\x64\x86': sys.exit('not a Windows x64 program')
files, size = {}, 0
for d, _, fs in os.walk(f'{out}/game'):
    for f in fs:
        p = os.path.join(d, f); b = open(p, 'rb').read(); size += len(b); files[os.path.relpath(p, f'{out}/game')] = sha(b)
# commit stays empty: this build isn't from the store, so it must not look for a store update when it starts
rec = dict(id=man['id'], title=man['title'], engine=app['engine'], app=app['build'], exe='CylinderOfDoubtVR', commit='', size=size,
           files=dict(sorted(files.items())), installedAt=time.strftime('%Y-%m-%dT%H:%M:%S'))
json.dump(rec, open(f'{out}/ruffdogs-game.json', 'w'), indent=1)
print(f'{len(files)} files, {size/1e6:.1f} MB, Windows x64, engine {app["engine"]}')
P
python3 tools/brand_exe.py "$OUT/CylinderOfDoubtVR.exe" icon-512.png "Cylinder VR" "$(python3 -c 'import json; print(json.load(open("launcher/ruffdogs.manifest.json"))["version"])')"
echo "Built: $PWD/$OUT"
if [ "${1:-}" = --install ]; then
  D="$LIB/Cylinder VR"; mkdir -p "$D"
  rsync -a --delete "$OUT/" "$D/"; echo "Installed: $D"
fi
