#!/usr/bin/env bash
# Build OpenZeppelin's RWA token and compliance example contracts, unmodified, from the commit
# pinned in Cargo.toml, and copy the wasm to contracts/vendor/oz. The Munis integration tests
# load these with `contractimport!`, so they exercise the real OZ token, and the testnet deploy
# uses the same files. SHA256SUMS records the hashes; rebuild and compare to verify.
set -euo pipefail
cd "$(dirname "$0")/.."
OZ_REV=c7e9cc845ccffc21a4caf24fca02eb84727db66f
OZ=target/oz-stellar-contracts
OUT=contracts/vendor/oz
[ -d "$OZ" ] || git clone -q https://github.com/OpenZeppelin/stellar-contracts "$OZ"
git -C "$OZ" fetch -q origin "$OZ_REV" 2>/dev/null || true
git -C "$OZ" checkout -q "$OZ_REV"
for p in rwa-token-example rwa-compliance-example; do
  (cd "$OZ" && stellar contract build --package "$p" >/dev/null)
done
mkdir -p "$OUT"
cp "$OZ/target/wasm32v1-none/release/rwa_token_example.wasm" \
   "$OZ/target/wasm32v1-none/release/rwa_compliance_example.wasm" "$OUT/"
(cd "$OUT" && (sha256sum *.wasm 2>/dev/null || shasum -a 256 *.wasm) > SHA256SUMS)
echo "OpenZeppelin stellar-contracts $OZ_REV" > "$OUT/SOURCE"
cat "$OUT/SHA256SUMS"
