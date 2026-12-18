#!/usr/bin/env bash
# Check that committed circuit artifacts match the source:
#  1. circuits/eligibility.circom compiles to the r1cs whose hash is in circuits/build/r1cs.sha256
#  2. the compiled witness generator equals circuits/keys/eligibility.wasm
#  3. circuits/keys/verification_key.json is the key of circuits/keys/eligibility.zkey
# `--update` rewrites circuits/build/r1cs.sha256 (run after changing the circuit + zk:setup).
set -euo pipefail
cd "$(dirname "$0")/.."
./scripts/build-circuit.sh >/dev/null
HASH=$( (sha256sum circuits/build/eligibility.r1cs 2>/dev/null || shasum -a 256 circuits/build/eligibility.r1cs) | cut -d' ' -f1)
if [ "${1:-}" = "--update" ]; then echo "$HASH" > circuits/build/r1cs.sha256; fi
fail=0
if [ "$HASH" != "$(cat circuits/build/r1cs.sha256)" ]; then
  echo "r1cs mismatch: source compiles to $HASH, committed $(cat circuits/build/r1cs.sha256)"; fail=1
fi
if ! cmp -s circuits/build/eligibility_js/eligibility.wasm circuits/keys/eligibility.wasm; then
  echo "witness generator mismatch: circuits/keys/eligibility.wasm is stale"; fail=1
fi
TMP=$(mktemp).json
npx snarkjs zkey export verificationkey circuits/keys/eligibility.zkey "$TMP" >/dev/null
if ! node -e 'const [a,b]=process.argv.slice(1).map(f=>JSON.stringify(JSON.parse(require("fs").readFileSync(f,"utf8"))));process.exit(a===b?0:1)' "$TMP" "$PWD/circuits/keys/verification_key.json"; then
  echo "verifying key does not match the committed zkey"; fail=1
fi
rm -f "$TMP"
[ $fail = 0 ] && echo "circuit artifacts match source ($HASH)"
exit $fail
