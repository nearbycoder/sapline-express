#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
CACHE="${SAPLINE_CACHE:-$PWD/.work/cache}"
mkdir -p "$CACHE"/{tmp,blood,xdg} site/play
export XDG_CACHE_HOME="$CACHE/xdg" TMPDIR="$CACHE/tmp"
BLOOD="${BLOOD:-$HOME/.blood/toolchains/v0.0.24/blood}"
if [[ ! -x "$BLOOD" ]]; then BLOOD=blood; fi
"$BLOOD" --version | grep 'blood 0\.0\.24 ' || { echo 'Blood 0.0.24 required' >&2; exit 1; }
cd sim
"$BLOOD" --db "$CACHE/blood" build sim --emit cdylib --target wasm32-unknown-unknown -o "$ROOT/site/play/game.wasm"
chmod 644 "$ROOT/site/play/game.wasm"
node "$ROOT/scripts/bindings.mjs"
