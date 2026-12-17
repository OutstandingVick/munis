#!/usr/bin/env bash
# Build munis-verifier, deploy it to testnet with the multiplier verifying key,
# then verify the real proof (expect true) and a tampered input (expect false).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
NETWORK=${STELLAR_NETWORK:-testnet}
ACCOUNT=${STELLAR_ACCOUNT:-munis-deployer}
DATA=contracts/munis_verifier/tests/data/multiplier
WASM=target/wasm32v1-none/release/munis_verifier.wasm

stellar contract build --package munis-verifier
VK=$(node scripts/snark-to-soroban.mjs vk "$DATA/verification_key.json")
PROOF=$(node scripts/snark-to-soroban.mjs proof "$DATA/proof.json")
INPUTS=$(node scripts/snark-to-soroban.mjs inputs "$DATA/public.json")

ID=$(stellar contract deploy --wasm "$WASM" --source "$ACCOUNT" --network "$NETWORK" \
  -- --verification_key "$VK")
echo "munis-verifier: $ID"

echo "valid proof:"
stellar contract invoke --id "$ID" --source "$ACCOUNT" --network "$NETWORK" --send=yes \
  -- verify_proof --proof "$PROOF" --public_inputs "$INPUTS"
echo "tampered public input (c = 34):"
stellar contract invoke --id "$ID" --source "$ACCOUNT" --network "$NETWORK" --send=yes \
  -- verify_proof --proof "$PROOF" --public_inputs '["34"]'
