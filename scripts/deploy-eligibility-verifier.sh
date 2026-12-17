#!/usr/bin/env bash
# Deploy munis-verifier with the eligibility circuit's verifying key
# (circuits/keys/verification_key.json), prove for the example credential "alice"
# bound to the deployer's wallet, then verify on testnet: the real proof (expect true)
# and the same proof with a tampered nullifier (expect false).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
NETWORK=${STELLAR_NETWORK:-testnet}
ACCOUNT=${STELLAR_ACCOUNT:-munis-deployer}
WALLET=$(stellar keys address "$ACCOUNT")
OUT=circuits/build/proof-alice

stellar contract build --package munis-verifier >/dev/null
WALLET=$WALLET npm run --silent zk:prove -- --out "$OUT"
VK=$(node scripts/snark-to-soroban.mjs vk circuits/keys/verification_key.json)
PROOF=$(cat "$OUT/soroban-proof.json")
INPUTS=$(cat "$OUT/soroban-inputs.json")
BAD=$(node -e 'const a=JSON.parse(process.argv[1]); a[2]=String(BigInt(a[2])+1n); console.log(JSON.stringify(a))' "$INPUTS")

ID=$(stellar contract deploy --wasm target/wasm32v1-none/release/munis_verifier.wasm \
  --source "$ACCOUNT" --network "$NETWORK" -- --verification_key "$VK")
echo "munis-verifier (eligibility): $ID"
echo "public inputs: $INPUTS"
echo "real proof:"
stellar contract invoke --id "$ID" --source "$ACCOUNT" --network "$NETWORK" --send=yes \
  -- verify_proof --proof "$PROOF" --public_inputs "$INPUTS"
echo "tampered nullifier:"
stellar contract invoke --id "$ID" --source "$ACCOUNT" --network "$NETWORK" --send=yes \
  -- verify_proof --proof "$PROOF" --public_inputs "$BAD"
node scripts/measure-cost.mjs "$ID" "$OUT/proof.json" "$OUT/public.json"
