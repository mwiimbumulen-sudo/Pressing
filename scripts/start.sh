#!/bin/sh
# Container entrypoint. On the very first boot (empty volume) it creates the
# sample catalogue: synthesised audio, booklets and films (a few minutes), then
# the database. Later boots start immediately and keep all data.
set -e
DATA_DIR="${DATA_DIR:-/data}"
mkdir -p "$DATA_DIR"

if [ ! -f "$DATA_DIR/pressing.db" ]; then
  if [ "${SEED_DEMO:-true}" = "true" ]; then
    echo "[start] First boot: generating the demo catalogue into $DATA_DIR (this takes a few minutes)…"
    node --no-warnings scripts/generate-media.mjs
    node --no-warnings scripts/seed.mjs
  else
    echo "[start] First boot: starting with an empty marketplace (SEED_DEMO=false)."
  fi
fi

echo "[start] Starting Pressing on port ${PORT:-3000}"
exec node_modules/.bin/next start -p "${PORT:-3000}" -H 0.0.0.0
