#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd ../.. && pwd)"
: "${ZIG:=zig}"
ZIG="$(command -v "$ZIG")"
ZIG="$(realpath "$ZIG")"
mkdir -p .deps
cp "$ROOT/player.mjs" probe/player.mjs
C=e257a09527062bfb986b6e5e0780839b6cbd5b71
if [ ! -d ".deps/doomgeneric-${C}" ]; then
  curl -fsSL --retry 2 "https://codeload.github.com/ozkl/doomgeneric/tar.gz/${C}" | tar xz -C .deps
fi
cp doomgeneric_unkernel.c ".deps/doomgeneric-${C}/doomgeneric/"
(
  cd ".deps/doomgeneric-${C}/doomgeneric"
  sed 's/doomgeneric_linuxvt.o/doomgeneric_unkernel.o/g' Makefile.linuxvt > Makefile.unkernel
  make -j4 -f Makefile.unkernel CC="$ZIG cc -target aarch64-linux-musl" LDFLAGS="-static -s -Wl,--gc-sections" CFLAGS="-O2 -DNORMALUNIX -DLINUX -DSNDSERV -D_DEFAULT_SOURCE -DDOOMGENERIC_RESX=320 -DDOOMGENERIC_RESY=200 -Wno-error=implicit-function-declaration -Wno-error=int-conversion"
)
cp ".deps/doomgeneric-${C}/doomgeneric/doomgeneric" probe/doom.elf
if [ ! -f .deps/direct.wasm ]; then
  curl -fsSL --retry 2 https://github.com/jacobenget/doom.wasm/releases/download/v0.1.0/doom-v0.1.0.wasm -o .deps/direct.wasm
fi
python3 probe/gen.py
python3 - <<'PY'
from pathlib import Path
import hashlib, struct
b=Path('.deps/direct.wasm').read_bytes()
assert hashlib.sha256(b).hexdigest()=='8edfe49a7583fd975199969302d8e9adcf8e714d0af72bf3e672f991fd810faa'
import re
for m in re.finditer(b'IWAD',b):
    i=m.start()
    n,offset=struct.unpack_from('<II',b,i+4)
    if n!=1264 or i+offset+16*n>len(b): continue
    wad=b[i:i+offset+16*n]
    if hashlib.sha256(wad).hexdigest()=='1d7d43be501e67d927e415e0b8f3e29c3bf33075e859721816f652a526cac771':break
else:raise RuntimeError('Verified shareware IWAD not found')
Path('probe/doom.wad').write_bytes(wad)
PY
cp node_modules/unkernel/dist/unkernel.wasm probe/kernel.wasm
node_modules/.bin/esbuild probe/play-worker.mjs --bundle --platform=browser --format=esm --minify --inject:probe/clock-shim.mjs --external:cloudflare:workers --external:*.wasm --external:*.elf --external:*.wad --outfile=probe/game-bundle.mjs
