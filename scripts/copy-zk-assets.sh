#!/usr/bin/env bash
# Copy the committed proving assets into the app's static folder (app/public/zk, gitignored).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p app/public/zk
cp circuits/keys/eligibility.wasm circuits/keys/eligibility.zkey circuits/keys/verification_key.json app/public/zk/
cp circuits/examples/bench-input.json app/public/zk/
