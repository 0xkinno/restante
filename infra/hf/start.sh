#!/usr/bin/env bash
# Boot: restore state, start the API (which starts the nodes it is told to keep on), save state every 10 min.
set -euo pipefail
cd /app
python3 infra/hf/state.py restore
( while sleep 600; do python3 infra/hf/state.py save || true; done ) &
trap 'python3 infra/hf/state.py save || true; kill 0' TERM INT
cd apps/post && exec node --import tsx src/server.ts
