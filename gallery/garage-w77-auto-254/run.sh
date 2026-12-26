#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
export GARAGE_SRC="${GARAGE_SRC:-/private/tmp/otb-wave77.cI55kf00/vehicle}"
export UV_THREADPOOL_SIZE=1 RAYON_NUM_THREADS=1 OMP_NUM_THREADS=1
temp=$(mktemp -d "$PWD/.verify.XXXXXXXX")
trap 'rm -rf -- "$temp"' EXIT
export TMPDIR="$temp" HOME="$temp/home"
export XDG_CACHE_HOME="$HOME/cache" XDG_CONFIG_HOME="$HOME/config" XDG_DATA_HOME="$HOME/data"
mkdir -p "$HOME"
nice -n 17 node --v8-pool-size=1 replay.mjs "$@"
