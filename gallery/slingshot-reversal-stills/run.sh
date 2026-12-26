#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
export PW_PACKAGE="${PW_PACKAGE:-$HOME/.agents/skills/webapp-testing/.venv/lib/python3.14/site-packages/playwright/driver/package}"
export HEADLESS_SHELL="${HEADLESS_SHELL:-$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell}"
export GARAGE_SRC="${GARAGE_SRC:-/private/tmp/otb-wave77.cI55kf00/vehicle}"
export OTB_SLING="${OTB_SLING:-/private/tmp/otb-wave77.cI55kf00/slingshot}"
export GAME="${GAME:-/private/tmp/open-tas-ext-batch11/AngryBirds}"
export UV_THREADPOOL_SIZE=1 RAYON_NUM_THREADS=1 OMP_NUM_THREADS=1
scratch=$(mktemp -d "$PWD/.capture.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export TMPDIR="$scratch" HOME="$scratch/home"
export XDG_CACHE_HOME="$HOME/cache" XDG_CONFIG_HOME="$HOME/config" XDG_DATA_HOME="$HOME/data"
mkdir -p "$HOME"
nice -n 17 node --v8-pool-size=1 replay.mjs "$@"
